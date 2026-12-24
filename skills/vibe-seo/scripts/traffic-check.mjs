#!/usr/bin/env node
// Reads exports of Google Search Console: is a change real, when did it start, where is it, and what else happened then.
import { get, printReport, readText, report, runMain, say, usageError } from './lib.mjs';

const USAGE = `Usage: node traffic-check.mjs <file> [more files] [options]
  <file>             CSV from Search Console (Dates, Pages, Queries ...) or rows of its API as JSON
  --dims <a,b>       what "keys" of API rows mean, for example date,page
  --on <date>        the day when the traffic changed; without it the script looks for the largest step that did not go back
  --brand <regex>    split queries into brand and the rest
  --offline          do not ask Google's public list of updates, use the one in this file
  --json             print JSON

Clicks decide. Impressions, CTR and position of 13 May 2025 to 27 April 2026 are wrong at Google and are marked.
Exit code: 0 read, 2 could not tell.`;

/** Google counted these wrongly. Clicks were not touched. https://support.google.com/webmasters/answer/6211453 */
const BAD = ['2025-05-13', '2026-04-27'];
/** Used without a network, and for what the public list no longer holds. Read on 24 December 2026. */
const UPDATES = [
  ['March 2025 core update', '2025-03-13', '2025-03-27'],
  ['June 2025 core update', '2025-06-30', '2025-07-17'],
  ['August 2025 spam update', '2025-08-26', '2025-09-22'],
  ['December 2025 core update', '2025-12-11', '2025-12-29'],
  ['February 2026 Discover update', '2026-02-05', '2026-02-27'],
  ['March 2026 spam update', '2026-03-24', '2026-03-25'],
  ['March 2026 core update', '2026-03-27', '2026-04-08'],
  ['May 2026 core update', '2026-05-21', '2026-06-02'],
  ['June 2026 spam update', '2026-06-24', '2026-06-26'],
  ['August 2026 spam update', '2026-08-18', '2026-08-21'],
  ['September 2026 spam update', '2026-09-24', '2026-10-08'],
  ['November 2026 core update', '2026-11-10', '2026-11-24'],
  ['December 2026 core update', '2026-12-02', '2026-12-18'],
  ['December 2026 spam update', '2026-12-08', '2026-12-09'],
];
const FEED = 'https://status.search.google.com/incidents.json';

const DAY = 864e5;
const plus = (date, days) => new Date(Date.parse(date) + days * DAY).toISOString().slice(0, 10);
const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
const total = (list, key) => list.reduce((sum, x) => sum + x[key], 0);
const mean = (list) => list.reduce((a, b) => a + b, 0) / (list.length || 1);
const percent = (a, b) => (b ? `${a >= b ? '+' : ''}${Math.round((100 * (a - b)) / b)}%` : 'new');
const num = (n) => Math.round(n).toLocaleString('en-US');

// ---------- reading ----------

function csv(text) {
  const rows = [];
  let row = [''];
  let quoted = false;
  const mark = (text.split('\n')[0].match(/\t/g) ?? []).length
    ? '\t'
    : (text.split('\n')[0].match(/;/g) ?? []).length > (text.split('\n')[0].match(/,/g) ?? []).length
      ? ';'
      : ',';
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') row[row.length - 1] += text[++i];
      else if (c === '"') quoted = false;
      else row[row.length - 1] += c;
    } else if (c === '"') quoted = true;
    else if (c === mark) row.push('');
    else if (c === '\n') {
      rows.push(row);
      row = [''];
    } else if (c !== '\r') row[row.length - 1] += c;
  }
  if (row.length > 1 || row[0]) rows.push(row);
  return rows;
}

/** Search Console writes the names of the columns in the language of the user. The first that fits counts. */
const COLUMNS = [
  ['ctr', /^ctr|taux de clic|percentuale di clic|click.?through/i],
  ['clicks', /cli[ckq]|kli[ck]|clic|クリック|क्लिक|клик|点击|點擊|클릭|tıkla/i],
  ['impressions', /impres|表示|इंप्रेशन|weergaven|vertoning|wyświetl|показ|展示|曝光|노출|gösterim|tayangan/i],
  ['position', /posi[tzcs]|pozy|順位|स्थिति|позиц|排名|순위|konum/i],
  ['date', /^(date|day|datum|tag|fecha|día|jour|data|giorno|日付|日期|तारीख|дата|날짜|tarih|tanggal)$/i],
  ['page', /page|seite|página|url|pagin|ページ|पेज|stron|страниц|网页|網頁|페이지|sayfa|halaman/i],
  [
    'query',
    /quer|suchanfrag|consulta|requ[êe]te|search term|ricerca|クエリ|क्वेरी|zoekopdracht|zapytan|запрос|查询|查詢|검색어|sorgu|kueri/i,
  ],
  ['country', /country|land|país|pays|paese|国|देश|kraj|стран|국가|ülke|negara/i],
  ['device', /device|gerät|dispositi|appareil|デバイス|डिवाइस|apparaat|urządz|устройств|设备|裝置|기기|cihaz|perangkat/i],
];
const LISTS = ['date', 'page', 'query', 'country', 'device'];
const COUNTS = ['clicks', 'impressions'];

/** Numbers like 1,234 or 1.234 or 1’234 or 1,23,456 or 12,3 %. NaN when it is none. */
function number(text, whole) {
  const t = String(text ?? '').replace(/[%\s]/g, '');
  if (whole) return Number(t.replace(/^(\d+)\.0$/, '$1').replace(/[.,'’]/g, ''));
  return Number(t.replace(/,(?=\d{1,2}$)/, '.').replace(/[,'’]/g, ''));
}

/** Days as 2026-11-28, also when a spreadsheet wrote them in another way. 03/04/2026 has two meanings, so the whole column decides. */
export function isoDates(values) {
  const list = values.map((v) => String(v).trim());
  const all = (pattern) => (list.every((v) => pattern.test(v)) ? list.map((v) => pattern.exec(v).slice(1)) : null);
  const write = (rows) => rows.map(([y, m, d]) => `${y.padStart(4, '20')}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`);
  const yearFirst = all(/^(\d{4})[-/.]?(\d{1,2})[-/.]?(\d{1,2})(?:T.*)?$/);
  if (yearFirst) return write(yearFirst);
  const german = all(/^(\d{1,2})\.(\d{1,2})\.(\d{4}|\d\d)$/);
  if (german) return write(german.map(([d, m, y]) => [y, m, d]));
  const slashes = all(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4}|\d\d)$/);
  if (slashes) {
    const dayFirst = slashes.some(([a]) => a > 12);
    const monthFirst = slashes.some(([, b]) => b > 12);
    if (dayFirst !== monthFirst) return write(slashes.map(([a, b, y]) => (dayFirst ? [y, b, a] : [y, a, b])));
  }
  if (all(/^([a-z]{3,9})\.? \d{1,2}, \d{4}$/i)) return list.map((v) => new Date(`${v} UTC`).toISOString().slice(0, 10));
  throw new Error(`the dates must look like 2026-11-28. In the file: ${list.slice(0, 3).join(', ')}`);
}

/** An export has five columns in the same order in every language: the list, clicks, impressions, CTR, position. */
function byPlace(head, [first]) {
  if (head.length !== 5 || !first || !/%/.test(first[3]) || !first.slice(1).every((cell) => !Number.isNaN(number(cell)))) return null;
  const list = /^[\d./-]{8,10}$/.test(first[0]) ? 'date' : /^https?:/.test(first[0]) ? 'page' : 'query';
  return [list, 'clicks', 'impressions', 'ctr', 'position'];
}

export function readRows(text, dims) {
  if (/^\s*[[{]/.test(text)) {
    const data = JSON.parse(text);
    const list = Array.isArray(data) ? data : (data.rows ?? []);
    if (list[0]?.keys && !dims) throw usageError('rows of the API need --dims, for example --dims date,page');
    const names = dims?.split(',').map((d) => d.trim());
    const rows = list.map((row) => ({
      ...Object.fromEntries((row.keys ?? []).map((k, i) => [names[i], k])),
      ...row,
      clicks: Number(row.clicks) || 0,
      impressions: Number(row.impressions) || 0,
      position: Number(row.position) || 0,
    }));
    return withDates({ has: Object.keys(rows[0] ?? {}).filter((k) => LISTS.includes(k)), rows, notes: [] });
  }
  const [head, ...lines] = csv(text);
  const body = lines.filter((r) => r.length >= head.length - 1 && r[0]);
  const notes = [];
  let found = head.map((name) => COLUMNS.find(([, re]) => re.test(name.trim()))?.[0]);
  if (!found.includes('clicks') || !found.some((f) => LISTS.includes(f))) {
    found = byPlace(head, body);
    if (!found) return { has: [], rows: [], notes, head };
    notes.push(`the names of the columns are unknown, so they were read by their place: ${head.join(', ')}`);
  }
  // A comparison has each number twice: this period, then the one before.
  const compared = found.filter((name) => name === 'clicks').length > 1;
  const earlierFirst = compared && /prev|vorher|vorig|anterior|préc|precedent|poprzedn|前/i.test(head[found.indexOf('clicks')]);
  const names = found.map((name, i) => {
    const turn = found.slice(0, i).filter((other) => other === name).length;
    if (!name || turn > 1) return null;
    return !LISTS.includes(name) && (turn === 1) !== earlierFirst ? `before_${name}` : name;
  });
  let strange = 0;
  const cell = (name, value) => {
    if (LISTS.includes(name)) return value;
    const n = number(
      value,
      COUNTS.some((c) => name.endsWith(c)),
    );
    if (Number.isNaN(n)) strange += 1;
    return n || 0;
  };
  const rows = body.map((r) => Object.fromEntries(names.flatMap((name, i) => (name ? [[name, cell(name, r[i])]] : []))));
  if (strange) notes.push(`${strange} cells are no number and count as 0`);
  return withDates({ has: found.filter((f) => LISTS.includes(f)), rows, notes, compared });
}

function withDates(file) {
  if (file.has.includes('date') && file.rows.length) {
    const dates = isoDates(file.rows.map((row) => row.date));
    for (const [i, row] of file.rows.entries()) row.date = dates[i];
  }
  return file;
}

/** Two exports by day with the same columns are one file in two parts. A row that stands in both counts once. */
export function joinDated(files) {
  const joined = new Map();
  for (const [i, file] of files.entries()) {
    const key = file.has.includes('date') ? file.has.join() : i;
    const known = joined.get(key);
    if (!known) joined.set(key, file);
    else {
      const rowKey = (row) => file.has.map((name) => row[name]).join('\n');
      known.rows = [...new Map([...known.rows, ...file.rows].map((row) => [rowKey(row), row])).values()];
      known.notes = [...known.notes, ...file.notes];
    }
  }
  return [...joined.values()];
}

// ---------- updates of Google ----------

export function fromFeed(list) {
  return list
    .filter((x) => /update/i.test(x.external_desc ?? '') && x.service_name === 'Ranking')
    .map((x) => {
      const texts = (x.updates ?? []).map((u) => u.text ?? '');
      // An announced update begins in this list on the day of the announcement, not on the day when it started.
      const named = texts.map((t) => /released[^.]*? on (\w+ \d{1,2}, \d{4})/i.exec(t)?.[1]).find(Boolean);
      const announced = texts.some((t) => /pre-?announced/i.test(t));
      const start = named ? new Date(`${named} UTC`).toISOString().slice(0, 10) : announced ? null : x.begin?.slice(0, 10);
      return [x.external_desc, start, x.end?.slice(0, 10) ?? null];
    });
}

async function updates(offline) {
  if (!offline) {
    const answer = await get(FEED, { timeout: 8000 });
    try {
      const live = fromFeed(JSON.parse(answer.body.toString('utf8')));
      return { list: [...UPDATES.filter(([name]) => !live.some(([other]) => other === name)), ...live], from: 'live list of Google' };
    } catch {
      // The built-in list below is good enough, and the report says that it was used.
    }
  }
  return { list: UPDATES, from: 'list in this script, read on 24 December 2026' };
}

// ---------- the day of the change ----------

/** Clicks for each day, all rows of a day together. */
function byDay(rows) {
  const map = new Map();
  for (const r of rows) {
    const d = r.date;
    const x = map.get(d) ?? { date: d, clicks: 0, impressions: 0, weight: 0 };
    x.clicks += r.clicks;
    x.impressions += r.impressions;
    x.weight += (r.position || 0) * r.impressions;
    map.set(d, x);
  }
  return [...map.values()]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((x) => ({ ...x, position: x.impressions ? x.weight / x.impressions : 0 }));
}

/** Days that the file leaves out: a short gap gets the values of the week before, a long one means no clicks. Only for finding steps. */
function withoutGaps(series) {
  const full = [];
  for (const day of series) {
    const gap = full.length ? days(full.at(-1).date, day.date) - 1 : 0;
    for (let i = 0; i < gap; i++)
      full.push({ date: plus(full.at(-1).date, 1), clicks: gap <= 3 ? (full.at(-7)?.clicks ?? day.clicks) : 0 });
    full.push(day);
  }
  return full;
}

/** Compares the days from `i` on with the same weekdays before, so a weekend is no fall. Null when the step is lost in the usual noise. */
function stepAt(series, i, span) {
  if (i < span || i + span > series.length) return null;
  const before = series.slice(i - span, i).map((x) => x.clicks);
  const after = series.slice(i, i + span).map((x) => x.clicks);
  const ratios = after.map((x, k) => Math.log((x + 1) / (before[k] + 1)));
  const step = mean(ratios);
  const noise = Math.sqrt(mean(ratios.map((x) => (x - step) ** 2)) / span) + 0.01;
  // Seven days alone can agree by chance, so they need a clearer step.
  if (Math.abs(step) / noise < (span < 14 ? 7 : 5) || Math.abs(mean(after) - mean(before)) <= mean(before) * 0.12) return null;
  return { i, date: series[i].date, before: mean(before), after: mean(after), step };
}

/**
 * `change`: the largest step in clicks that did not go back. `ended`: falls and rises that went back, like a holiday.
 * Steps of the last 13 days are judged with 7 days, younger ones than that cannot be judged.
 */
export function findSteps(days) {
  const series = withoutGaps(days);
  for (const span of [14, 28]) {
    const size = Math.min(span, Math.floor(series.length / 14) * 7);
    if (size < 7) break;
    // One step is clear on several days in a row: keep the strongest of each row.
    const peaks = [];
    for (let i = 7; i <= series.length - 7; i++) {
      const found = stepAt(series, i, i + size > series.length ? 7 : size);
      const last = peaks.at(-1);
      if (found && last && i - last.until <= 3 && Math.sign(last.step) === Math.sign(found.step))
        peaks[peaks.length - 1] = { ...(Math.abs(found.step) > Math.abs(last.step) ? found : last), until: i };
      else if (found) peaks.push({ ...found, until: i });
    }
    const ended = [];
    for (let k = 0; k + 1 < peaks.length; k++) {
      const [a, b] = [peaks[k], peaks[k + 1]];
      const rest = Math.abs(Math.log((b.after + 1) / (a.before + 1)));
      if (Math.sign(a.step) === Math.sign(b.step) || rest > 0.3 * Math.min(Math.abs(a.step), Math.abs(b.step))) continue;
      ended.push({ from: a.date, to: b.date, before: a.before, during: a.after, after: b.after });
      peaks.splice(k, 2);
      k = -1;
    }
    const [best] = peaks.sort((a, b) => Math.abs(b.step) - Math.abs(a.step));
    if (!best && !ended.length) continue;
    if (!best) return { change: null, ended };
    // A slide starts before its steepest point: walk back while each day already differs from the same weekday a week before.
    const way = Math.sign(best.step);
    let { i } = best;
    while (i > 7 && way * (series[i - 1].clicks / (series[i - 8].clicks || 1) - 1) > 0.08) i -= 1;
    return { change: { ...best, date: series[i].date }, ended };
  }
  return { change: null, ended: [] };
}

const groupOf = (page) => {
  const path = URL.parse(page)?.pathname ?? page;
  const [first] = path.split('/').filter(Boolean);
  return !first ? '/' : path.split('/').filter(Boolean).length > 1 ? `/${first}/...` : `/${first}`;
};

export async function readTraffic(files, { on, brand, offline } = {}) {
  const r = report();
  const facts = {};
  for (const note of files.flatMap((f) => f.notes)) r.look('the file', note);
  const dated = files.filter((f) => f.has.includes('date'));
  const daily = dated.sort((a, b) => a.has.length - b.has.length)[0];

  if (daily) {
    let series = byDay(daily.rows);
    const last = series.at(-1).date;
    const today = new Date().toISOString().slice(0, 10);
    if (days(last, today) < 3) {
      series = series.filter((x) => days(x.date, today) >= 3);
      r.info('last days left out', 'Search Console needs two to three days until a day is complete');
    }
    if (!series.length) throw new Error('the file holds only the last days, and those are not complete yet');
    if (days(last, today) > 5)
      r.look(
        'the file ends early',
        `its last day is ${last}, ${days(last, today)} days ago. An old export, or no clicks since then: days without data are left out`,
      );
    const [from, to] = [series[0].date, series.at(-1).date];
    const holes = days(from, to) + 1 - series.length;
    if (holes)
      r.look(
        'days are missing',
        `${holes} days between ${from} and ${to} have no row. Search Console leaves out days without data, so a long gap can mean no clicks`,
      );
    facts.period = `${from} to ${to}`;

    // The same weekdays, so that a weekend is never compared with a Monday.
    const n = Math.min(28, Math.floor(series.length / 14) * 7);
    const part = (start, size) => series.filter((x) => x.date >= start && x.date < plus(start, size));
    const line = (name, now, then) => {
      const wrong = [now, then].some((p) => p[0].date <= BAD[1] && p.at(-1).date >= BAD[0]);
      const pos = (p) => total(p, 'weight') / (total(p, 'impressions') || 1);
      facts[name] =
        `clicks ${num(total(now, 'clicks'))} against ${num(total(then, 'clicks'))} (${percent(total(now, 'clicks'), total(then, 'clicks'))})${wrong ? '' : `, impressions ${percent(total(now, 'impressions'), total(then, 'impressions'))}, position ${pos(now).toFixed(1)} against ${pos(then).toFixed(1)}`}`;
      if (wrong) {
        r.look(
          'impressions cannot be compared',
          `${name}: Google counted impressions, CTR and position wrongly from ${BAD[0]} to ${BAD[1]}. Clicks are right`,
          `impressions in the file: ${num(total(now, 'impressions'))} against ${num(total(then, 'impressions'))} (${percent(total(now, 'impressions'), total(then, 'impressions'))}), not usable`,
        );
      }
    };
    if (n >= 7) {
      const now = part(plus(to, 1 - n), n);
      const then = part(plus(to, 1 - 2 * n), n);
      if (then.length === n) line(`last ${n} days against the ${n} before`, now, then);
      const year = part(plus(to, 1 - n - 364), n);
      if (year.length === n) line(`last ${n} days against the same weekdays a year earlier`, now, year);
    }

    const { change, ended } = on ? { change: { date: on, given: true }, ended: [] } : findSteps(series);
    if (ended.length)
      r.info(
        'steps that went back',
        'a holiday, a campaign or a fault that was repaired',
        ended.map(
          (x) => `${x.from} to ${plus(x.to, -1)}: ${num(x.before)} clicks a day before, ${num(x.during)} then, ${num(x.after)} after`,
        ),
      );
    if (!on) r.open('the last days', `a change after ${plus(to, -6)} cannot be told yet, it needs 7 full days`);
    if (!change) r.pass('no clear lasting step in clicks');
    else {
      const after = days(change.date, to) + 1;
      if (after < 3 || days(from, change.date) < 7) throw usageError(`the file needs 7 days before ${change.date} and 3 from then on`);
      // Always the same weekdays: two weeks, one week, or the first days against those of the week before.
      const w = Math.min(after, days(from, change.date)) >= 14 ? 14 : Math.min(after, 7);
      const start = plus(change.date, -Math.max(w, 7));
      const [a, b] = [part(start, w), part(change.date, w)];
      const later = part(plus(to, -6), 7);
      facts.change = `${change.date}: ${num(total(a, 'clicks') / w)} clicks a day before, ${num(total(b, 'clicks') / w)} after (${w < 7 ? `${w} days against the same weekdays a week before` : `${w} days on each side`}, ${percent(total(b, 'clicks'), total(a, 'clicks'))})${after > w + 7 ? `. In the last 7 days ${num(total(later, 'clicks') / 7)} a day` : ''}${change.given ? '' : '. Found by the script: check the days around it'}`;
      const { list, from: source } = await updates(offline);
      const near = list.filter(([, start, end]) => start && plus(start, -1) <= change.date && plus(end ?? today, 7) >= change.date);
      const text = ([name, start, end]) => `${name}: ${start ?? 'announced, not started'}${start ? ` to ${end ?? 'still running'}` : ''}`;
      const next = list.filter(([, start]) => start && start > change.date && days(change.date, start) <= 14);
      if (near.length)
        r.look(
          'an update of Google ran then',
          `it may be the cause or a coincidence (${source}). Judge a core update one full week after its end`,
          near.map(text),
        );
      else
        r.info(
          'no update of Google ran then',
          `by the ${source}`,
          next.map((x) => `later: ${text(x)}`),
        );

      // Which part fell?
      const wide =
        dated.find((f) => f.has.includes('page')) ?? dated.find((f) => f.has.some((h) => ['query', 'device', 'country'].includes(h)));
      if (wide) {
        const dim = ['page', 'query', 'device', 'country'].find((d) => wide.has.includes(d));
        const groups = new Map();
        for (const row of wide.rows) {
          const d = row.date;
          const side = d >= start && d < plus(start, w) ? 'before' : d >= change.date && d < plus(change.date, w) ? 'after' : null;
          if (!side) continue;
          const key = dim === 'page' ? groupOf(row.page) : row[dim];
          const g = groups.get(key) ?? { before: 0, after: 0 };
          g[side] += row.clicks;
          groups.set(key, g);
        }
        facts.where = [...groups]
          .map(([k, g]) => ({ k, ...g, diff: g.after - g.before }))
          .sort((x, y) => Math.abs(y.diff) - Math.abs(x.diff))
          .slice(0, 8)
          .map(({ k, before, after }) => `${k}: ${num(before)} -> ${num(after)} clicks (${percent(after, before)})`);
        const sum = [...groups.values()].reduce((s, g) => s + g.after - g.before, 0);
        const top = [...groups].sort((x, y) => (sum < 0 ? 1 : -1) * (x[1].after - x[1].before - (y[1].after - y[1].before)))[0];
        if (groups.size > 1 && top && Math.abs((top[1].after - top[1].before) / (sum || 1)) > 0.7)
          r.info(
            'one part explains most of it',
            `${top[0]}. Look for what changed there first: a release, noindex, robots.txt, canonical, redirects`,
          );
      } else r.open('which part changed', 'the file has only dates. Export with date and page, or compare both periods in the Pages tab');
    }
  }

  // Lists without dates
  for (const f of files.filter((x) => x.has.length && !x.has.includes('date'))) {
    const clicks = total(f.rows, 'clicks');
    const name = `${f.has.join(' and ')} (${f.rows.length} rows)`;
    facts[name] = `${num(clicks)} clicks, ${num(total(f.rows, 'impressions'))} impressions`;
    if (f.compared) {
      const then = total(f.rows, 'before_clicks');
      facts[name] += `. In the period before: ${num(then)} clicks (${percent(clicks, then)})`;
      const moved = f.rows.map((x) => ({ x, diff: x.clicks - x.before_clicks })).filter(({ diff }) => diff);
      facts['largest changes'] = moved
        .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))
        .slice(0, 10)
        .map(({ x }) => `${f.has.map((h) => x[h]).join(', ')}: ${num(x.before_clicks)} -> ${num(x.clicks)} clicks`);
    }
    if (f.has.includes('query') && !f.has.includes('page')) {
      if (brand) {
        const re = new RegExp(brand, 'i');
        const own = f.rows.filter((x) => re.test(x.query));
        facts['brand queries'] = `${num(total(own, 'clicks'))} of ${num(clicks)} clicks`;
      }
      const leads = f.rows
        .filter((x) => x.position >= 4 && x.position <= 20 && x.impressions >= 100 && !(brand && new RegExp(brand, 'i').test(x.query)))
        .sort((a, b) => b.impressions - a.impressions)
        .slice(0, 10);
      if (leads.length)
        r.info(
          'queries near the top',
          'leads, no proof: open the results page of each before you change something',
          leads.map((x) => `${x.query}: position ${x.position.toFixed(1)}, ${num(x.impressions)} impressions, ${num(x.clicks)} clicks`),
        );
    }
    if (f.has.includes('query') && f.has.includes('page')) {
      const by = new Map();
      for (const row of f.rows) by.set(row.query, [...(by.get(row.query) ?? []), row]);
      const pairs = [...by]
        .map(([q, list]) => [q, list, total(list, 'impressions')])
        .filter(([, list, sum]) => sum >= 100 && list.filter((x) => x.impressions >= sum * 0.2).length > 1)
        .sort((a, b) => b[2] - a[2]);
      if (pairs.length)
        r.look(
          'two pages for one query',
          'no fault by itself. Act if both do the same job, both stand low, or the wrong one wins',
          pairs.map(
            ([q, list]) =>
              `${q}: ${list
                .sort((a, b) => b.impressions - a.impressions)
                .slice(0, 3)
                .map(
                  (x) =>
                    `${URL.parse(x.page)?.pathname ?? x.page} (position ${x.position.toFixed(1)}, ${num(x.impressions)} impressions, ${num(x.clicks)} clicks)`,
                )
                .join('; ')}`,
          ),
        );
      else r.pass('no query with two pages');
    }
  }
  const only = files.filter((x) => x.has.length === 1).map((x) => x.has[0]);
  if (only.includes('query') && only.includes('page') && !files.some((f) => f.has.includes('query') && f.has.includes('page')))
    r.open(
      'which page showed for which query',
      'two separate lists cannot tell. In Search Console click the query, then open the Pages tab, or ask the API for query and page together',
    );
  if (files.some((f) => f.has.includes('query')))
    r.open('hidden queries', 'Search Console leaves out rare searches, so the rows by query can add up to less than the total');
  return { facts, findings: r.items };
}

await runMain(
  import.meta.url,
  USAGE,
  { dims: { type: 'string' }, on: { type: 'string' }, brand: { type: 'string' }, offline: { type: 'boolean' }, json: { type: 'boolean' } },
  async (values, names) => {
    if (!names.length) throw usageError('which file?');
    if (values.on && !/^\d{4}-\d\d-\d\d$/.test(values.on)) throw usageError('--on needs a date like 2026-11-26');
    const read = names.map((name) => ({ name, ...readRows(readText(name), values.dims) }));
    const files = joinDated(read.filter((f) => f.rows.length && f.has.length));
    if (!files.length)
      throw new Error(
        `no file has a column for clicks and one for dates, pages or queries. The first line says: ${read.map((f) => f.head?.join(', ')).join(' | ')}`,
      );
    const { facts, findings } = await readTraffic(files, values);
    if (values.json) console.log(JSON.stringify({ facts, findings }, null, 2));
    else {
      for (const [name, value] of Object.entries(facts))
        say(Array.isArray(value) ? `${name}:\n${value.map((v) => `  ${v}`).join('\n')}` : `${name}: ${value}`);
      printReport(findings, { evidence: 10 });
    }
  },
  { most: Infinity },
);

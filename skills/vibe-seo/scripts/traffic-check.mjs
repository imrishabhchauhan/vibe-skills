#!/usr/bin/env node
// Reads exports of Google Search Console: is a change real, when did it start, where is it, and what else happened then.
import { get, printReport, report, runMain, usageError } from './lib.mjs';
import { BAD, days, groupOf, mean, num, percent, plus, total } from './lib-tables.mjs';
import { openLists, printFacts, readLists } from './queries-check.mjs';

const USAGE = `Usage: node traffic-check.mjs <file> [more files] [options]
  <file>             CSV from Search Console (Dates, Pages, Queries ...) or rows of its API as JSON
  --dims <a,b>       what "keys" of API rows mean, for example date,page
  --on <date>        the day when the traffic changed; without it the script looks for the largest step that did not go back
  --brand <regex>    split queries into brand and the rest
  --offline          do not ask Google's public list of updates, use the one in this file
  --json             print JSON

Clicks decide. Impressions, CTR and position of 13 May 2025 to 27 April 2026 are wrong at Google and are marked.
Exit code: 0 read, 2 could not tell.`;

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
    const x = map.get(d) ?? { date: d, clicks: 0, impressions: 0, weight: 0, placed: 0 };
    x.clicks += r.clicks;
    x.impressions += r.impressions;
    x.weight += r.position * r.impressions;
    if (r.position) x.placed += r.impressions;
    map.set(d, x);
  }
  return [...map.values()]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((x) => ({ ...x, position: x.placed ? x.weight / x.placed : 0 }));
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

export async function readTraffic(files, { on, brand, offline } = {}) {
  const r = report();
  const facts = {};
  const dated = files.filter((f) => f.has.includes('date'));
  for (const note of dated.flatMap((f) => f.notes)) r.look('the file', note);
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
      const pos = (p) => total(p, 'weight') / (total(p, 'placed') || 1);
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

  const lists = files.filter((x) => !x.has.includes('date'));
  if (lists.length) {
    const more = readLists(lists, { brand });
    Object.assign(facts, more.facts);
    r.items.push(...more.findings);
  }
  return { facts, findings: r.items };
}

await runMain(
  import.meta.url,
  USAGE,
  { dims: { type: 'string' }, on: { type: 'string' }, brand: { type: 'string' }, offline: { type: 'boolean' }, json: { type: 'boolean' } },
  async (values, names) => {
    if (!names.length) throw usageError('which file?');
    if (values.on && !/^\d{4}-\d\d-\d\d$/.test(values.on)) throw usageError('--on needs a date like 2026-11-26');
    const files = openLists(names, values.dims);
    const { facts, findings } = await readTraffic(files, values);
    if (values.json) console.log(JSON.stringify({ facts, findings }, null, 2));
    else {
      printFacts(facts);
      printReport(findings, { evidence: 10 });
    }
  },
  { most: Infinity },
);

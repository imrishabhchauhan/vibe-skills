// Shared by the scripts that read exports: tables, rows of Search Console and Analytics, addresses, and a little statistics.
import { usageError } from './lib.mjs';

const DAY = 864e5;
export const plus = (date, days) => new Date(Date.parse(date) + days * DAY).toISOString().slice(0, 10);
export const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
export const total = (list, key) => list.reduce((sum, x) => sum + (x[key] ?? 0), 0);
export const mean = (list) => list.reduce((a, b) => a + b, 0) / (list.length || 1);
export const percent = (a, b) => (b ? `${a >= b ? '+' : ''}${Math.round((100 * (a - b)) / b)}%` : 'new');
export const num = (n) => Math.round(n).toLocaleString('en-US');
/** A share, with one more digit when it is small: 0.12%, 4.1%, 38%. */
export const share = (x) => `${(100 * x).toFixed(x < 0.01 ? 2 : x < 0.1 ? 1 : 0)}%`;
export function groupBy(list, keyOf) {
  const map = new Map();
  for (const x of list) {
    const key = keyOf(x);
    if (map.has(key)) map.get(key).push(x);
    else map.set(key, [x]);
  }
  return map;
}

/** Google counted impressions, CTR and position wrongly. Clicks were not touched. https://support.google.com/webmasters/answer/6211453 */
export const BAD = ['2025-05-13', '2026-04-27'];

// ---------- statistics ----------

/** How far two counts lie apart, in steps of their own chance. Below 2 nobody can tell, from 3 on it is no chance. */
export const zOf = (before, after) => (before + after ? (after - before) / Math.sqrt(before + after) : 0);

/** The range in which the true share lies in 95 of 100 cases (Wilson). Also right for small numbers and for 0 of 20. */
export function range(hits, n) {
  if (!n) return [0, 1];
  const z = 1.96;
  const p = hits / n;
  const mid = (p + (z * z) / (2 * n)) / (1 + (z * z) / n);
  const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / (1 + (z * z) / n);
  return [Math.max(0, mid - half), Math.min(1, mid + half)];
}

// ---------- names ----------

/** Scripts that write words without a space between them, and Korean, which adds endings to a name. */
const NO_SPACES = `[${['Han', 'Hiragana', 'Katakana', 'Hangul', 'Thai', 'Lao', 'Khmer', 'Myanmar'].map((x) => `\\p{scx=${x}}`).join('')}]`;
const NO_SPACE = new RegExp(NO_SPACES, 'u');
const LETTER = `(?!${NO_SPACES})[\\p{L}\\p{M}\\p{N}]`;
/** The single names of a list like "Fixwell, Fix Well". The comma in "Acme, Inc." does not part two names. */
export const namesOf = (text) =>
  text
    .normalize('NFC')
    .replace(/,\s*(?:inc|ltd|limited|llc|llp|gmbh|corp|plc|co|pvt\.? ltd|private limited)\.?\s*(?=,|$)/gi, '')
    .split(',')
    .map((n) => n.trim())
    .filter(Boolean);

/** Finds a name as whole words, in several spellings. Null without a name. */
export function nameTest(names) {
  // The longest first: "Fixwell India" must not leave "India" behind.
  const byLength = namesOf(names).sort((a, b) => b.length - a.length);
  const list = byLength.map((name) => {
    const text = name
      .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      .replace(/['‘’ʼ]/g, "['‘’ʼ]")
      .replace(/\s+/g, '[\\s-]+');
    const [first, last] = [[...name][0], [...name].at(-1)];
    return `${NO_SPACE.test(first) ? '' : `(?<!${LETTER})`}${text}${NO_SPACE.test(last) ? '' : `(?!${LETTER})`}`;
  });
  if (!list.length) return null;
  const all = new RegExp(list.join('|'), 'giu');
  return {
    test: (text) => text.normalize('NFC').search(all) >= 0,
    without: (text) => text.normalize('NFC').replace(all, ' '),
  };
}

// ---------- addresses ----------

/** Added by ads, mails and Google's shopping listings. They do not change what the page shows. */
export const TRACKING = /^(utm_\w+|gclid|gbraid|wbraid|dclid|fbclid|msclkid|srsltid|igshid|mc_[ce]id|_gl|_ga|gad_\w+)$/i;

/** Under these names every customer has a site of his own. */
const SHARED =
  /\.(git(hub|lab)\.io|blogspot\.com|wordpress\.com|web\.app|firebaseapp\.com|vercel\.app|netlify\.app|pages\.dev|workers\.dev|herokuapp\.com|onrender\.com|myshopify\.com|wixsite\.com|webflow\.io|substack\.com|tumblr\.com|weebly\.com)$/;
const COUNTRY = /\.(co|com|org|net|ac|gov|edu|gen|firm|ind|res|nhs|or|ne|go)\.[a-z]{2}$/;
/** The part that somebody registered: example.co.uk and shop.example.co.uk are one site. */
export const siteOf = (host) =>
  host
    .split('.')
    .slice(COUNTRY.test(host) || SHARED.test(host) ? -3 : -2)
    .join('.');

/** Host and path the way both Google tools can be compared: without #, tracking and a slash at the end. */
export function pageKey(text, host = '') {
  const url = URL.parse(/^https?:/i.test(text) ? text : `https://${host || 'path.invalid'}${text.startsWith('/') ? '' : '/'}${text}`);
  if (!url) return { host: '', path: text };
  for (const name of [...url.searchParams.keys()]) if (TRACKING.test(name)) url.searchParams.delete(name);
  let path = url.pathname;
  try {
    path = decodeURI(path);
  } catch {
    // A broken percent code stays as it is.
  }
  const query = url.searchParams.size ? `?${url.searchParams}` : '';
  return {
    host: url.hostname === 'path.invalid' ? '' : url.hostname.replace(/^www\./, ''),
    path: (path.replace(/\/+$/, '') || '/') + query,
  };
}

/** The kind of page by its first folder, for example "/blog/...". */
export function groupOf(page) {
  const parts = pageKey(page).path.split('?')[0].split('/').filter(Boolean);
  return parts.length ? `/${parts[0]}${parts.length > 1 ? '/...' : ''}` : '/';
}

// ---------- reading ----------

/** JSON from an API or a connector. Some connectors wrap the rows in "result" or in a text. */
function jsonRows(text) {
  let data = JSON.parse(text);
  if (Array.isArray(data) && typeof data[0]?.text === 'string') data = JSON.parse(data[0].text);
  if (typeof data?.content?.[0]?.text === 'string') data = JSON.parse(data.content[0].text);
  data = data.result ?? data.data ?? data;
  return Array.isArray(data) ? { rows: data } : { ...data, rows: data.rows ?? [] };
}
const isJson = (text) => /^\s*[[{]/.test(text);
/** First and last day, when the connector names them. */
function periodOf(data) {
  const d = data.dates ?? data.date_range ?? {};
  const [from, to] = [d.start_date ?? d.start ?? d.startDate, d.end_date ?? d.end ?? d.endDate];
  return from && to ? [from, to] : null;
}

/** Lists of these lengths end because the tool stopped, not because the site has no more. */
const LIMITS = [500, 1000, 5000, 10_000, 25_000, 50_000, 100_000];
const SHORT = [20, 25];
/** What is known about the end of a list: rows read, rows there are, and whether it is cut (true, false or "perhaps"). A list by date ends by itself. */
function endOf(data, read, has) {
  const all = Number(data.rowCount ?? data.row_count ?? 0);
  const more = Boolean(data.next || data.pagination?.has_more || data.next_page_token);
  const days = has.join() === 'date';
  const byLength = LIMITS.includes(read) || (SHORT.includes(read) && !data.totals && 'perhaps');
  const cut = more || (all ? all > read : !days && byLength);
  return { read, all, cut, ends: [{ read, all, cut }] };
}

const ADDED = ['clicks', 'impressions', 'before_clicks', 'before_impressions', 'sessions', 'engaged', 'keyEvents', 'converted', 'events'];
ADDED.push('users', 'activeUsers', 'newUsers', 'views', 'revenue', 'transactions');
/** Rows of the same thing become one: counts are added, and the place is weighed by its impressions. */
export function addUp(rows, keyOf) {
  const map = new Map();
  for (const row of rows) {
    const key = keyOf(row);
    const known = map.get(key);
    if (!known) {
      map.set(key, { ...row });
      continue;
    }
    for (const time of ['', 'before_']) {
      const [place, seen] = [`${time}position`, `${time}impressions`];
      const [a, b] = [known, row].map((x) => (x[place] ? x[seen] : 0));
      if (a + b) known[place] = ((known[place] || 0) * a + (row[place] || 0) * b) / (a + b);
    }
    for (const name of ADDED) if (row[name] !== undefined) known[name] = (known[name] ?? 0) + row[name];
  }
  return [...map.values()];
}
const sameNames = (has) => (row) => has.map((name) => row[name]).join('\n');
const DURATION = /^(\d+\s*(h|m|s|min|sec)\.?\s*)+$|^\d+(:\d\d)+$/i;
const EMPTY = /^(null|undefined|nan|n\/?a|none|∞|)$/i;
/** Parts of the time and ids are written as numbers and still name something. */
const NAMED_BY_NUMBER = /^(nth)?(iso|date|day|year)?(hour|minute|week|month|quarter|year)(of(day|week|month|year))?$|^dayofweek$/i;
const LONG_TIME = /^(nth|iso)?(year)?(iso)?(week|month|quarter|year)(of(year|month))?$/i;
const MONEY =
  /(?<!\p{L})(us|r|a|nz|hk|s|c)(?=\$)|\p{Sc}|(?<!\p{L})(usd|eur|gbp|inr|aed|chf|aud|cad|jpy|cny|brl|mxn|zar|sek|nok|dkk|pln|czk|huf|try|sar|qar|sgd|rs|kr|zł|kč|ft|lei)\.?(?!\p{L})/giu;
/**
 * Columns that this script does not know, but that name things: two rows that differ there are two things.
 * `names` holds null for the known ones, and `sure` tells which ones the API itself calls a dimension.
 * Money (₹200), changes (+3) and empty cells are values, no names.
 */
function unknownOf(names, rows, sure = () => false) {
  const isWord = (x) => {
    const value = String(x ?? '')
      .replace(MONEY, '')
      .replace(/[+~<>≈−–↑↓▲▼()]/g, '')
      .replace(/(?<=\d)\s?(k|m|b|bn|mio|mrd|cr)\.?\s*$/i, '')
      .trim();
    return !EMPTY.test(value) && Number.isNaN(number(value, true)) && !DURATION.test(value);
  };
  // 1, 2, 3 ... beside the rows is a number of the row, no name.
  const running = (i) => {
    const values = rows.map((r) => Number(r[i]));
    return new Set(values).size === rows.length && values.every((x) => x < rows.length + 2);
  };
  const short = (name) => name.replace(/[\s_-]/g, '');
  const byNumber = (name, i) => NAMED_BY_NUMBER.test(short(name)) || (/(^|[a-z_\s])I[dD]$|[_\s]id$/.test(name) && !running(i));
  const dims = names.flatMap((name, i) => (name && (sure(i) || byNumber(name, i) || rows.some((r) => isWord(r[i]))) ? [i] : []));
  const long = dims.filter((i) => LONG_TIME.test(short(names[i])));
  return {
    names: dims.map((i) => names[i]).join(),
    of: (r) => dims.map((i) => r[i]).join('\n'),
    times: long.length ? new Set(rows.map((r) => long.map((i) => r[i]).join())) : null,
  };
}
/** One row for each name. The rows as they were are kept in `parts`, so that joinFiles can tell a second part from a copy. */
function summed(file, unknown) {
  const key = sameNames(file.has);
  for (const end of file.ends ?? []) end.spans = [spanOf(file)];
  file.times = unknown.times;
  if (unknown.names) {
    file.extra = unknown.names;
    file.parts = addUp(file.rows, (row) => `${key(row)}\n${row.extra}`);
    file.rows = file.parts.map(({ extra, ...row }) => row);
  }
  if (file.has.length) file.rows = addUp(file.rows, key);
  return file;
}
/** Two files hold the same list when they have the same columns, in any order. */
export const listOf = (file) => [...file.has].sort().join();

/** Lines before the table that begin with # are remarks of the tool, as in exports of Analytics. */
export function csv(all) {
  const text = all.replace(/^(?:[ \t]*(?:#[^\n]*)?\r?\n)+/, '');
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
  ['ctr', /\bctr\b|taux de clic|percentuale di clic|click.?through/i],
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

const digits = (value) => String(value ?? '').replace(/[%\s'’]/g, '');
const IS_NUMBER = /^-?\d[\d.,]*$/;
/** 1,234 and 12.125 can be thousands or a fraction. 0.500, 1234.567 and 3.5 cannot be thousands. */
const EITHER = /^-?[1-9]\d{0,2}[.,]\d{3}$/;
/**
 * Numbers like 1,234 or 1.234 or 1’234 or 1,23,456 or 1,234.00 or 12,3 %. NaN when it is none, for example 1.2K.
 * `point` is the mark that this file writes before a fraction, when that is known. Otherwise size decides:
 * a place and a share are small, so 8,345 is 8.345 there and 8345 in a column of counts.
 */
export function number(value, small = false, point = null) {
  if (typeof value === 'number') return value;
  const t = digits(value);
  if (/^[-–—]?$/.test(t)) return 0;
  if (!IS_NUMBER.test(t)) return NaN;
  const marks = t.replace(/[^.,]/g, '');
  const at = Math.max(t.lastIndexOf('.'), t.lastIndexOf(','));
  const single = !marks.slice(0, -1).includes(marks.at(-1));
  const decimal = at > 0 && single && (marks.length > 1 || (EITHER.test(t) ? (point ? marks === point : small) : true));
  return decimal ? Number(`${t.slice(0, at).replace(/[.,]/g, '')}.${t.slice(at + 1)}`) : Number(t.replace(/[.,]/g, ''));
}
/** A file writes all its numbers in one way: 3.5 in any cell proves that 12.125 is a little more than twelve. Null when nothing proves it. */
function pointOf(values) {
  const found = new Set();
  for (const t of values.map(digits)) {
    const marks = t.replace(/[^.,]/g, '');
    if (!marks || !IS_NUMBER.test(t) || EITHER.test(t)) continue;
    const thousands = marks.slice(0, -1).includes(marks.at(-1));
    found.add(thousands === (marks.at(-1) === ',') ? '.' : ',');
  }
  return found.size === 1 ? [...found][0] : null;
}
/** Programs write 12.345 for a little more than twelve, whatever the column. */
const plain = (value, small) => (/^-?\d+(\.\d+)?(e[-+]?\d+)?$/i.test(value) ? Number(value) : number(value, small));
/** Reads cells and remembers those that are no number. */
function cells(read, notes) {
  let strange = 0;
  return {
    of(value, small) {
      const n = read(value, small);
      if (Number.isNaN(n)) strange += 1;
      return n || 0;
    },
    done() {
      if (strange) notes.push(`${strange} ${strange === 1 ? 'cell is' : 'cells are'} no number and count${strange === 1 ? 's' : ''} as 0`);
    },
  };
}

/** Some tools write several tables into one file, parted by an empty line or by remarks. Takes the first one whose names fit. */
function tableOf(text, fits, notes) {
  const tables = [[]];
  for (const r of csv(text)) {
    const part = tables.at(-1);
    const ends = (r.length === 1 && !r[0].trim()) || (r[0].startsWith('#') && r.length !== part[0]?.length);
    if (!ends) part.push(r);
    else if (part.length) tables.push([]);
  }
  const full = tables.filter((x) => x.length);
  const at = Math.max(
    0,
    full.findIndex(([head]) => fits(head)),
  );
  if (full.filter(([head]) => head.length > 1).length > 1)
    notes.push(`the file holds more than one table. Only the one that begins with "${full[at][0].slice(0, 3).join(', ')}" was read`);
  return full[at] ?? [[]];
}
const TOTAL = /^(totals?|gesamt|insgesamt|summe|suma|totale|totaal|razem|toplam|итого|合計|合计|합계|कुल)$/i;
const GRAND =
  /^(grand totals?|gesamtsumme|gesamtergebnis|(suma )?total general|total g[ée]n[ée]ral|totale complessivo|eindtotaal|genel toplam|suma końcowa|общий итог|総計|總計|总计|총계|कुल योग)$/i;
const isTotal = (name) => TOTAL.test(name.trim()) || GRAND.test(name.trim());
/** A line with the sum of all others is no page and no search. "total" can also be a real search, so the numbers and the place decide. */
function withoutTotals(rows, name, keys) {
  const sums = keys.map((k) => total(rows, k));
  const isSum = (x, i) =>
    keys.every((k, n) => Math.abs(2 * x[k] - sums[n]) <= 1) || (i === rows.length - 1 && keys.every((k, n) => 2 * x[k] >= sums[n]));
  // Search Console writes every search in small letters, so "Total" is none. "total" can be the name of a company.
  const noSearch = (x) => name !== 'query' || x[name] !== x[name].toLowerCase();
  return rows.filter(
    (x, i) => !(GRAND.test(x[name].trim()) || (TOTAL.test(x[name].trim()) && (noSearch(x) || (rows.length > 2 && isSum(x, i))))),
  );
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
  if (head.length !== 5 || !first || !/%/.test(first[3]) || first.slice(1).some((cell) => Number.isNaN(number(cell)))) return null;
  const list = /^[\d./-]{8,10}$/.test(first[0]) ? 'date' : /^https?:/.test(first[0]) ? 'page' : 'query';
  return [list, 'clicks', 'impressions', 'ctr', 'position'];
}

/** Rows of Search Console, from its export or its API. A position of 0 means that the tool had no value. */
export function readRows(text, dims) {
  if (isJson(text)) {
    const data = jsonRows(text);
    const list = data.rows;
    if (list[0]?.keys && !dims) throw usageError('rows of the API need --dims, for example --dims date,page');
    const names = dims?.split(',').map((d) => d.trim());
    const whole = data.totals ?? data.coverage ?? {};
    const notes = [];
    const cell = cells(plain, notes);
    const rows = list.map((row) => ({
      ...Object.fromEntries((row.keys ?? []).map((k, i) => [names[i], k])),
      ...row,
      clicks: cell.of(row.clicks),
      impressions: cell.of(row.impressions),
      position: cell.of(row.position, true),
    }));
    cell.done();
    const columns = [...new Set(rows.flatMap((row) => Object.keys(row)))];
    const has = columns.filter((k) => LISTS.includes(k));
    const strange = columns.filter((k) => !LISTS.includes(k) && !['keys', 'clicks', 'impressions', 'position', 'ctr'].includes(k));
    const values = (row) => strange.map((k) => row[k]);
    const unknown = unknownOf(strange, rows.map(values));
    if (unknown.names) for (const row of rows) row.extra = unknown.of(values(row));
    const file = {
      has,
      rows,
      notes,
      ...endOf(data, rows.length, has),
      whole: {
        clicks: Number(whole.clicks ?? whole.total_clicks) || 0,
        impressions: Number(whole.impressions ?? whole.total_impressions) || 0,
      },
      period: periodOf(data),
    };
    return finished(file, unknown);
  }
  const notes = [];
  const namesIn = (head) => head.map((name) => COLUMNS.find(([, re]) => re.test(name.trim()))?.[0]);
  const fits = (found) => found.includes('clicks') && found.some((f) => LISTS.includes(f));
  const [head, ...lines] = tableOf(text, (row) => fits(namesIn(row)), notes);
  const body = lines.filter((r) => r.length >= head.length - 1 && r[0]);
  let found = namesIn(head);
  if (!fits(found)) {
    found = byPlace(head, body);
    if (!found) return { has: [], rows: [], notes, head };
    notes.push(`the names of the columns are unknown, so they were read by their place: ${head.join(', ')}`);
  }
  // A comparison has each number twice: this period, then the one before.
  const compared = found.filter((name) => name === 'clicks').length > 1;
  const earlierFirst = compared && /prev|vorher|vorig|anterior|préc|precedent|poprzedn|前/i.test(head[found.indexOf('clicks')]);
  const names = found.map((name, i) => {
    const turn = found.slice(0, i).filter((other) => other === name).length;
    if (!name || turn > (LISTS.includes(name) ? 0 : 1)) return null;
    return !LISTS.includes(name) && (turn === 1) !== earlierFirst ? `before_${name}` : name;
  });
  const point = pointOf(body.flatMap((r) => r.filter((_, i) => found[i] && !LISTS.includes(found[i]))));
  const cell = cells((value, small) => number(value, small, point), notes);
  const read = (name, value) => (LISTS.includes(name) ? value : cell.of(value, !COUNTS.some((c) => name.endsWith(c))));
  const has = [...new Set(found.filter((f) => LISTS.includes(f)))];
  const unknown = unknownOf(
    head.map((name, i) => (found[i] ? null : name)),
    body,
  );
  const all = body.map((r) => ({
    ...Object.fromEntries(names.flatMap((name, i) => (name ? [[name, read(name, r[i])]] : []))),
    ...(unknown.names ? { extra: unknown.of(r) } : {}),
  }));
  cell.done();
  const rows = withoutTotals(all, has[0], ['clicks', ...(found.includes('impressions') ? ['impressions'] : [])]);
  return finished({ has, rows, notes, compared, ...endOf({}, rows.length, has), whole: {} }, unknown);
}

/** Days in one form, and one row for each name. */
function finished(file, unknown) {
  if (file.has.includes('date') && file.rows.length) {
    const dates = isoDates(file.rows.map((row) => row.date));
    for (const [i, row] of file.rows.entries()) row.date = dates[i];
  }
  return summed(file, unknown);
}

/** The highest and the lowest count of a list that is sorted by it. Null for any other order: then nobody can tell where the next part begins. */
function spanOf({ has, rows }) {
  const count = ADDED.find((name) => rows[0] && name in rows[0]);
  if (!count || has.includes('date') || rows.some((row, i) => i && row[count] > rows[i - 1][count])) return null;
  return [rows[0][count], rows.at(-1)[count]];
}
/** The second part of one list begins where the first one stopped. */
const goesOn = (spans, next) => !next || spans.every((x) => !x || next[0] <= x[1] || x[0] <= next[1]);
/**
 * Two files that name the same number of all rows are parts of one list. With another number they are two lists, and each has its own end.
 * When no file names it, two exports that both begin at the top, of two folders for example, are two lists too.
 */
function joinEnds(known, file, twice) {
  const [more] = file.ends;
  const same = known.ends.find((x) => x.all === more.all && (more.all || twice || goesOn(x.spans, more.spans[0])));
  known.ends = same ? known.ends.filter((x) => x !== same) : known.ends;
  const read = (same?.read ?? 0) + more.read - (same ? twice : 0);
  const spans = [...(same?.spans ?? []), ...more.spans];
  known.ends = [...known.ends, { all: more.all, read, spans, cut: more.all ? more.all > read : more.cut && (same?.cut ?? true) }];
  known.read = total(known.ends, 'read');
  known.all = total(known.ends, 'all');
  known.cut = known.ends.some((x) => x.cut === true) || (known.ends.find((x) => x.cut)?.cut ?? false);
}

/**
 * Files with the same columns are parts of one list. A row that stands in both counts once.
 * The same rows with other numbers are two periods, and those must not be added.
 */
export function joinFiles(files) {
  const joined = new Map();
  for (const file of files) {
    const known = joined.get(listOf(file));
    if (!known) {
      joined.set(listOf(file), { ...file });
      continue;
    }
    // With the same unknown columns the rows are joined as they were. Otherwise only their sums can be compared.
    const fine = Boolean(known.parts && file.parts && known.extra === file.extra);
    const nameOf = sameNames(known.has);
    const rowKey = (row) => (fine ? `${nameOf(row)}\n${row.extra}` : nameOf(row));
    const [first, second] = fine ? [known.parts, file.parts] : [known.rows, file.rows];
    const rows = new Map(first.map((row) => [rowKey(row), row]));
    const both = second.filter((row) => rows.has(rowKey(row)));
    const differs = (row) => {
      const old = rows.get(rowKey(row));
      return ADDED.some((name) => name in old && name in row && old[name] !== row[name]);
    };
    const names = new Set(known.rows.map(nameOf));
    const again = file.rows.filter((row) => names.has(nameOf(row))).length;
    // Only the API says for sure that two files are parts of one list: both name the same number of all rows.
    const oneList = Boolean(file.ends[0].all) && known.ends.some((x) => x.all === file.ends[0].all);
    // November in one file and December in the other.
    const months = known.times && file.times && ![...file.times].some((x) => known.times.has(x));
    const twoTimes = months && !oneList && again > 0.5 * Math.min(known.rows.length, file.rows.length);
    if (!file.has.includes('date') && (twoTimes || both.filter(differs).length > 0.1 * Math.min(first.length, second.length)))
      throw usageError(
        `two lists by ${file.has.join(' and ')} have the same rows with other numbers: two periods? ${file.counts ? 'Give one period at a time' : 'Give the older one with --before to queries-check.mjs'}`,
      );
    // Two reports can also hold the same rows with other columns.
    for (const row of second) rows.set(rowKey(row), { ...rows.get(rowKey(row)), ...row });
    const all = [...rows.values()];
    known.parts = fine ? all : null;
    known.rows = fine
      ? addUp(
          all.map(({ extra, ...row }) => row),
          nameOf,
        )
      : all;
    known.notes = [...new Set([...known.notes, ...file.notes])];
    if (known.times && file.times) known.times = new Set([...known.times, ...file.times]);
    if (fine && !oneList && !file.has.includes('date') && !both.length && again >= 10 && again === file.rows.length)
      known.doubt = `two files hold the same names and differ only in "${known.extra}". They were added up as parts of one list. If they are two periods, give one at a time`;
    if (known.counts) known.counts = [...new Set([...known.counts, ...file.counts])];
    joinEnds(known, file, both.length);
  }
  return [...joined.values()];
}

// ---------- Google Analytics 4 ----------

/** The names on the screen of GA4 (English) and the names of its API. */
const GA_NAMES = [
  ['landingPage', /^landing ?page( \+ query string|plusquerystring)?$/],
  ['pagePath', /^(page ?path( and screen class|\+ query string|plusquerystring)?|page path)$/],
  ['hostName', /^host ?name$/],
  ['date', /^(date|day)$/],
  ['eventName', /^event ?name$/],
  ['period', /^(date ?range|comparison)$/],
  [
    'channel',
    /^((session )?(primary channel group|default channel group|sessiondefaultchannelgroup|sessionprimarychannelgroup).*|sessiondefaultchannelgrouping)$/,
  ],
  ['sourceMedium', /^session ?source( \/ |\/| )?medium$/],
  ['source', /^session ?source$/],
  ['medium', /^session ?medium$/],
  ['country', /^country$/],
  ['device', /^device ?category$/],
  ['sessions', /^sessions$/],
  ['engaged', /^engaged ?sessions$/],
  ['keyEvents', /^(session )?key ?events$/],
  ['rate', /^session ?key ?event ?rate$/],
  ['events', /^event ?count$/],
  ['users', /^total ?users$/],
  ['activeUsers', /^active ?users$/],
  ['newUsers', /^new ?users$/],
  ['views', /^(views|screen ?page ?views)$/],
  ['revenue', /^(total ?revenue|purchase ?revenue)$/],
  ['transactions', /^(transactions|ecommerce ?purchases)$/],
];
export const GA_COUNTS = [
  'sessions',
  'engaged',
  'keyEvents',
  'events',
  'users',
  'activeUsers',
  'newUsers',
  'views',
  'revenue',
  'transactions',
];
const gaName = (name) => GA_NAMES.find(([, re]) => re.test(name.trim().toLowerCase().replace(/_/g, '')))?.[0];
/** The media for which Analytics has a channel. All others end in "Unassigned", if the source is not known either. https://support.google.com/analytics/answer/9756891 */
export const MEDIUM =
  /^(organic|referral|app|link|e[-_ ]?mail|social([- ](network|media))?|sm|affiliate|audio|sms|ai-assistant|display|banner|expandable|interstitial|cpm|\(none\)|ppc|retargeting|paid.*|.*cp.*|.*video.*|.*push|.*(mobile|notification).*)$/i;

const isReport = (found) => found.some((f) => GA_COUNTS.includes(f)) && found.some((f) => f && !GA_COUNTS.includes(f));
/** Two periods or a comparison in one report: only the first is read, because adding them would count people twice. */
function onePeriod(rows, notes) {
  const names = [...new Set(rows.map((x) => x.period))];
  // 2026-11-30, 20261130 and "Nov 1 - Nov 30, 2026"
  const dayIn = (name) => {
    const words = Date.parse(`${/[A-Z][a-z]{2,8} \d{1,2}, \d{4}/.exec(name)?.[0]} UTC`);
    return (
      /\d{4}-?\d\d-?\d\d/.exec(name)?.[0].replace(/-/g, '') ?? (words ? new Date(words).toISOString().slice(0, 10).replace(/-/g, '') : '')
    );
  };
  const latest = names.every(dayIn) ? [...names].sort((a, b) => dayIn(b).localeCompare(dayIn(a)))[0] : names[0];
  const kept = names.find((x) => x === 'date_range_0') ?? names.find((x) => /^(current|this)\b/i.test(x)) ?? latest;
  if (names.length > 1)
    notes.push(
      `the report holds ${names.length} periods or groups. Only "${kept}" was read, and not ${names.filter((x) => x !== kept).join(', ')}`,
    );
  return rows.filter((x) => x.period === kept).map(({ period, ...row }) => row);
}

/** Rows of a GA4 report: its API (both spellings), a connector with named fields, or the CSV of the screen. Null when it is something else. */
export function readAnalytics(text) {
  const notes = [];
  let head;
  let lines;
  let data = {};
  if (isJson(text)) {
    data = jsonRows(text);
    const names = (list) => (list ?? []).map((x) => x.name);
    const dims = data.dimensionHeaders ?? data.dimension_headers;
    if (dims) {
      head = [...names(dims), ...names(data.metricHeaders ?? data.metric_headers)];
      lines = data.rows.map((r) =>
        [...(r.dimensionValues ?? r.dimension_values ?? []), ...(r.metricValues ?? r.metric_values ?? [])].map((x) => x.value),
      );
    } else {
      head = [...new Set(data.rows.flatMap((r) => Object.keys(r)))];
      lines = data.rows.map((r) => head.map((name) => r[name]));
    }
  } else [head = [], ...lines] = tableOf(text, (row) => isReport(row.map(gaName)), notes);
  const found = head.map(gaName);
  if (!isReport(found)) return null;
  const has = [...new Set(found.filter((f) => f && f !== 'rate' && f !== 'period' && !GA_COUNTS.includes(f)))];
  const column = (test) => lines.flatMap((r) => r.filter((_, i) => test(found[i], head[i])));
  const point = isJson(text)
    ? null
    : pointOf(column((f, name) => f === 'rate' || GA_COUNTS.includes(f) || /rate|time|average|per |value/i.test(name)));
  // Key events and money can have fractions, so a lone 12.125 has two meanings.
  const lone = isJson(text) || point ? null : column((f) => ['keyEvents', 'revenue'].includes(f)).find((x) => /^\d{1,3}\.\d{3}$/.test(x));
  if (lone) notes.push(`"${lone}" can be a fraction or thousands. It was read as ${num(number(lone))}`);
  const cell = cells(isJson(text) ? plain : (value, small) => number(value, small, point), notes);
  const dimensions = (data.dimensionHeaders ?? data.dimension_headers ?? []).length;
  const unknown = unknownOf(
    head.map((name, i) => (found[i] ? null : name)),
    lines,
    (i) => i < dimensions,
  );
  let rows = [];
  for (const line of lines) {
    const row = {};
    for (const [i, name] of found.entries()) {
      if (!name || name in row) continue;
      if (GA_COUNTS.includes(name)) row[name] = cell.of(line[i]);
      else if (name === 'rate') row.rate = cell.of(line[i], true) / (/%/.test(line[i]) ? 100 : 1);
      else row[name] = String(line[i] ?? '');
    }
    if (has.some((name) => isTotal(row[name]) || /^reserved_/i.test(row[name]))) continue;
    if (unknown.names) row.extra = unknown.of(line);
    if ('rate' in row && 'sessions' in row) row.converted = Math.round(row.rate * row.sessions);
    delete row.rate;
    if (row.sourceMedium && !row.source) [row.source, row.medium = '(not set)'] = row.sourceMedium.split(' / ');
    rows.push(row);
  }
  cell.done();
  const written = rows.length;
  const periods = new Set(rows.map((x) => x.period)).size;
  if (found.includes('period')) rows = onePeriod(rows, notes);
  const kept = rows.length;
  // On the screen the line with the totals has no name. A real row without a name, a visit without a landing page, is smaller.
  const main = found.find((f) => GA_COUNTS.includes(f));
  const isSum = (row) => {
    const others = total(rows, main) - row[main];
    return row[main] >= 0.9 * others && rows.every((x) => x[main] <= row[main]);
  };
  if (!isJson(text) && rows.length > 1) rows = rows.filter((row) => has.some((name) => row[name]) || !isSum(row));
  // The limit of a tool counts the rows of the whole file, with all periods.
  const end = endOf(data, isJson(text) ? lines.length : written - (kept - rows.length) * periods, has);
  if (has.includes('sourceMedium')) has.push('source', 'medium');
  if (has.includes('date') && rows.length) isoDates(rows.map((r) => r.date)).forEach((d, i) => (rows[i].date = d));
  const meta = data.metadata ?? {};
  if (meta.subjectToThresholding ?? meta.subject_to_thresholding)
    notes.push('Analytics left out rows with few people (thresholds). Take a longer time');
  if (meta.dataLossFromOtherRow ?? meta.data_loss_from_other_row)
    notes.push('too many different values: a part stands in the row "(other)"');
  if ((meta.samplingMetadatas ?? meta.sampling_metadatas)?.length) notes.push('the numbers are estimated from a sample');
  const counts = found.filter((f) => GA_COUNTS.includes(f));
  if (found.includes('rate') && counts.includes('sessions')) counts.push('converted');
  return summed({ has, counts, rows, notes, ...end }, unknown);
}

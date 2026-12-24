#!/usr/bin/env node
// Reads lists of Search Console (searches, pages, or both together): where clicks can be won, where they are lost, and what nobody can tell.
import { domainToUnicode } from 'node:url';
import { printReport, readText, report, runMain, safeText, say, usageError } from './lib.mjs';
import {
  addUp,
  BAD,
  days,
  groupBy,
  groupOf,
  joinFiles,
  listOf,
  num,
  pageKey,
  percent,
  range,
  readRows,
  share,
  total,
  zOf,
} from './lib-tables.mjs';

const USAGE = `Usage: node queries-check.mjs <file> [more parts of the same list] [options]
  <file>             CSV from Search Console, or rows of its API as JSON. Best: query and page together, all rows
  --before <file>    the same list for the period before, of the same length: what was lost, and why (may be given several times)
  --brand <regex>    your own names. Without it the script guesses from the address
  --dims <a,b>       what "keys" of API rows mean, for example query,page
  --json             print JSON

The click rates it compares with are your own, never those of other sites.
Exit code: 0 read, 2 could not tell.`;

// ---------- words and places ----------

const SMALL = new Set('of and the in for at to a an on de la le der die das und'.split(' '));
const words = (text) =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim()
    .split(' ');

/** True when a search holds nothing but the name in the address, or its first letters: "ccsu" for /chaudhary-charan-singh-university. */
export function nameOnly(query, path) {
  const slug = words(path.split('?')[0].split('/').filter(Boolean).at(-1) ?? '');
  const initials = slug
    .filter((w) => !SMALL.has(w))
    .map((w) => w[0])
    .join('');
  return words(query).every(
    (w) =>
      SMALL.has(w) || slug.includes(w) || (w.length > 1 && initials.startsWith(w)) || (w.length > 2 && slug.some((s) => s.startsWith(w))),
  );
}

/** "example" for www.example.co.uk. */
const nameOf = (host) => {
  const parts = domainToUnicode(host).split('.').slice(0, -1);
  if (parts.length > 1 && /^(com?|org|net|ac|gov|edu)$/.test(parts.at(-1))) parts.pop();
  return parts.at(-1) ?? '';
};
/** A search for the own name: one word that begins with it, or several words that make it up. */
function brandTest(rows, given) {
  if (given) {
    let re;
    try {
      re = new RegExp(given, 'i');
    } catch {
      throw usageError(
        `--brand "${given}" is no search pattern. Put a backslash before signs such as + ( ) [ ] ? *, for example "c\\+\\+"`,
      );
    }
    return { is: (query) => re.test(query), text: `--brand ${given}` };
  }
  const hosts = groupBy(
    rows.filter((r) => r.host),
    (r) => nameOf(r.host),
  );
  const [name = ''] = [...hosts].sort((a, b) => b[1].length - a[1].length)[0] ?? [];
  const plain = words(name).join('');
  if (plain.length < 3) return { is: () => false, text: null };
  const is = (query) => {
    const list = words(query);
    if (plain.length > 3 && list.some((w) => w.startsWith(plain))) return true;
    return list.some((_, i) => list.some((__, k) => k >= i && list.slice(i, k + 1).join('') === plain));
  };
  return { is, text: `guessed from the address: ${plain}`, guess: plain };
}

const BINS = [
  ['1', 0.5, 1.5],
  ['2 to 3', 1.5, 3.5],
  ['4 to 5', 3.5, 5.5],
  ['6 to 10', 5.5, 10.5],
  ['11 to 20', 10.5, 20.5],
];
const binOf = (position) => BINS.findIndex(([, from, to]) => position >= from && position < to);
/** Views and clicks at each place. */
function curveOf(rows) {
  const bins = BINS.map(() => ({ n: 0, clicks: 0 }));
  for (const r of rows) {
    const bin = bins[binOf(r.position)];
    if (bin) {
      bin.n += r.impressions;
      bin.clicks += r.clicks;
    }
  }
  return bins;
}
const sum = (bins, from, to) => ({ n: total(bins.slice(from, to), 'n'), clicks: total(bins.slice(from, to), 'clicks') });
const between = ([low, high]) => (share(low) === share(high) ? share(low) : `${share(low)} to ${share(high)}`);
const span = (low, high) => (num(low) === num(high) ? num(low) : `${num(low)} to ${num(high)}`);

/**
 * One row for each query and page. Countries, devices and other spellings of the address are added up.
 * Rows with # are jump links into the same page, seen together with it: their clicks count, their impressions must not be added.
 */
function onePage(rows) {
  const id = (x) => `${x.query ?? ''}\n${x.page ?? ''}`;
  const seen = new Map();
  for (const x of addUp(rows, id)) {
    if (x.page !== undefined) x.page = x.page.split('#')[0];
    const known = seen.get(id(x));
    if (!known) seen.set(id(x), x);
    else {
      known.clicks += x.clicks;
      if (x.impressions > known.impressions) [known.impressions, known.position] = [x.impressions, x.position];
    }
  }
  const named = [...seen.values()].map((x) => {
    const { host, path } = pageKey(x.page ?? '/');
    return { ...x, host, page: x.page === undefined ? undefined : path };
  });
  return addUp(named, (x) => `${x.query ?? ''}\n${x.host}${x.page ?? ''}`);
}

// ---------- one period ----------

/** The kinds of page that get less than half the click rate of the rest of the site at places 4 to 10. */
function weakKinds(rows, r) {
  const weak = new Set();
  const seen = rows.filter((x) => x.position >= 3.5 && x.position < 10.5);
  const all = { n: total(seen, 'impressions'), clicks: total(seen, 'clicks') };
  for (const [kind, list] of groupBy(seen, (x) => x.kind)) {
    const n = total(list, 'impressions');
    const clicks = total(list, 'clicks');
    const rest = { n: all.n - n, clicks: all.clicks - clicks };
    if (n < 2000 || rest.n < 1000 || rest.clicks < 10 || range(clicks, n)[1] * 2 > range(rest.clicks, rest.n)[0]) continue;
    weak.add(kind);
    const plain = list.filter((x) => x.query && nameOnly(x.query, x.page));
    const names = total(plain, 'impressions') / n;
    const pages = new Set(list.map((x) => x.page)).size;
    r.look(
      'many impressions, hardly a click',
      `${kind} (${num(pages)} pages): ${num(n)} impressions at places 4 to 10 and ${num(clicks)} clicks, ${share(clicks / n)}. The rest of the site gets ${share(rest.clicks / rest.n)} there. ` +
        (names > 0.4 && pages > 9
          ? `${share(names)} of the impressions come from searches that are only the name on the page. If it is somebody else's name, people want the site of its owner: a better title will not change that. Count these impressions as no success, and look for searches with one more word`
          : 'Open the results page of the largest searches: an answer, a map or shops above you, or people who want something else'),
      (list[0].query ? list : [])
        .sort((a, b) => b.impressions - a.impressions)
        .slice(0, 6)
        .map(
          (x) =>
            `${safeText(x.query)}: place ${x.position.toFixed(1)}, ${num(x.impressions)} impressions, ${num(x.clicks)} clicks (${x.name})`,
        ),
    );
  }
  return weak;
}

/** Pages that get clearly fewer clicks than the other pages of the same kind at the same places. */
function belowOwnUsual(rows, r) {
  const site = curveOf(rows);
  const kinds = new Map([...groupBy(rows, (x) => x.kind)].map(([kind, list]) => [kind, curveOf(list)]));
  const found = [];
  let judged = 0;
  for (const list of groupBy(rows, (x) => x.id).values()) {
    const own = curveOf(list);
    const kind = kinds.get(list[0].kind);
    // The own kind of page is the fairer measure, if it has enough clicks without this page.
    const base = total(kind, 'clicks') - total(own, 'clicks') >= 50 ? kind : site;
    let [n, expected, spread] = [0, 0, 0];
    for (const [i, bin] of own.entries()) {
      const rest = { n: base[i].n - bin.n, clicks: base[i].clicks - bin.clicks };
      if (rest.n < 500 || !bin.n) continue;
      const rate = rest.clicks / rest.n;
      n += bin.n;
      expected += bin.n * rate;
      spread += bin.n * rate * (1 - rate);
    }
    if (n < 200) continue;
    judged += 1;
    const clicks = total(own, 'clicks');
    if (clicks < expected - 3 * Math.sqrt(spread) && expected - clicks >= 10)
      found.push({ name: list[0].name, clicks, expected, n, top: list.sort((a, b) => b.impressions - a.impressions)[0] });
  }
  if (found.length)
    r.look(
      'fewer clicks than your other pages at the same place',
      'more than chance. Look at the results page of the main search first, then at title and description. The cause can also be an answer above all results',
      found
        .sort((a, b) => b.expected - b.clicks - (a.expected - a.clicks))
        .map(
          (x) =>
            `${x.name}: ${num(x.clicks)} clicks of ${num(x.n)} impressions, your usual would be about ${num(x.expected)}${x.top.query ? `. Main search: ${safeText(x.top.query)} (place ${x.top.position.toFixed(1)})` : ''}`,
        ),
    );
  else if (judged) r.pass('no page gets clearly fewer clicks than your others at the same place');
  if (!judged)
    r.open('click rate of single pages', 'too few impressions to tell a weak title from chance (200 for a page, 500 for a place)');
}

/** What pages near the top could bring, by the click rate of their own kind and by how much more this site gets at places 1 to 3. */
function chances(rows, weak, both, ownName, r) {
  const near = (x) => x.position >= 3.5 && x.position < 20.5;
  const list = [
    ...groupBy(
      rows.filter((x) => near(x) && !(weak.has(x.kind) && (!x.query || nameOnly(x.query, x.page)))),
      (x) => x.id,
    ).values(),
  ]
    .map((part) => ({
      part: part.sort((a, b) => b.impressions - a.impressions),
      n: total(part, 'impressions'),
      clicks: total(part, 'clicks'),
    }))
    .filter((x) => x.n >= 100)
    .sort((a, b) => b.n - a.n);
  if (!list.length) return r.info('no page near the top', 'nothing with 100 impressions at places 4 to 20 in this file');

  // Without the weak kinds and the home page, which people find by its name: they would make a better place look worth far more.
  const curve = curveOf(rows.filter((x) => !weak.has(x.kind) && x.page !== '/'));
  const [top, below] = [sum(curve, 0, 2), sum(curve, 2, 4)];
  const known = both && ownName && top.n >= 300 && top.clicks >= 10 && below.clicks >= 10;
  let gain = () => '';
  if (known) {
    const usual = below.clicks / below.n;
    const lift = range(top.clicks, top.n).map((x) => x / usual);
    const kinds = new Map([...groupBy(rows, (x) => x.kind)].map(([kind, all]) => [kind, sum(curveOf(all), 2, 4)]));
    gain = ({ part, n, clicks }) => {
      const kind = kinds.get(part[0].kind);
      const rate = kind.clicks >= 20 ? kind.clicks / kind.n : usual;
      const [low, high] = lift.map((x) => n * rate * x);
      return low > clicks
        ? `, about ${span(low, high)} at places 1 to 3`
        : high > clicks
          ? `, up to ${num(high)} at places 1 to 3`
          : ', already as good as your pages at the top';
    };
    r.info(
      'what a place at the top is worth here',
      `your pages get ${between(range(top.clicks, top.n))} of the impressions at places 1 to 3 and ${share(usual)} at places 4 to 10, without your own name`,
    );
  } else
    r.open(
      'what a better place would bring',
      !both
        ? 'the place in this list is an average over all searches of a page. The list by query and page together can tell it'
        : !ownName
          ? 'your own name cannot be guessed from the address, and searches for it make the top look better than it is. Run again with --brand'
          : `only ${num(top.n)} impressions and ${num(top.clicks)} clicks at places 1 to 3: too few for a rate of your own. Do not take one of another site`,
    );
  r.info(
    'near the top',
    'leads, no promise, and only from the searches that Google names. Take first what serves the goal of the site, and open the results page of each',
    list.slice(0, 12).map((x) => {
      const main = both
        ? `. Searches: ${x.part
            .slice(0, 3)
            .map((y) => `${safeText(y.query)} (${y.position.toFixed(0)})`)
            .join(', ')}`
        : '';
      return `${x.part[0].name}: ${num(x.n)} impressions at places 4 to 20, ${num(x.clicks)} clicks${gain(x)}${main}`;
    }),
  );
}

function twoPages(rows, r) {
  const pairs = [...groupBy(rows, (x) => x.query)]
    .map(([query, list]) => ({ query, list: list.sort((a, b) => b.impressions - a.impressions), n: total(list, 'impressions') }))
    .filter(({ list, n }) => n >= 100 && list.filter((x) => x.impressions >= n * 0.2).length > 1)
    .sort((a, b) => b.n - a.n);
  if (!pairs.length) return r.pass('no query with two pages');
  r.look(
    'two pages for one query',
    'no fault by itself. Act if both do the same job, both stand low, or the wrong one wins',
    pairs.map(
      ({ query, list }) =>
        `${safeText(query)}: ${list
          .slice(0, 3)
          .map((x) => `${x.name} (place ${x.position.toFixed(1)}, ${num(x.impressions)} impressions, ${num(x.clicks)} clicks)`)
          .join('; ')}`,
    ),
  );
}

// ---------- two periods ----------

const wrongCount = (period) => period && period[0] <= BAD[1] && period[1] >= BAD[0];

/** `cut` says for each period whether its list ends too early: then a missing row is not gone, it only stands below the end. */
function compare(now, then, { periods, cut }, r, facts) {
  if (periods.every(Boolean)) {
    const [long, before] = periods.map(([from, to]) => days(from, to) + 1);
    if (Math.abs(long - before) > 1)
      return r.open(
        'against the period before',
        `the files hold ${long} and ${before} days. Take two periods of the same length, best whole weeks`,
      );
  }
  const [a, b] = [total(then, 'clicks'), total(now, 'clicks')];
  if (cut.some(Boolean)) {
    facts['clicks against the period before'] =
      `${num(b)} against ${num(a)} in these lists, but not both of them are complete: no verdict on the sum`;
    // The last row is a limit for one search. A page has many, and all of them can stand below the end.
    if (now[0]?.query && now[0].page !== undefined)
      return r.open(
        'against the period before',
        'a list by search and page is cut, so nobody can tell what a page lost. Take the lists by page alone, or all rows (startRow of the API)',
      );
  }
  const z = zOf(a, b);
  const sure = Math.abs(z) < 2 ? 'this can be chance' : Math.abs(z) < 3 ? 'perhaps real, perhaps chance' : 'more than chance';
  facts['clicks against the period before'] ??= `${num(b)} against ${num(a)} (${percent(b, a)}): ${sure}`;
  const [fresh, old] = [now, then].map((rows, i) => ({
    rows: groupBy(rows, (x) => x.id),
    end: cut[i] ? rows.reduce((least, x) => Math.min(least, x.clicks), Infinity) : 0,
  }));
  const clicksOf = (list, key) => (list.rows.has(key) ? total(list.rows.get(key), 'clicks') : list.end);
  const moved = [...new Set([...old.rows.keys(), ...fresh.rows.keys()])].map((key) => {
    const [x, y] = [clicksOf(old, key), clicksOf(fresh, key)];
    const text = [old, fresh].map((list, i) => `${list.end && !list.rows.has(key) ? 'at most ' : ''}${num([x, y][i])}`).join(' -> ');
    return { name: (fresh.rows.get(key) ?? old.rows.get(key))[0].name, x, y, z: zOf(x, y), text };
  });
  const lines = (list) => list.map((m) => `${m.name}: ${m.text} clicks (${percent(m.y, m.x)})`);
  const fell = moved.filter((m) => m.z <= -3).sort((m, k) => m.y - m.x - (k.y - k.x));
  const rose = moved.filter((m) => m.z >= 3).sort((m, k) => k.y - k.x - (m.y - m.x));
  if (fell.length) r.look('fell more than chance', 'start with the first', lines(fell));
  if (rose.length) r.info('rose more than chance', 'a new address here and a lost one above can be the same page', lines(rose));
  if (!fell.length && !rose.length) r.pass('nothing changed more than chance');
  const doubt = moved.filter((m) => Math.abs(m.z) < 2 && m.x + m.y >= 5 && Math.abs(m.y - m.x) > 0.2 * m.x);
  if (doubt.length)
    r.info(
      'too few clicks to tell',
      `${num(doubt.length)} more moved by over 20%, and that is within chance. Do not rewrite them for it`,
      lines(doubt).slice(0, 5),
    );

  if (periods.some(wrongCount))
    return r.look(
      'impressions and places cannot be compared',
      `Google counted them wrongly from ${BAD[0]} to ${BAD[1]}, and one of the periods lies there. Clicks are right`,
    );
  if (periods.some((p) => !p))
    r.open(
      'the time of the two files',
      `the files do not say it. The comparison is right only if both cover the same number of days. If one holds days before ${BAD[1]}, use only the clicks: impressions and places were wrong until then`,
    );
  if (!now[0]?.query || !then[0]?.query) return r.open('why clicks changed', 'needs the list by query, best with page');
  if (cut.some(Boolean))
    return r.open('why clicks changed', 'not worked out from a cut list: a search that is missing can stand just below its end');
  // Where the difference comes from, search by search.
  const curve = curveOf([...now, ...then]);
  const rate = (p) => {
    const bin = curve[binOf(p)];
    return bin?.n >= 300 && bin.clicks ? bin.clicks / bin.n : null;
  };
  const before = new Map(then.map((x) => [`${x.query}\n${x.id}`, x]));
  const why = { gone: 0, fresh: 0, views: 0, place: 0, same: 0 };
  for (const y of now) {
    const key = `${y.query}\n${y.id}`;
    const x = before.get(key);
    before.delete(key);
    if (!x) {
      why.fresh += y.clicks;
      continue;
    }
    const own = x.clicks / (x.impressions || 1);
    const [r0, r1] = [rate(x.position), rate(y.position)];
    const views = (y.impressions - x.impressions) * own;
    const place = r0 && r1 ? y.impressions * own * (r1 / r0 - 1) : 0;
    why.views += views;
    why.place += place;
    why.same += y.clicks - x.clicks - views - place;
  }
  why.gone = -total([...before.values()], 'clicks');
  const signed = (n) => `${n > 0 ? '+' : ''}${num(n)}`;
  facts['where the difference comes from'] = [
    `${signed(why.gone)} searches where you no longer show`,
    `${signed(why.fresh)} searches that are new`,
    `${signed(why.views)} more or fewer impressions for the same search (fewer people search, or you are no longer seen)`,
    `${signed(why.place)} another place`,
    `${signed(why.same)} another click rate at the same place (title, or what stands above you)`,
  ];
}

// ---------- all of it ----------

export function readLists(files, { brand, before = [] } = {}) {
  const r = report();
  const facts = {};
  for (const file of files) {
    for (const note of [...file.notes, file.doubt].filter(Boolean)) r.look('the file', note);
    const both = file.has.includes('query') && file.has.includes('page');
    const label = (x) => {
      const host = file.hosts > 1 ? x.host : '';
      return {
        ...x,
        id: x.page === undefined ? x.query : x.host + x.page,
        name: x.page === undefined ? safeText(x.query) : host + safeText(x.page),
        kind: x.page === undefined ? '' : host + groupOf(x.page),
      };
    };
    const rows = onePage(file.rows).map(label);
    const name = file.has.join(' and ');
    const clicks = total(rows, 'clicks');
    facts[`${name} (${num(file.rows.length)} rows)`] =
      `${num(clicks)} clicks${file.has.includes('page') && !both ? '' : `, ${num(total(rows, 'impressions'))} impressions`}`;
    if (!file.has.some((h) => h === 'query' || h === 'page')) continue;

    const test = brandTest(rows, brand);
    const own = new Set(rows.filter((x) => x.query && test.is(x.query)));
    const other = rows.filter((x) => !own.has(x) && x.position);
    if (file.has.includes('query')) {
      const whole = file.whole?.clicks;
      if (test.text)
        facts['clicks by kind of search'] =
          `${num(total([...own], 'clicks'))} with your own name (${test.text}), ${num(clicks - total([...own], 'clicks'))} without${whole > clicks && !file.cut ? `, ${num(whole - clicks)} of ${num(whole)} without words: Google hides rare searches` : ''}`;
      // A small home page is found by the name of its owner, also in spellings that nobody can guess.
      const home = brand ? [] : other.filter((x) => x.page === '/' && x.clicks >= 2 && x.position < 10).sort((a, b) => b.clicks - a.clicks);
      if (home.length)
        r.look(
          'is this your own name too?',
          'these searches lead to the home page and count as "without your name" now. If they mean you, run again with --brand',
          home.slice(0, 8).map((x) => `${safeText(x.query)}: ${num(x.clicks)} clicks`),
        );
      const more = [...own].filter((x) => test.guess && words(x.query).join('') !== test.guess);
      if (more.length > 2 && total([...own], 'impressions') > 0.5 * total(rows, 'impressions'))
        r.look(
          'is all of this your own name?',
          `more than half of all impressions count as searches for you, because they hold "${test.guess}", and are left out below. If it is also a common word, run again with --brand`,
          more
            .sort((a, b) => b.impressions - a.impressions)
            .slice(0, 8)
            .map((x) => `${safeText(x.query)}: ${num(x.impressions)} impressions`),
        );
      if (!(whole > clicks && !file.cut))
        r.open(
          'hidden queries',
          'Google leaves out rare searches, so the rows add up to less than the total. Report the total from the chart, and name the rest "not known"',
        );
    }

    const then = joinFiles(before).find((f) => listOf(f) === listOf(file));
    if (before.length && !then) r.open('against the period before', `the older file has no list by ${name}`);
    if (file.compared) {
      const older = file.rows.map((x) => ({
        ...x,
        clicks: x.before_clicks ?? 0,
        impressions: x.before_impressions ?? 0,
        position: x.before_position ?? 0,
      }));
      compare(rows, onePage(older).map(label), { periods: [null, null], cut: [file.cut, file.cut] }, r, facts);
    } else if (then)
      compare(rows, onePage(then.rows).map(label), { periods: [file.period, then.period], cut: [file.cut, then.cut] }, r, facts);

    if (file.cut) {
      r.look(
        file.cut === 'perhaps' ? 'the list may be cut' : 'the list is cut',
        `it ends after ${num(file.read)} rows${file.cut === 'perhaps' ? ', where many tools stop. If there are more, they' : ', and rows come sorted by clicks. What is missing'} are searches with impressions and no click, so every click rate in it looks too good. Read on until no rows come (the API: startRow), or ask for one folder or country at a time with its totals`,
      );
      r.open('click rates and chances', 'not worked out from a cut list');
    } else {
      const weak = file.has.includes('page') ? weakKinds(other, r) : new Set();
      if (file.has.includes('page')) belowOwnUsual(other, r);
      chances(other, weak, both, Boolean(test.text), r);
    }
    if (both) twoPages(other, r);
  }
  const only = files.filter((x) => x.has.length === 1).map((x) => x.has[0]);
  if (only.length && !files.some((f) => f.has.includes('query') && f.has.includes('page')))
    r.open(
      'which page showed for which query',
      'separate lists cannot tell. In Search Console click the query, then open the Pages tab, or ask the API for query and page together',
    );
  return { facts, findings: r.items };
}

/** Reads the named files and keeps those with rows. */
export function openLists(names, dims) {
  const read = names.map((name) => ({ name, ...readRows(readText(name), dims) }));
  const files = joinFiles(read.filter((f) => f.rows.length && f.has.length));
  if (!files.length)
    throw new Error(
      `no file has a column for clicks and one for dates, pages or queries. The first line says: ${read.map((f) => f.head?.join(', ')).join(' | ')}`,
    );
  for (const f of files) f.hosts = f.has.includes('page') ? new Set(f.rows.map((x) => pageKey(x.page).host)).size : 0;
  return files;
}

export function printFacts(facts) {
  for (const [name, value] of Object.entries(facts))
    say(Array.isArray(value) ? `${name}:\n${value.map((v) => `  ${v}`).join('\n')}` : `${name}: ${value}`);
}

await runMain(
  import.meta.url,
  USAGE,
  { dims: { type: 'string' }, brand: { type: 'string' }, before: { type: 'string', multiple: true }, json: { type: 'boolean' } },
  (values, names) => {
    if (!names.length) throw usageError('which file?');
    const files = openLists(names, values.dims);
    if (files.some((f) => f.has.includes('date'))) throw usageError('a list by date belongs to traffic-check.mjs');
    const { facts, findings } = readLists(files, { ...values, before: values.before ? openLists(values.before, values.dims) : [] });
    if (values.json) console.log(JSON.stringify({ facts, findings }, null, 2));
    else {
      printFacts(facts);
      printReport(findings, { evidence: 12 });
    }
  },
  { most: Infinity },
);

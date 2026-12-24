#!/usr/bin/env node
// Counts how often AI answers name and cite you, with the range in which the truth lies, and compares two periods.
import { printReport, readText, report, runMain, say, usageError } from './lib.mjs';
import { csv, groupBy, isoDates, namesOf, nameTest, range } from './lib-tables.mjs';

const USAGE = `Usage: node answers-check.mjs <answers> --name "Your Name" --site <your domain> [options]
  <answers>        CSV, a JSON list, or one JSON object a line. One row for each answer:
                   question, engine, date, answer (the whole text), links (the addresses that it cites)
                   Without the texts: question, engine, date, named (yes or no), cited (yes or no)
  --name           several spellings: "Fixwell, Fix Well"
  --site           several domains: "new.com, old.com". Answers cite an old domain for months after a move
  --rivals "A, B"  who else is named, and where you are missing. Give every name that holds yours:
                   "Urban Company" counts as "Urban" until it stands here. The longer name wins
  --before <file>  the same questions some weeks earlier
  --json           print JSON

Ask each question several times, on several days, signed out or in a new chat. One answer proves nothing.
Exit code: 0 read, 2 could not tell.`;

const NAMES = {
  question: /^(question|prompt|query|frage|pregunta)$/i,
  engine: /^(engine|service|assistant|model|platform|ai|dienst)$/i,
  date: /^(date|day|time|timestamp|created_?at|datum)$/i,
  answer: /^(answer|response|text|output|antwort|respuesta)$/i,
  links: /^(links?|sources?|citations?|urls?|quellen)$/i,
  named: /^(named|mentioned|mention|brand_?mentioned)$/i,
  cited: /^(cited|citation_?found|linked)$/i,
};
const YES = /^(yes|y|true|1|x|ja|si|sí|oui)$/i;
const NO = /^(no|n|false|0|nein|non|)$/i;
const ADDRESS = /https?:\/\/[^\s)\]>"'|,;]+/gi;
/** An address without https://, as people write it into a list. */
const SHORT = /^(?:[\p{L}\d-]+\.)+\p{L}{2,}(?:\/\S*)?$/iu;
const LINK_KEY = /^(url|link|href|uri|site|domain|address)$/i;
const hostOf = (url) => (URL.parse(url)?.hostname ?? '').toLowerCase().replace(/^www\./, '');

function objects(text) {
  if (/^\s*\[/.test(text)) return JSON.parse(text);
  if (/^\s*\{/.test(text)) {
    try {
      return text
        .trim()
        .split(/\r?\n/)
        .filter(Boolean)
        .map((line) => JSON.parse(line));
    } catch {
      const all = JSON.parse(text);
      return all.answers ?? all.results ?? all.rows ?? [];
    }
  }
  const [head, ...rows] = csv(text);
  return rows.filter((r) => r.some(Boolean)).map((r) => Object.fromEntries(head.map((name, i) => [name.trim(), r[i] ?? ''])));
}

/** The addresses that an answer cites: from its list of links, and from its text. */
function linksOf(links, answer) {
  // In an object only the field for the address may hold a short one: "Node.js" can be a title.
  const inside = (x, short) =>
    typeof x === 'string'
      ? x.split(/[,;|\n]+/).flatMap((part) => {
          const words = part.split(/\s+/).map((w) => w.replace(/^[([<"'“]+|[)\]>"'”:.]+$/g, ''));
          const isShort = (w) => SHORT.test(w);
          // "Fixwell.com review - https://rival.example" is a title and one address. Only there a short one does not count.
          const title = words.some((w) => /^https?:/i.test(w)) && words.some((w) => w && !isShort(w) && !/^https?:|^\W*\d*\W*$/i.test(w));
          return words.flatMap((w) => w.match(ADDRESS) ?? (short && !title && isShort(w) ? [`https://${w}`] : []));
        })
      : x && typeof x === 'object'
        ? Object.entries(x).flatMap(([key, value]) => inside(value, Array.isArray(x) || LINK_KEY.test(key)))
        : [];
  return [...inside(links, true), ...((answer ?? '').match(ADDRESS) ?? [])].map((x) => x.replace(/[.!?*]+$/, ''));
}

/** Finds these names, and not a longer name of the others that holds one: "Urban Company" is not "Urban". */
function finder(names, others) {
  const own = nameTest(names);
  const longer = nameTest(
    namesOf(others)
      .filter((x) => own?.test(x) && /[\p{L}\p{N}]/u.test(own.without(x)))
      .join(','),
  );
  return { test: (text) => Boolean(own?.test(longer ? longer.without(text) : text)) };
}

export function readAnswers(text, { name, site, rivals = '' }) {
  const list = objects(text);
  if (!list.length) throw new Error('no answers in the file');
  const names = [...new Set(list.flatMap((x) => Object.keys(x)))];
  const column = Object.fromEntries(Object.entries(NAMES).map(([key, re]) => [key, names.find((k) => re.test(k))]));
  if (!column.question) throw usageError('no column "question"');
  if (!column.answer && !column.named) throw usageError('no column "answer" and none "named"');
  const { test: namesMe } = finder(name, rivals);
  const own = site ? namesOf(site).map((x) => hostOf(/^https?:/.test(x) ? x : `https://${x}`)) : null;
  const cell = (row, key) => (column[key] === undefined ? '' : row[column[key]]);
  const yes = (row, key, i) => {
    const value = String(cell(row, key) ?? '').trim();
    if (YES.test(value) || Number(value) > 0) return true;
    if (NO.test(value)) return false;
    throw new Error(`answer ${i + 1}: "${value}" in the column "${column[key]}" is neither yes nor no`);
  };
  const isOwn = (urls) => urls.some((u) => own.some((x) => hostOf(u) === x || hostOf(u).endsWith(`.${x}`)));
  const written = list.map((row) => String(cell(row, 'cited') ?? '').trim());
  const told = written.some(Boolean);
  // Somebody who writes an x for yes leaves the other cells empty. Beside a written no an empty cell says nothing: then the links decide.
  const partly = told && written.some((x) => x && NO.test(x)) && written.includes('');
  const byLinks = Boolean(own && column.links);
  const rows = list.map((row, i) => {
    const answer = column.answer ? String(cell(row, 'answer') ?? '') : null;
    // The column can hold the addresses themselves.
    const inCell = YES.test(written[i]) || NO.test(written[i]) || Number(written[i]) > 0 ? [] : linksOf(written[i]);
    const urls = [...linksOf(cell(row, 'links'), answer), ...inCell];
    // The name inside an address is no mention that a reader sees.
    const seen = answer?.replace(ADDRESS, ' ');
    return {
      question: String(cell(row, 'question')).trim(),
      engine: String(cell(row, 'engine') || 'all').trim(),
      date: String(cell(row, 'date') ?? '').trim(),
      seen,
      empty: seen !== undefined && !seen?.trim(),
      named: answer === null ? yes(row, 'named', i) : namesMe(seen),
      cited:
        inCell.length || (partly && !written[i] && byLinks)
          ? own && isOwn(urls)
          : told || (column.cited && answer === null)
            ? yes(row, 'cited', i)
            : own && isOwn(urls),
      sites: [...new Set(urls.map(hostOf).filter(Boolean))],
      // Naming you when the question already does proves nothing.
      given: namesMe(String(cell(row, 'question'))),
    };
  });
  // Without a column for links, and with no address in any text, nobody wrote down what was cited.
  if (!column.links && !told && !(column.cited && !column.answer) && !rows.some((x) => x.sites.length))
    for (const x of rows) x.cited = null;
  const gaps = partly && !byLinks ? written.filter((x) => !x).length : 0;
  if (gaps) for (const x of rows) x.cited = null;
  const dated = rows.filter((x) => x.date);
  if (dated.length) {
    const iso = isoDates(dated.map((x) => x.date.replace(/^(\d{4}-\d\d-\d\d)[T ].*/, '$1')));
    dated.forEach((x, i) => (x.date = iso[i]));
  }
  return {
    rows,
    hasLinks: Boolean(column.links || column.answer),
    hasDate: dated.length > 0,
    hasText: Boolean(column.answer),
    name,
    own,
    gaps,
  };
}

const percent = (x) => `${Math.round(100 * x)}%`;
const many = (n, what) => `${n} ${what}${n === 1 ? '' : 's'}`;
const hits = (rows, key) => rows.filter((x) => x[key]).length;
const rate = (rows, key) => {
  const [low, high] = range(hits(rows, key), rows.length);
  return `${hits(rows, key)} of ${rows.length}, probably ${percent(low)} to ${percent(high)}`;
};

const plain = (text) =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim();
/** "Best plumber?" and "best plumber" are one question. */
const sameQuestion = (x) => `${plain(x.engine)}\n${plain(x.question)}`;
/** Compares question by question, so that another mix of questions does not look like a change. Steps of chance, as in a z test. */
export function change(before, after, key) {
  let [gain, spread, questions, weight] = [0, 0, 0, 0];
  const old = groupBy(before, sameQuestion);
  for (const [name, now] of groupBy(after, sameQuestion)) {
    const then = old.get(name);
    if (!then) continue;
    const [a, b] = [then.length, now.length];
    const w = (a * b) / (a + b);
    const p = (hits(then, key) + hits(now, key)) / (a + b);
    questions += 1;
    weight += w;
    gain += w * (hits(now, key) / b - hits(then, key) / a);
    // Hypergeometric variance of Mantel and Haenszel. With one answer each it still holds.
    spread += ((a * b) / (a + b - 1)) * p * (1 - p) || 0;
  }
  return { questions, difference: weight ? gain / weight : 0, z: spread ? gain / Math.sqrt(spread) : 0 };
}

export function checkAnswers(now, before, { rivals = '' } = {}) {
  const r = report();
  const open = now.rows.filter((x) => !x.given && !x.empty);
  const empty = now.rows.filter((x) => x.empty);
  if (empty.length) r.open('empty answers', `${empty.length} rows have no text and are left out`);
  const given = now.rows.filter((x) => x.given);
  if (given.length)
    r.info(
      'questions that hold your name',
      `left out of the rates: the answer must name you there. Read them for what they say about you`,
      [...new Set(given.map((x) => x.question))],
    );
  const engines = groupBy(open, (x) => x.engine);
  const table = [...engines].map(([engine, rows]) => ({
    engine,
    questions: new Set(rows.map((x) => x.question)).size,
    days: now.hasDate ? new Set(rows.map((x) => x.date).filter(Boolean)).size : null,
    answers: rows.length,
    named: hits(rows, 'named'),
    namedRange: range(hits(rows, 'named'), rows.length),
    cited: rows[0].cited === null ? null : hits(rows, 'cited'),
    citedRange: rows[0].cited === null ? null : range(hits(rows, 'cited'), rows.length),
  }));

  for (const x of table) {
    if (x.answers < 20)
      r.look(
        'too few answers',
        `${x.engine}: ${x.answers}. From about 20 on a rate says something, and 100 are needed to see a change of 20 points`,
      );
    if (x.days === 1) r.look('all on one day', `${x.engine}: answers change from day to day. Spread them over a week or more`);
  }
  if (now.gaps)
    r.open(
      'cited',
      `the column says yes or no for some answers and nothing for ${now.gaps}. Fill it for all, or give a column with the links`,
    );
  if (!now.hasDate) r.look('no dates', 'nobody can say later which time this was');

  const questions = groupBy(open, (x) => x.question);
  const never = [...questions].filter(([, rows]) => rows.length >= 5 && !hits(rows, 'named'));
  if (never.length)
    r.info(
      'questions that never name you',
      `${never.length} of ${questions.size}, each with 5 answers or more`,
      never.map(([q, rows]) => `${q} (0 of ${rows.length})`),
    );
  if (now.hasLinks && now.own) {
    const unseen = open.filter((x) => x.cited && !x.named);
    if (unseen.length)
      r.look(
        'cited, but not named',
        `${unseen.length} answers use your page and do not say whose it is. Put your name beside the fact on the page`,
        [...new Set(unseen.map((x) => x.question))],
      );
  }

  if (rivals && now.hasText) {
    // People also put themselves into this list.
    const me = nameTest(now.name);
    const others = namesOf(rivals).filter((x) => !me || /[\p{L}\p{N}]/u.test(me.without(x)));
    const list = [
      ['you', (x) => x.named],
      ...others.map((n) => {
        const it = finder(n, [now.name, ...others].join(','));
        return [n, (x) => it.test(x.seen)];
      }),
    ];
    const counted = list.map(([who, test]) => ({ who, n: open.filter(test).length, test })).sort((a, b) => b.n - a.n);
    r.info(
      'who is named',
      `in ${open.length} answers`,
      counted.map(({ who, n }) => `${who}: ${n} (${percent(n / open.length)})`),
    );
    const gaps = [...questions].flatMap(([q, rows]) => {
      const best = counted
        .filter((c) => c.who !== 'you')
        .map((c) => [c.who, rows.filter(c.test).length])
        .sort((a, b) => b[1] - a[1])[0];
      return best && best[1] >= rows.length / 2 && best[1] > 2 * hits(rows, 'named')
        ? [`${q}: ${best[0]} ${best[1]}, you ${hits(rows, 'named')} of ${rows.length}`]
        : [];
    });
    if (gaps.length) r.look('they are named, you are not', 'read which pages these answers cite, and whether you belong there', gaps);
  } else if (rivals) r.open('who is named', 'needs the texts of the answers');

  // Ten answers to one question count less than one answer each to three questions.
  const cited = new Map();
  for (const x of open)
    for (const site of x.sites) {
      const s = cited.get(site) ?? { answers: 0, questions: new Set() };
      s.answers += 1;
      cited.set(site, { ...s, questions: s.questions.add(plain(x.question)) });
    }
  const known = [...cited]
    .filter(([site]) => !now.own?.includes(site))
    .sort(([, a], [, b]) => b.questions.size - a.questions.size || b.answers - a.answers);
  if (known.length)
    r.info(
      'sites that the answers cite',
      'the first ones are where being named may help. Open each: a page you can honestly stand on, or a rival?',
      known.slice(0, 15).map(([site, s]) => `${site}: for ${many(s.questions.size, 'question')}, in ${many(s.answers, 'answer')}`),
    );

  if (before) {
    const old = before.rows.filter((x) => !x.given && !x.empty);
    for (const [engine, rows] of engines) {
      const then = old.filter((x) => plain(x.engine) === plain(engine));
      if (!then.length) {
        r.open('change', `${engine}: the older file has no answers of it`);
        continue;
      }
      for (const key of ['named', 'cited']) {
        if (rows[0][key] === null || then[0][key] === null) {
          if (rows[0][key] !== then[0][key]) r.open('change', `${engine}: one of the two files does not say what was cited`);
          continue;
        }
        const { questions: same, difference, z } = change(then, rows, key);
        const what = `${engine}: ${key} ${hits(then, key)} of ${then.length}, now ${hits(rows, key)} of ${rows.length}`;
        if (!same) r.open('change', `${engine}: no question stands in both files`);
        else if (Math.abs(z) < 2) r.info('no change that can be proven', `${what}. That much moves by chance`);
        else
          r.look(
            difference > 0 ? 'more often' : 'less often',
            `${what}. In the ${many(same, 'question')} that both files hold: ${difference > 0 ? '+' : ''}${Math.round(100 * difference)} points, more than chance`,
          );
      }
    }
  }
  return { table, findings: r.items };
}

await runMain(
  import.meta.url,
  USAGE,
  { name: { type: 'string' }, site: { type: 'string' }, rivals: { type: 'string' }, before: { type: 'string' }, json: { type: 'boolean' } },
  async (values, [file]) => {
    if (!file || !values.name) throw usageError('give a file and --name');
    const read = (name) => readAnswers(readText(name), values);
    const now = read(file);
    const result = checkAnswers(now, values.before && read(values.before), values);
    if (values.json) return console.log(JSON.stringify(result, null, 2));
    for (const x of result.table) {
      say(`${x.engine}: ${many(x.questions, 'question')}, ${many(x.answers, 'answer')}${x.days ? `, ${many(x.days, 'day')}` : ''}`);
      const rows = now.rows.filter((a) => a.engine === x.engine && !a.given && !a.empty);
      say(`  named  ${rate(rows, 'named')}`);
      if (x.cited !== null) say(`  cited  ${rate(rows, 'cited')}`);
    }
    say('\nTrue for these questions only, not for all that people ask.');
    printReport(result.findings, { evidence: 15 });
  },
);

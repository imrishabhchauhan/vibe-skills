#!/usr/bin/env node
// Reads a table of past posts without fooling the reader: middle values, lucky posts, small groups, mixed causes.
import { readFileSync, realpathSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';

const USAGE = `Usage: node numbers.mjs FILE.csv --value COLUMN [--value COLUMN] [--by COLUMN] [--by COLUMN] [--json]
Without --value it lists the columns. FILE is a CSV with a line of names on top; save an Excel export as CSV first.
  --value   a column of numbers, best the one nearest to money: calls, mails, comments, profile visits
  --by      a column of kinds: topic, format, day, place
Exit 0 read, 2 could not read.`;

const LUCKY = 3; // times the middle value
const FEW = 5; // fewer posts than this are a hint, not a result

export function parseCsv(text) {
  const clean = text.replace(/^\uFEFF/, '');
  const top = clean.split('\n', 1)[0];
  const mark = [',', ';', '\t'].sort((a, b) => top.split(b).length - top.split(a).length)[0];
  const rows = [];
  let [row, cell, quoted] = [[], '', false];
  for (let i = 0; i < clean.length; i += 1) {
    const c = clean[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (clean[i + 1] === '"') cell += clean[(i += 1)];
      else quoted = false;
    } else if (c === '"' && !cell) quoted = true;
    else if (c === mark || c === '\n') {
      row.push(cell.trim());
      cell = '';
      if (c === '\n') {
        rows.push(row);
        row = [];
      }
    } else cell += c;
  }
  rows.push([...row, cell.trim()]);
  const [names, ...data] = rows.filter((r) => r.some(Boolean));
  return data.map((r) => Object.fromEntries((names ?? []).map((n, i) => [n, r[i] ?? ''])));
}

/** "1,200" and "1.200" are 1200, "3.5%" is 3.5, "2.1K" is 2100. Empty is no number, not zero. */
export function toNumber(text) {
  const [, digits, unit] = /^(-?[\d.,\s]*\d)\s*([KM%])?$/i.exec(String(text).trim()) ?? [];
  if (!digits) return null;
  const n = Number(
    digits
      .replace(/\s/g, '')
      .replace(/[.,](?=\d{3}(?:\D|$))/g, '')
      .replace(',', '.'),
  );
  return Number.isFinite(n) ? n * ({ k: 1e3, m: 1e6 }[unit?.toLowerCase()] ?? 1) : null;
}

export function median(list) {
  const s = [...list].sort((a, b) => a - b);
  const half = s.length >> 1;
  return s.length % 2 ? s[half] : (s[half - 1] + s[half]) / 2;
}

/** "both": the two columns say the same. Otherwise the name of the column whose kinds each come with one kind of the other. */
export function tied(rows, a, b) {
  const kinds = (...names) => new Set(rows.map((r) => JSON.stringify(names.map((n) => r[n])))).size;
  const [x, y, pairs] = [kinds(a), kinds(b), kinds(a, b)];
  if (x < 2 || y < 2 || pairs !== Math.max(x, y)) return null;
  return x === y ? 'both' : x > y ? a : b;
}

export function report(rows, values, groups) {
  const out = { posts: rows.length, values: {}, tied: [] };
  for (const v of values) {
    const all = rows.map((r) => ({ row: r, n: toNumber(r[v]) })).filter((x) => x.n !== null);
    if (!all.length) throw new Error(`"${v}" holds no numbers.`);
    const mid = median(all.map((x) => x.n));
    const lucky = all.filter((x) => mid > 0 && x.n >= LUCKY * mid);
    const by = {};
    for (const g of groups) {
      const kinds = Map.groupBy(all, (x) => x.row[g] || '(empty)');
      by[g] = [...kinds]
        .map(([kind, list]) => ({
          kind,
          posts: list.length,
          median: median(list.map((x) => x.n)),
          low: Math.min(...list.map((x) => x.n)),
          high: Math.max(...list.map((x) => x.n)),
          few: list.length < FEW,
        }))
        .sort((a, b) => b.median - a.median);
    }
    out.values[v] = {
      read: all.length,
      median: mid,
      average: all.reduce((s, x) => s + x.n, 0) / all.length,
      lucky: lucky.map((x) => ({ n: x.n, times: x.n / mid, post: Object.values(x.row).filter(Boolean).join(' | ').slice(0, 140) })),
      by,
    };
  }
  groups.forEach((a, i) => groups.slice(i + 1).forEach((b) => tied(rows, a, b) && out.tied.push([a, b, tied(rows, a, b)])));
  return out;
}

const show = (n) => (Math.abs(n) >= 100 ? Math.round(n) : Math.round(n * 10) / 10).toLocaleString('en-US');

function main() {
  const many = { type: 'string', multiple: true };
  const { values: opt, positionals } = parseArgs({
    allowPositionals: true,
    options: { value: many, by: many, json: { type: 'boolean' }, help: { type: 'boolean' } },
  });
  if (opt.help || positionals.length !== 1) {
    console.log(USAGE);
    return opt.help ? 0 : 2;
  }
  const rows = parseCsv(readFileSync(positionals[0], 'utf8'));
  if (!rows.length) throw new Error('No rows below the line of names.');
  const names = Object.keys(rows[0]);
  if (!opt.value) {
    console.log(`${rows.length} rows. Columns: ${names.join(', ')}\nChoose one with --value, see --help.`);
    return 2;
  }
  for (const n of [...opt.value, ...(opt.by ?? [])])
    if (!names.includes(n)) throw new Error(`No column "${n}". There are: ${names.join(', ')}`);
  const r = report(rows, opt.value, opt.by ?? []);
  if (opt.json) {
    console.log(JSON.stringify(r, null, 2));
    return 0;
  }
  console.log(`${r.posts} posts`);
  for (const [v, x] of Object.entries(r.values)) {
    console.log(
      `\n${v}: middle value ${show(x.median)}${x.lucky.length ? ` (average ${show(x.average)}, pulled up by lucky posts: do not use it)` : ''}`,
    );
    if (x.read < r.posts) console.log(`  ${r.posts - x.read} without a number here, left out`);
    for (const l of x.lucky) console.log(`  ${show(l.times)} times the middle, find out why before you copy it: ${l.post}`);
    for (const [g, kinds] of Object.entries(x.by)) {
      console.log(`  by ${g}:`);
      for (const k of kinds)
        console.log(
          `    ${show(k.median).padStart(8)}  ${k.kind}  ${k.posts} ${k.posts === 1 ? 'post' : 'posts'}, ${show(k.low)} to ${show(k.high)}${k.few ? '  too few, only a hint' : ''}`,
        );
    }
  }
  for (const [a, b, how] of r.tied) {
    if (how === 'both') console.log(`\n${a} and ${b} always change together: nobody can say which one worked. Change one of them next.`);
    else
      console.log(
        `\nEach ${how} came with one ${how === a ? b : a} only: a difference between two of them can come from the other. Mix them next.`,
      );
  }
  console.log('\nThis shows what went together, not why. Ask for the number nearest to money if it is missing.');
  return 0;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = main();
  } catch (error) {
    console.error(`Could not read: ${error.message}`);
    process.exitCode = 2;
  }
}

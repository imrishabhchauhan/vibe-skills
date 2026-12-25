#!/usr/bin/env node
// Looks through a file of posts for what a tired eye misses: numbers from nowhere, copies, missing sources, too much work.
import { readFileSync, realpathSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';

const USAGE = `Usage: node posts.mjs FILE [--stories STORIES.md] [--hours 5] [--json]

FILE holds the posts. Each one starts with a line of ---, then these lines, an empty line and the text:

  ---
  idea: price-list            the same name for each version of one idea
  place: linkedin             linkedin, x, instagram, medium, newsletter ...
  source: 2026-11-19 price list   the heading in STORIES.md (several with ;) or a link
  minutes: 25                 time of the user for this version
  day: Mon                    optional

  The text of the post.

  --stories FILE   checks each number in a post against its source. Headings with ## start a story
  --hours N        the hours of the user for everything. A third is kept for replies
Exit 0 nothing found, 1 findings, 2 the file could not be read as posts.`;

const WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
const X_LIMIT = 280;
const COPY = 0.5; // half of the shorter text stands word for word in the other
const REPLIES = 1 / 3;

const words = (text) => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

/** Numbers as plain values: "1,200" and "1.200" and "1200" are one, "three" is 3. Lists and hashtags do not count. */
export function numbersIn(text) {
  const plain = text
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/#\w+/g, ' ')
    .replace(/^\s*(?:\d+[.)/]|slide \d+:?)\s*/gim, ' ');
  const digits = [...plain.matchAll(/\d+(?:[.,]\d+)*/g)].map(([n]) =>
    String(Number(n.replace(/[.,](?=\d{3}(?!\d))/g, '').replace(',', '.'))),
  );
  const spelled = words(plain).flatMap((w) => (w !== 'one' && WORDS[w] ? [String(WORDS[w])] : []));
  return new Set([...digits, ...spelled]);
}

export function parsePosts(text) {
  return text
    .replaceAll('\r\n', '\n')
    .split(/^---[ \t]*$/m)
    .map((part) => part.trim())
    .filter(Boolean)
    .flatMap((part) => {
      const [, head, body] = /^((?:[a-z]+:.*\n)+)\n([\s\S]+)$/.exec(part) ?? [];
      if (!head) return [];
      const fields = Object.fromEntries(
        head
          .trim()
          .split('\n')
          .map((line) => [line.slice(0, line.indexOf(':')), line.slice(line.indexOf(':') + 1).trim()]),
      );
      return [{ ...fields, text: body.trim() }];
    });
}

export function parseStories(text) {
  const [, ...parts] = `\n${text.replaceAll('\r\n', '\n')}`.split(/\n## +/);
  return parts.map((part) => ({ title: part.split('\n')[0].trim(), text: part }));
}

const shingles = (text, n = 4) => {
  const w = words(text);
  return new Set(w.slice(0, Math.max(0, w.length - n + 1)).map((_, i) => w.slice(i, i + n).join(' ')));
};
/** Share of the shorter text that stands word for word in the other one. */
export function overlap(a, b) {
  const [small, big] = [shingles(a), shingles(b)].sort((x, y) => x.size - y.size);
  return small.size ? [...small].filter((s) => big.has(s)).length / small.size : 0;
}
const firstLine = (text) => words(text.split('\n').find((l) => l.trim()) ?? '').join(' ');
const xLength = (text) =>
  [...text.replace(/https?:\/\/\S+/g, 'x'.repeat(23))].reduce((n, c) => n + (/\p{Extended_Pictographic}/u.test(c) ? 2 : 1), 0);

export function check(posts, { stories, hours } = {}) {
  const found = [];
  const name = (p) => `${p.idea ?? 'no idea name'} (${p.place ?? 'no place'})`;
  const say = (rule, what, detail) => found.push({ rule, what, detail });
  for (const post of posts) {
    const sources = (post.source ?? '')
      .split(';')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!sources.length) say('no source', name(post), 'say which note or link it comes from');
    if (stories && sources.length) {
      const own = [];
      for (const source of sources) {
        const story = stories.find((s) => s.title.toLowerCase() === source.toLowerCase());
        if (story) own.push(story.text);
        else if (!/^https?:/.test(source)) say('source not found', name(post), `no heading "## ${source}" in the stories`);
      }
      // A link cannot be read here, so its numbers are not judged.
      if (own.length === sources.length) {
        const known = numbersIn(own.join('\n').replace(/^\s*(\d{4})-(\d\d)-(\d\d)/gm, '$1 $2 $3 '));
        const extra = [...numbersIn(post.text)].filter((n) => !known.has(n));
        if (extra.length) say('number without a source', name(post), `${extra.join(', ')} is not in "${sources.join('; ')}"`);
      }
    }
    if (/^(x|twitter)$/i.test(post.place ?? ''))
      for (const [i, part] of post.text.split(/\n{2,}(?=\d+\/)/).entries())
        if (xLength(part) > X_LIMIT)
          say('too long', name(post), `${xLength(part)} characters${i ? ` in part ${i + 1}` : ''}, the limit is ${X_LIMIT}`);
  }
  posts.forEach((a, i) =>
    posts.slice(i + 1).forEach((b) => {
      const pair = `${name(a)} and ${name(b)}`;
      const share = overlap(a.text, b.text);
      if (firstLine(a.text) === firstLine(b.text)) say('same first line', pair, `"${a.text.split('\n')[0].slice(0, 70)}"`);
      else if (share >= COPY) say('copy', pair, `${Math.round(share * 100)}% of the shorter one stands in the other`);
      if (a.idea && a.idea === b.idea && a.day && a.day === b.day)
        say('same day', pair, `both on ${a.day}: the second place can learn from the first`);
    }),
  );
  const minutes = posts.map((p) => Number.parseFloat(p.minutes));
  const total = minutes.reduce((sum, m) => sum + (m || 0), 0);
  const without = minutes.filter((m) => !(m > 0)).length;
  if (hours) {
    const room = Math.round(hours * 60 * (1 - REPLIES));
    if (without) say('no minutes', `${without} of ${posts.length} posts`, 'the week cannot be added up');
    if (total > room) say('too much work', `${total} minutes for posts`, `${hours} hours leave ${room} after replies: drop a post`);
  }
  return { found, total };
}

function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { stories: { type: 'string' }, hours: { type: 'string' }, json: { type: 'boolean' }, help: { type: 'boolean' } },
  });
  if (values.help || positionals.length !== 1) {
    console.log(USAGE);
    return values.help ? 0 : 2;
  }
  const hours = values.hours === undefined ? undefined : Number(values.hours);
  if (hours !== undefined && !(hours > 0)) throw new Error('--hours takes a number above 0.');
  const posts = parsePosts(readFileSync(positionals[0], 'utf8'));
  if (!posts.length) throw new Error('No posts found. Each one starts with a line of --- and lines such as "idea: ...", see --help.');
  const stories = values.stories ? parseStories(readFileSync(values.stories, 'utf8')) : undefined;
  if (stories && !stories.length)
    throw new Error(`No stories in ${values.stories}. Each one starts with a heading: ## 2026-11-19 price list`);
  const { found, total } = check(posts, { stories, hours });
  if (values.json) console.log(JSON.stringify({ posts: posts.length, minutes: total, found }, null, 2));
  else {
    const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
    console.log([count(posts.length, 'post'), count(new Set(posts.map((p) => p.idea)).size, 'idea'), count(total, 'minute')].join(', '));
    for (const f of found) console.log(`  ${f.rule}: ${f.what}: ${f.detail}`);
    if (!found.length) console.log('  Nothing found.');
    console.log(
      `Not checked: ${stories ? '' : 'numbers against their source (no --stories), '}invented feelings, quotes and times without a number, permission for names, if it is worth reading.`,
    );
  }
  return found.length ? 1 : 0;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = main();
  } catch (error) {
    console.error(`Could not check: ${error.message}`);
    process.exitCode = 2;
  }
}

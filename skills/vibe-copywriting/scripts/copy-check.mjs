#!/usr/bin/env node
// Counts the parts of a text: characters, words, message parts, repeated facts. Finds machine patterns and leftovers.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const USAGE = `Usage: node copy-check.mjs <text file, or - for standard input> [options]
  --channel NAME      also check the parts and limits of a channel (see --channels). A film gives its length: video:60
  --channels          list the channels, their parts and how to mark them in the file
  --max-words N       limit for the whole text, or for the body in email and whatsapp
  --max-sentence N    longest sentence in words (20)
  --against OLD       compare with the text before the rewrite: what was lost, what is new
  --words FILE        your own unwanted words, one pattern per line. "bad => good" shows the good one. # starts a comment
  --year YYYY         year for dates without one, to check that the weekday fits
  --read-alone        slides that are sent and read without a speaker: 45 words each instead of 20
  --skip RULE,RULE    leave out these rules
  --json
Exit code: 0 nothing found, 1 something to look at, 2 could not tell. The patterns know English only.
"clear" means that no rule matched. It does not mean that the text is good or true.`;

const RULES = {
  'over-limit': ['longer than the platform accepts or shows', 'cut a whole fact, not small words'],
  'too-long': ['longer than works in this place', 'cut a whole fact, or move it behind the link'],
  'too-many': ['more or fewer parts than the platform accepts', 'keep the parts that say something new'],
  'long-sentence': ['a sentence that needs a second read', 'make two sentences, one idea each'],
  'repeated-fact': ['the same number, date or amount stands in several places', 'keep it in its strongest place'],
  'repeated-words': ['the same words stand twice', 'say it once, or give the second place a new fact'],
  'same-meaning': ['two lines that can appear together say the same', 'replace one with another reason'],
  placeholder: ['a gap or a variable that a reader would see', 'fill it in, or ask for the fact'],
  variable: ['Meta refuses templates like this', 'no variable at the start or end, none side by side, numbers from 1 without a gap'],
  refused: ['the ad platform does not allow this in an ad text', 'take it out'],
  'special-letter': ['this letter switches the SMS to an alphabet with 70 characters', 'use the plain form, or accept the extra parts'],
  weekday: ['the weekday does not fit the date', 'check which one is right'],
  'unclear-time': ['can be read as two different times', 'write the day, the date and a clock time such as 23:59'],
  'two-in-one': ['leaves the choice to the reader', 'write "or", "and", or two sentences'],
  contrast: ['contrast for effect, typical for generated text', 'say only the true half, with its fact'],
  fragments: ['stacked fragments, typical for generated text', 'write one full sentence'],
  reveal: ['a tease before the fact', 'say the fact'],
  surprise: ['a feeling or a surprise that the person may not have told you', 'keep it only if they said it'],
  tail: ['an empty tail', 'end the sentence at the fact'],
  empty: ['words that fit any company', 'put a fact here'],
  'no-name': ['a source without a name', 'name it with a link, or leave the claim out'],
  idiom: ['an idiom that second-language readers can miss', 'say the thing itself'],
  filler: ['adds nothing', 'cut it'],
  'long-dash': ['a long dash, often a sign of generated text', 'use a full stop, a comma or a colon'],
  'label-list': ['every line has a label and a colon', 'write normal sentences or a table'],
  'emoji-list': ['a list with an emoji on every line', 'write two or three sentences'],
  threes: ['many groups of three', 'keep the one thing that matters'],
  'vague-button': ['does not say what the reader gets', 'name the result: "Create your website"'],
  chatbot: ['an answer to the person who asked an AI, not to the reader', 'take it out'],
  'lost-fact': ['the old text says this and the new one does not', 'put it back, or tell the user that it left'],
  'added-fact': ['the old text does not say this', 'show where it comes from, or take it out'],
  unwanted: ['on your own list', 'use your own word'],
};

const START = '(?:^|(?<=[.!?:]\\s))';
// prettier-ignore
const PATTERNS = [
  ['contrast', /\b(?:it|this|that)(?:['’]s| is| was)(?: not|n['’]t) [^.?!\n]{2,70}[.,;:] ?(?:it|this|that)(?:['’]s| is| was)\b/gi],
  ['contrast', /\b(?:not|n['’]t) (?:just|only|merely) (?:about )?[^.?!\n]{2,70}(?:[,;] ?|\. )(?:but|it['’]s|it is)\b/gi],
  ['contrast', /\bwas the (?:easy|hard) part\b[^\n]{0,90}\b(?:hard|easy|real) (?:part|work)\b/gi],
  ['fragments', new RegExp(`${START}(No|Zero|Your|Every|Same|Real|More|Less|One|Different) [^.!?\\n]{1,32}[.!] \\1 [^.!?\\n]{1,40}[.!]`, 'gm')],
  ['fragments', /\b[A-Z][a-z]+[.!] [A-Z][a-z]+[.!] [A-Z][a-z]+[.!]/g],
  ['reveal', /\bthe (?:result|problem|best part|catch|secret|solution|answer|twist|lesson|truth|outcome|difference)\?/gi],
  ['reveal', /\bhere(?:['’]s| is) the (?:thing|catch|kicker|truth|best part)\b|\bwas (?:surprisingly )?simple:/gi],
  ['surprise', /\b(?:it )?turns out\b|\bI (?:did not|didn['’]t|never) (?:expect|think|thought|imagine)\w*|\blittle did\b/gi],
  ['tail', /, (?:helping|making|allowing|giving|ensuring|enabling|letting|empowering) (?:you|your|it|them|us|teams|everyone)\b[^.\n]*/gi],
  ['tail', /, so (?:that )?you can (?:relax|focus|enjoy|rest|get on|stop worrying)\b[^.\n]*/gi],
  ['tail', /\b(?:let that sink in|read that again)\b/gi],
  ['chatbot', new RegExp(`${START}(?:(?:That['’]s a |What a )?(?:great|good|excellent) question\\b|Certainly!|Absolutely!|You['’]re absolutely right|Sure(?:!|, here))`, 'gim')],
  ['chatbot', /\bI hope this helps\b|\bas an AI\b(?: (?:language )?model\b|,)|\bhere(?:['’]s| is) (?:a|the|your) (?:comprehensive|polished|refined|revised|rewritten|improved) (?:version|draft|text|copy|post|email|article|breakdown|overview|guide|summary)\b/gi],
  ['empty', /\b(?:in today['’]s|look no further|say goodbye to|next[- ]level|all-in-one|one-stop|game[- ]chang\w+|cutting-edge|world-class|unlock\w*|unleash\w*|elevate\w*|supercharge\w*|seamless\w*|effortless\w*|leverag\w+|empower\w*|transformative|delve\w*|tapestry|vibrant|holistic|we['’]ve got you covered|the future of)\b/gi],
  ['empty', new RegExp(`${START}(?:Welcome to|Discover the|Are you ready|Introducing)\\b`, 'gm')],
  ['no-name', /\b(?:studies|research|experts|scientists|surveys) (?:shows?|says?|agrees?|proves?|suggests?|confirms?)\b/gi],
  ['idiom', /\b(?:at a glance|get on with your (?:day|life)|stretch (?:their|your) legs|half the (?:question|story|battle)|part of the story|peace of mind|piece of cake|hit the ground running|on the same page|up and running|from start to finish|a busy life|ins and outs|under one roof|the extra mile|out of the box|no strings attached|in no time|think outside|touch base|hassle[- ]free)\b/gi],
  ['filler', /\b(?:very|really|truly|simply|in order to|of course|basically|actually)\b/gi],
  ['long-dash', /[\u2013\u2014](?!\d)/g],
];
const NOTICE = [
  ['unclear-time', /\b(?:at |until |by )?midnight\b[^.\n]{0,30}/gi],
  ['unclear-time', /\b(?:next|this) (?:mon|tues|wednes|thurs|fri|satur|sun)day\b/gi],
  ['two-in-one', /\band\/or\b|\w+\(s\)/gi],
];
const VAGUE =
  /^(?:learn more|get started|click here|submit|book now|contact us|read more|discover more|find out more|shop now|buy now|sign up|start now)$/i;

// max: the platform cuts or refuses. aim: works better. Every number has its source in docs/sources of the project.
export const CHANNELS = {
  'google-ad': {
    parts: { headline: { max: 30, count: [3, 15] }, description: { max: 90, count: [2, 4] }, path: { max: 15 }, sitelink: { max: 25 } },
    wide: true,
  },
  'meta-ad': { parts: { text: {}, headline: { aim: 40 }, description: {}, picture: { words: 10 }, button: {} } },
  'linkedin-ad': { parts: { intro: { max: 3000, aim: 150 }, headline: { max: 200, aim: 70 }, description: { max: 300, aim: 100 } } },
  email: { parts: { subject: { aim: 50 }, preview: { aim: 90 }, body: { words: 150 }, button: { words: 6 } }, main: 'body' },
  'whatsapp-template': {
    parts: { header: { max: 60 }, body: { max: 1024, words: 60 }, footer: { max: 60 }, button: { max: 40, aim: 25 } },
    main: 'body',
    raw: true,
  },
  whatsapp: { whole: { max: 4096, words: 60 }, raw: true },
  sms: { whole: {}, sms: true },
  'linkedin-post': { whole: { max: 3000, words: 200 } },
  x: { whole: { max: 280 }, split: 'post', weighted: true },
  'instagram-bio': { whole: { max: 150 } },
  'instagram-caption': { whole: { max: 2200, words: 100 } },
  youtube: { parts: { title: { max: 100, aim: 60 }, description: { max: 5000 }, thumbnail: { words: 5 } } },
  'meta-title': { whole: { aim: 60 } },
  'meta-description': { whole: { aim: 160 } },
  slide: { whole: { words: 20 }, split: 'slide' },
  poster: { whole: { words: 70 } },
  notice: { whole: {}, notice: true },
  video: { parts: { voice: {}, screen: { words: 6 }, picture: {} }, voice: true },
};

function listChannels() {
  const size = (l) =>
    [l.max && `${l.max} characters`, l.aim && `aim for ${l.aim}`, l.words && `${l.words} words`].filter(Boolean).join(', ');
  const rows = Object.entries(CHANNELS).map(([name, c]) => {
    if (!c.parts)
      return `${name}: ${c.split ? `${c.split}s with a line "---" between them. Each: ` : ''}${size(c.whole) || 'the whole file'}`;
    const parts = Object.entries(c.parts).map(([part, l]) => `${part[0].toUpperCase()}${part.slice(1)}:${size(l) && ` (${size(l)})`}`);
    return `${name}${c.voice ? ':SECONDS' : ''}: ${parts.join('  ')}`;
  });
  return `${rows.join('\n')}

Start each part with its name and a colon, for example "Subject: Your permit ends on 9 June". The lines after it belong to it.
"Headlines:" (plural) takes each line below as one part. Lines before the first name are not counted.`;
}

// ---------- counting ----------

const segments = (text) => [...new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(text)].map((s) => s.segment);
const isEmoji = (g) => /\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20E3/u.test(g) && !/^[\d#*©®™]$/u.test(g);
const isWide = (g) => /[\u1100-\u115F\u2E80-\uA4CF\uAC00-\uD7A3\uF900-\uFAFF\uFE30-\uFE6F\uFF00-\uFF60\uFFE0-\uFFE6]/.test(g);

export function characters(text, { wide, weighted } = {}) {
  if (weighted) {
    const plain = text.replace(/https?:\/\/\S+/g, 'x'.repeat(23));
    return segments(plain).reduce((sum, g) => {
      if (isEmoji(g)) return sum + 2;
      return sum + [...g].reduce((s, c) => s + (/[\u0000-\u10FF\u2000-\u200D\u2010-\u201F\u2032-\u2037]/.test(c) ? 1 : 2), 0);
    }, 0);
  }
  if (wide) return segments(text).reduce((sum, g) => sum + (isWide(g) ? 2 : [...g].length), 0);
  return [...text].length;
}

export const wordsIn = (text) => text.match(/[\p{L}\p{N}€£$₹%]+(?:[.,:'’@/&-][\p{L}\p{N}]+)*/gu) ?? [];
/** "$3" is written as one word and spoken as two. */
const spokenWords = (text) => wordsIn(text).reduce((sum, w) => sum + (/\d/.test(w) && /[€£$₹%]/.test(w) ? 2 : 1), 0);

const GSM =
  '@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&\'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà';
const GSM_DOUBLE = '^{}\\[~]|€\f';
export function smsParts(text) {
  const special = [...new Set([...text].filter((c) => !GSM.includes(c) && !GSM_DOUBLE.includes(c)))];
  const size = special.length ? text.length : [...text].reduce((sum, c) => sum + (GSM_DOUBLE.includes(c) ? 2 : 1), 0);
  const [one, more] = special.length ? [70, 67] : [160, 153];
  return { size, special, parts: size <= one ? 1 : Math.ceil(size / more), one };
}

// ---------- reading ----------

/** Removes Markdown marks, so that only what the reader sees is counted. */
const visible = (line) =>
  line
    .replace(/^\s*(?:#{1,6}\s+|>\s?|(?:[-*•]|\d+[.)])\s+)/, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/(\*\*|__)(.*?)\1/g, '$2')
    .replace(/(?<![\w*])[*_](\S(?:.*?\S)?)[*_](?![\w*])/g, '$1')
    .trim();

/** Cuts the file into the pieces that a reader sees one by one. Each piece keeps its line number. */
export function readPieces(text, channel = { whole: {} }) {
  const show = channel.raw ? (line) => line.trim() : visible;
  const lines = text.replaceAll('\r\n', '\n').split('\n');
  const pieces = [];
  if (!channel.parts) {
    let piece = { name: channel.split ?? 'text', line: 1, lines: [] };
    pieces.push(piece);
    lines.forEach((line, i) => {
      if (channel.split && /^\s*-{3,}\s*$/.test(line)) pieces.push((piece = { name: channel.split, line: i + 2, lines: [] }));
      else piece.lines.push({ text: show(line), raw: line, line: i + 1 });
    });
  } else {
    const names = Object.keys(channel.parts).join('|');
    const start = new RegExp(`^[\\s>*#_-]*(?:\\d+[.)]\\s*)?(${names})(s?)(?:\\s*\\d+)?\\s*[*_]*\\s*:[*_]*\\s*(.*)$`, 'i');
    let piece = null;
    let each = null;
    lines.forEach((line, i) => {
      const [, name, plural, rest] = start.exec(line) ?? [];
      const at = i + 1;
      if (name) {
        each = plural ? name.toLowerCase() : null;
        piece = null;
        if (each && !rest.trim()) return;
        pieces.push((piece = { name: name.toLowerCase(), line: at, lines: [{ text: show(rest), raw: rest, line: at }] }));
      } else if (each && line.trim())
        pieces.push({ name: each, line: at, lines: [{ text: show(line.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '')), raw: line, line: at }] });
      else if (piece) piece.lines.push({ text: show(line), raw: line, line: at });
    });
  }
  for (const p of pieces) p.text = p.lines.map((l) => l.text).join('\n').trim(); // prettier-ignore
  return pieces.filter((p) => p.text);
}

const SHORT = /\b(?:Mr|Mrs|Ms|Dr|Prof|St|No|vs|etc|approx|min|max|Inc|Ltd|e\.g|i\.e|a\.m|p\.m|Jan|Feb|Mar|Apr|Aug|Sept?|Oct|Nov|Dec)\.$/i;
export function sentences(line) {
  const out = [];
  for (const part of line.split(/(?<=[.!?]["”’)]?)\s+/)) {
    if (out.length && SHORT.test(out.at(-1))) out[out.length - 1] += ` ${part}`;
    else out.push(part);
  }
  return out.filter((s) => wordsIn(s).length);
}

const MONTHS = 'january february march april may june july august september october november december'.split(' ');
const DAYS = 'sunday monday tuesday wednesday thursday friday saturday'.split(' ');
const MONTH = `(${MONTHS.map((m) => `${m.slice(0, 3)}(?:${m.slice(3)})?`).join('|')})`;
const FACT = new RegExp(
  [
    '[€£$₹]\\s?\\d[\\d,.]*\\d|[€£$₹]\\s?\\d', // money
    '\\b\\d{1,2}[:.]\\d{2}(?:\\s?[ap]\\.?m\\b)?|\\b\\d{1,2}\\s?[ap]m\\b', // times
    `\\b\\d{1,2} ${MONTH}\\b|\\b${MONTH} \\d{1,2}\\b`, // dates
    '\\b\\d[\\d,.]*\\s?(?:%|percent\\b)', // shares
    '\\b\\d[\\d,.]*[ -](?:year|month|week|day|hour|minute|second|kg|km|meter|metre|people|customer|student|lesson|visit|patient|member|room|seat)s?\\b',
  ].join('|'),
  'gi',
);
const STOP = new Set(
  'a an the and or but so to of in on at by for from with as is are was be it its you your we our us i my me they their this that these those can will not no do does have has if when how what who all more get'.split(
    ' ',
  ),
);
const stem = (word) =>
  word
    .toLowerCase()
    .replace(/['’]s$/, '')
    .replace(/(?:ing|ed|es|s)$/, '');
const meaning = (text) => new Set(wordsIn(text).map((w) => w.toLowerCase()).filter((w) => !STOP.has(w)).map(stem)); // prettier-ignore

// ---------- old and new ----------

const NUMBER_WORDS = 'three four five six seven eight nine ten eleven twelve'.split(' ');
const CURRENCIES = { '€': '€', euro: '€', euros: '€', eur: '€', $: '$', dollar: '$', dollars: '$', usd: '$', '£': '£', pound: '£', pounds: '£', gbp: '£', '₹': '₹', rupee: '₹', rupees: '₹', rs: '₹', inr: '₹' }; // prettier-ignore
const MONEY = '€|\\$|£|₹|euros?|eur|dollars?|usd|pounds?|gbp|rupees?|rs|inr';
const AMOUNT = new RegExp(
  `(?:(?<![\\p{L}])(${MONEY})\\.?\\s?)?(\\d+(?:[.,:]\\d+)*)(?:\\s?(%|percent\\b|per cent\\b)|\\s?(${MONEY})(?![\\p{L}]))?`,
  'giu',
);
const LINK = /https?:\/\/[^\s)>\]"”]+|[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
/** Words that change what somebody may expect or has to do. */
const CONDITIONS = ['unless', 'except', 'must', 'only', 'until', 'up to', 'at least', 'at most', 'may', 'might', 'probably'];
const NEGATION = /\b(?:not|no|never|nobody|nothing|none|without|cannot)\b|n['’]t\b/gi;

/** What a rewrite has to keep, each with the words and the line where it stands. */
export function factsIn(text) {
  const facts = new Map();
  const add = (key, shown, line) => facts.has(key) || facts.set(key, { shown, line });
  let negations = 0;
  text
    .replaceAll('\r\n', '\n')
    .split('\n')
    .forEach((raw, i) => {
      const at = i + 1;
      for (const [link] of raw.matchAll(LINK)) add(`link ${link.replace(/[.,;:!?]+$/, '')}`, link.replace(/[.,;:!?]+$/, ''), at);
      const line = visible(raw).replace(LINK, ' ');
      for (const [hit, before, digits, share, after] of line.matchAll(AMOUNT)) {
        const plain = digits.replace(/,(?=\d{2,3}(?!\d))/g, '').replace(/^(\d+)\.0+$/, '$1');
        const unit = share ? '%' : (CURRENCIES[(before ?? after ?? '').toLowerCase()] ?? '');
        add(`number ${plain}${unit}`, hit.trim(), at);
      }
      for (const [word] of line.matchAll(new RegExp(`\\b(?:${NUMBER_WORDS.join('|')})\\b`, 'gi')))
        add(`number ${NUMBER_WORDS.indexOf(word.toLowerCase()) + 3}`, word, at);
      for (const [hit] of line.matchAll(new RegExp(`\\b(?:${DAYS.join('|')})\\b`, 'gi'))) add(`day ${hit.toLowerCase()}`, hit, at);
      for (const [hit, a, b] of line.matchAll(new RegExp(`\\b\\d{1,2}(?:st|nd|rd|th)? (?:of )?${MONTH}\\b|\\b${MONTH} \\d{1,2}\\b`, 'gi')))
        add(`month ${(a ?? b).slice(0, 3).toLowerCase()}`, hit, at);
      for (const [, said] of line.matchAll(/["“]([^"“”]{8,})["”]/g)) add(`quote ${said.replaceAll('’', "'").trim()}`, `"${said}"`, at);
      for (const word of CONDITIONS)
        if (new RegExp(`\\b${word}\\b`).test(line.replace(/^[A-Z]/, (c) => c.toLowerCase()))) add(`word ${word}`, word, at);
      negations += (line.match(NEGATION) ?? []).length;
    });
  return { facts, negations };
}

function compare(before, after, add) {
  const old = factsIn(before);
  const now = factsIn(after);
  const plain = (key) => key.replace(/[€$£₹]$/, '');
  for (const [key, { shown, line }] of old.facts) if (!now.facts.has(key)) add('lost-fact', 1, `${shown} (line ${line} of the old text)`);
  for (const [key, { shown, line }] of now.facts)
    if (!old.facts.has(key) && !key.startsWith('word ') && !(plain(key) === key && old.facts.has(`${key}%`)))
      add('added-fact', line, shown);
  if (now.negations < old.negations)
    add('lost-fact', 1, `"not", "no" or "never": ${old.negations} times in the old text, ${now.negations} in the new one`);
}

// ---------- checks ----------

export function checkText(text, { channel: name, maxWords, maxSentence = 20, words = [], year, readAlone, against, skip = [] } = {}) {
  const [key, seconds] = (name ?? '').split(':');
  if (name && !CHANNELS[key])
    throw Object.assign(new Error(`there is no channel "${key}". Use --channels for the list`), { showUsage: true });
  const channel = name ? CHANNELS[key] : { whole: {} };
  if (channel.voice && !(Number(seconds) > 0)) throw new Error('give the length of the film in seconds, for example --channel video:60');
  const pieces = readPieces(text, channel);
  if (!pieces.length) throw new Error(channel.parts ? `no part found. Start lines with ${Object.keys(channel.parts).map((p) => `"${p}:"`).join(', ')}` : 'the text is empty'); // prettier-ignore
  if (channel.voice && !pieces.some((p) => p.name === 'voice')) throw new Error('no spoken line found. Start each one with "Voice:"');

  const findings = [];
  const counts = [];
  const add = (rule, line, subject) => {
    if (!skip.includes(rule) && !findings.some((f) => f.rule === rule && f.line === line && f.subject === subject))
      findings.push({ rule, line, subject });
  };
  const quote = (t) => `"${t.trim().replace(/\s+/g, ' ').slice(0, 90)}"`;
  const spokenOnly = channel.voice ? pieces.filter((p) => p.name !== 'picture') : pieces;

  // Lengths
  for (const piece of pieces) {
    const limit = { ...(channel.whole ?? channel.parts[piece.name]) };
    if (maxWords && (channel.main ? piece.name === channel.main : channel.whole)) limit.words = maxWords;
    if (key === 'slide' && readAlone) limit.words = 45;
    const size = characters(piece.text, channel);
    const count = wordsIn(piece.text).length;
    if (!channel.voice && !channel.sms)
      counts.push({ part: piece.name, line: piece.line, characters: size, words: count, limit: [limit.max && `${limit.max} characters`, limit.aim && `aim ${limit.aim}`, limit.words && `${limit.words} words`].filter(Boolean).join(', ') }); // prettier-ignore
    if (limit.max && size > limit.max) add('over-limit', piece.line, `${piece.name}: ${size} of ${limit.max} characters`);
    else if (limit.aim && size > limit.aim) add('too-long', piece.line, `${piece.name}: ${size} characters, aim for ${limit.aim}`);
    if (limit.words && count > limit.words) add('too-long', piece.line, `${piece.name}: ${count} words, aim for ${limit.words}`);
    if (key === 'slide') {
      const heading = piece.lines.find((l) => l.text);
      if (wordsIn(heading.text).length > 10) add('too-long', heading.line, `heading: ${wordsIn(heading.text).length} words, aim for 10`);
    }
    if (piece.name === 'button' && VAGUE.test(piece.text.replace(/[^\p{L} ]/gu, '').trim()))
      add('vague-button', piece.line, quote(piece.text));
  }
  for (const [part, { count }] of Object.entries(channel.parts ?? {})) {
    const have = pieces.filter((p) => p.name === part).length;
    if (count && (have < count[0] || have > count[1])) add('too-many', 1, `${have} ${part}s, Google takes ${count[0]} to ${count[1]}`);
  }

  // One channel only
  if (channel.sms) {
    const { size, special, parts, one } = smsParts(pieces[0].text);
    counts.push({ part: 'sms', line: 1, characters: size, words: wordsIn(pieces[0].text).length, limit: `${one} characters, ${parts} ${parts === 1 ? 'part' : 'parts'} to pay` }); // prettier-ignore
    if (parts > 1) add('too-long', 1, `${size} characters are sent as ${parts} parts`);
    if (special.length) add('special-letter', pieces[0].lines.find((l) => l.text.includes(special[0]))?.line ?? 1, special.map((c) => `${c} (U+${c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')})`).join(' ')); // prettier-ignore
  }
  if (channel.voice) {
    const spoken = pieces.filter((p) => p.name === 'voice');
    const count = spoken.reduce((sum, p) => sum + spokenWords(p.text), 0);
    const limit = Math.round((Number(seconds) * 145) / 60);
    counts.push({ part: 'voice', line: spoken[0].line, characters: spoken.reduce((s, p) => s + p.text.length, 0), words: count, limit: `${Math.round((Number(seconds) * 130) / 60)} to ${limit} words in ${seconds} s` }); // prettier-ignore
    if (count > limit) add('too-long', spoken[0].line, `voice: ${count} spoken words, ${seconds} s hold about ${limit}`);
    pieces.forEach((p, i) => {
      if (p.name !== 'screen') return;
      const said = meaning(pieces.slice(Math.max(0, i - 2), i + 3).filter((o) => o.name === 'voice').map((o) => o.text).join(' ')); // prettier-ignore
      const shown = [...meaning(p.text)];
      if (shown.length >= 2 && shown.filter((w) => said.has(w)).length / shown.length >= 0.75) add('repeated-words', p.line, `screen repeats the voice: ${quote(p.text)}`); // prettier-ignore
    });
  }
  if (key === 'google-ad') {
    for (const p of pieces) {
      if (p.name === 'headline' && p.text.includes('!')) add('refused', p.line, `exclamation mark in ${quote(p.text)}`);
      if (/(?:\+|\b0)\d[\d ()/-]{6,}\d/.test(p.text)) add('refused', p.line, `phone number in ${quote(p.text)}`);
      if (/([!?.,*~])\1/.test(p.text)) add('refused', p.line, `repeated symbol in ${quote(p.text)}`);
    }
    const heads = pieces.filter((p) => p.name === 'headline').map((p) => ({ ...p, set: meaning(p.text) }));
    heads.forEach((a, i) =>
      heads.slice(0, i).forEach((b) => {
        const both = [...a.set].filter((w) => b.set.has(w)).length;
        if (both >= 2 && both / Math.min(a.set.size, b.set.size) >= 0.66) add('same-meaning', a.line, `${quote(a.text)} and line ${b.line} ${quote(b.text)}`); // prettier-ignore
      }),
    );
  }
  if (key === 'whatsapp-template')
    for (const p of pieces) {
      const found = [...p.text.matchAll(/\{\{\s*([\w]+)\s*\}\}/g)];
      const numbers = [...new Set(found.map((m) => m[1]))].filter((n) => /^\d+$/.test(n)).map(Number);
      if (!found.length) continue;
      if (p.name === 'footer') add('variable', p.line, 'a footer takes no variable');
      if (p.name === 'header' && found.length > 1) add('variable', p.line, 'a header takes 1 variable');
      if (p.name !== 'body') continue;
      if (/^\{\{/.test(p.text)) add('variable', p.line, 'the body starts with a variable');
      if (/\}\}[\s.!?,*_~]*$/.test(p.text)) add('variable', p.line, 'the body ends with a variable');
      if (/\}\}\s*\{\{/.test(p.text)) add('variable', p.line, 'two variables side by side');
      if (numbers.length && Math.max(...numbers) !== numbers.length) add('variable', p.line, `numbers ${numbers.join(', ')} have a gap or do not start at 1`); // prettier-ignore
    }

  // Every line
  const letter = (c) => /[\p{L}\p{N}]/u.test(c ?? '');
  /** "art" is not a hit inside "start", but "!" is one after any word. */
  const whole = (line, hit, from) =>
    !(letter(hit[0]) && letter(line[from - 1])) && !(letter(hit.at(-1)) && letter(line[from + hit.length]));
  const own = words.map((entry) => {
    const [bad, good] = entry.split(/\s*=>\s*/);
    try {
      return { good, pattern: new RegExp(bad, 'giu') };
    } catch {
      throw new Error(`the pattern "${bad}" in your word list is not valid`);
    }
  });
  for (const piece of spokenOnly)
    for (const { text: line, raw, line: at } of piece.lines) {
      for (const s of sentences(line)) {
        const n = wordsIn(s).length;
        if (n > maxSentence) add('long-sentence', at, `${n} words: ${quote(s)}`);
      }
      for (const [rule, pattern] of channel.notice ? [...PATTERNS, ...NOTICE] : PATTERNS)
        for (const [hit] of line.matchAll(pattern)) add(rule, at, quote(hit));
      for (const { pattern, good } of own)
        for (const { 0: hit, index } of line.matchAll(pattern))
          if (hit && whole(line, hit, index)) add('unwanted', at, quote(hit) + (good ? ` -> "${good}"` : ''));
      const gaps =
        /\{\{[^}\n]*\}\}|(?<!\{)\{[A-Za-z_][\w .-]*\}(?!\})|\[(?![ xX]?\])[^\]\n]{1,120}\](?!\()|%[A-Z_]{3,}%|<[a-z_ ]*name[a-z_ ]*>|\blorem ipsum\b|\bundefined\b|\bNaN\b|\bTODO\b|\bTBD\b|\bXX+\b/gi;
      for (const [hit] of raw.matchAll(gaps))
        if (!(key === 'whatsapp-template' && hit.startsWith('{{'))) add('placeholder', at, quote(hit));
      const dates = new RegExp(`\\b(${DAYS.join('|')}),? (?:the )?(?:(\\d{1,2})(?:st|nd|rd|th)? (?:of )?${MONTH}|${MONTH} (\\d{1,2})(?:st|nd|rd|th)?)\\b(?:,? (\\d{4}))?`, 'gi'); // prettier-ignore
      for (const [hit, day, d1, m1, m2, d2, y] of line.matchAll(dates)) {
        const when = Number(y ?? year);
        if (!when) continue;
        const month = MONTHS.findIndex((m) => m.startsWith((m1 ?? m2).slice(0, 3).toLowerCase()));
        const real = DAYS[new Date(Date.UTC(when, month, Number(d1 ?? d2))).getUTCDay()];
        if (real !== day.toLowerCase()) add('weekday', at, `${quote(hit)} in ${when} is a ${real[0].toUpperCase()}${real.slice(1)}`);
      }
    }

  // The whole text
  const all = spokenOnly.flatMap((p) => p.lines.filter((l) => l.text).map((l) => ({ ...l, piece: p })));
  const alone = channel.split || key === 'google-ad'; // slides, posts and ad lines are read one by one
  const readTogether = alone ? spokenOnly.map((p) => all.filter((l) => l.piece === p)) : [all.filter((l) => l.piece.name !== 'button' && !(channel.voice && l.piece.name === 'screen'))]; // prettier-ignore
  if (key === 'google-ad') readTogether.push(all.filter((l) => l.piece.name === 'description'));
  for (const group of readTogether) {
    const facts = new Map();
    const runs = new Map();
    for (const { text: line, line: at } of group) {
      for (const [hit] of line.matchAll(FACT)) {
        const fact = hit.toLowerCase().replace(/\s+/g, ' ').replace(/s$/, '');
        facts.set(fact, [...(facts.get(fact) ?? []), at]);
      }
      const list = wordsIn(line).map((w) => w.toLowerCase());
      for (let i = 0; i + 4 <= list.length; i++) {
        const run = list.slice(i, i + 4);
        if (run.filter((w) => !STOP.has(w)).length < 2) continue;
        const before = runs.get(run.join(' '));
        if (before === undefined) runs.set(run.join(' '), at);
        else if (!findings.some((f) => f.rule === 'repeated-words' && f.line === at)) add('repeated-words', at, `"${run.join(' ')}" stands also in line ${before}`); // prettier-ignore
      }
    }
    for (const [fact, at] of facts)
      if (at.length > 1) add('repeated-fact', at[1], `"${fact}" stands ${at.length} times: lines ${[...new Set(at)].join(', ')}`);
  }
  const rows = (test) => {
    const hits = all.filter((l) => test.test(l.raw));
    return { hits, share: hits.length / (all.length || 1) };
  };
  const labels = rows(/^\s*(?:[-*•]|\d+[.)])\s+(?:\*\*[^*\n]{2,30}(?::\*\*|\*\*:)|[A-Z][\w &-]{1,24}:)\s+\S+(?:\s+\S+){4}/);
  if (labels.hits.length >= 3) add('label-list', labels.hits[0].line, `${labels.hits.length} lines`);
  const emoji = rows(/^\s*(?:[-*•]\s*)?(?:\p{Extended_Pictographic}|→|➡|✓|✔)/u);
  if (emoji.hits.length >= 3 && !key.startsWith('whatsapp')) add('emoji-list', emoji.hits[0].line, `${emoji.hits.length} lines`);
  const threes = all.flatMap((l) => [...l.text.matchAll(/\b[a-z]+, [a-z]+,? and [a-z]+\b/gi)].map((m) => ({ line: l.line, hit: m[0] })));
  if (threes.length >= 3) add('threes', threes[0].line, `${threes.length} times, first ${quote(threes[0].hit)}`);

  if (against !== undefined) compare(against, text, add);

  // The patterns know English. Without enough of it, "nothing found" would be a guess.
  const list = wordsIn(text).filter((w) => !/\d/.test(w));
  const english = list.filter((w) => STOP.has(w.toLowerCase())).length / (list.length || 1);
  const unknownLanguage = list.length >= 40 && english < 0.12;
  findings.sort((a, b) => a.line - b.line);
  return { counts, findings: findings.map((f) => ({ ...f, why: RULES[f.rule][0], fix: RULES[f.rule][1] })), unknownLanguage };
}

// ---------- command line ----------

/** Windows PowerShell 5 writes `>` files as UTF-16, so the byte order mark decides. */
function readText(file) {
  const raw = fs.readFileSync(file === '-' ? 0 : file);
  return (raw[0] === 0xff && raw[1] === 0xfe ? raw.toString('utf16le') : raw.toString('utf8')).replace(/^\uFEFF/, '');
}

function number(value, name) {
  if (value === undefined) return undefined;
  if (!/^[1-9]\d*$/.test(value)) throw Object.assign(new Error(`${name} must be a whole number above 0`), { showUsage: true });
  return Number(value);
}

function main() {
  const text = { type: 'string' };
  const flag = { type: 'boolean' };
  const { values: v, positionals } = parseArgs({
    allowPositionals: true,
    options: { channel: text, channels: flag, against: text, 'max-words': text, 'max-sentence': text, words: text, year: text, 'read-alone': flag, skip: text, json: flag, help: { ...flag, short: 'h' } }, // prettier-ignore
  });
  if (v.help) return console.log(USAGE);
  if (v.channels) return console.log(listChannels());
  if (positionals.length !== 1) throw Object.assign(new Error('give one text file'), { showUsage: true });
  const skip = v.skip?.split(',').map((s) => s.trim()) ?? [];
  const wrong = skip.find((s) => !RULES[s]);
  if (wrong) throw new Error(`there is no rule "${wrong}". Rules: ${Object.keys(RULES).join(', ')}`);
  const words = v.words
    ? readText(v.words)
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l && !l.startsWith('#'))
    : [];
  if (v.words && !words.length) throw new Error('your word list is empty');
  const against = v.against === undefined ? undefined : readText(v.against);
  if (against !== undefined && !against.trim()) throw new Error('the old text is empty');
  const result = checkText(readText(positionals[0]), {
    channel: v.channel,
    maxWords: number(v['max-words'], '--max-words'),
    maxSentence: number(v['max-sentence'], '--max-sentence'),
    year: number(v.year, '--year'),
    readAlone: v['read-alone'],
    words,
    against,
    skip,
  });
  const { counts, findings, unknownLanguage } = result;
  if (v.json) console.log(JSON.stringify({ tool: 'copy-check', channel: v.channel ?? null, ...result }, null, 1));
  else {
    for (const c of counts)
      console.log(`count  line ${c.line}  ${c.part}: ${c.characters} characters, ${c.words} words${c.limit ? `  (${c.limit})` : ''}`);
    const explained = new Set();
    for (const f of findings) {
      console.log(`check  line ${f.line}  ${f.rule}  ${f.subject}`);
      if (!explained.has(f.rule)) console.log(`         ${f.why}\n         -> ${f.fix}`);
      explained.add(f.rule);
    }
    console.log(
      findings.length
        ? `\n${findings.length} to look at. A hit can be right: read it, then decide.`
        : '\nclear: no rule matched. Facts, tone and sense are still yours to check.',
    );
    if (unknownLanguage)
      console.log('could not tell: the text does not look English, so the word patterns say nothing. Only the counts are valid.');
  }
  if (!v.json) console.log('These lines are for you: the user gets the text, not this report.');
  process.exitCode = findings.length ? 1 : unknownLanguage ? 2 : 0;
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (error) {
    console.error(`error: ${error.message}`);
    if (error.code?.startsWith?.('ERR_PARSE_ARGS') || error.showUsage) console.error(`\n${USAGE}`);
    process.exitCode = 2;
  }
}

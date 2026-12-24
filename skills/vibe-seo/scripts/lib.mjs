// Shared helpers for the scripts in this folder. Node 22 or later, no dependencies.
import { isUtf8 } from 'node:buffer';
import { lookup } from 'node:dns';
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import zlib from 'node:zlib';

export const USER_AGENT = 'Mozilla/5.0 (compatible; VibeSEO/1.0; +https://github.com/imrishabhchauhan/vibe-seo)';
/** Googlebot reads the first 2 MB of a file. Google does not say if that is 2,000,000 or 2,097,152. */
export const GOOGLE_READS = 2_000_000;

// ---------- command line ----------

/**
 * Runs `main(values, positionals)` when the file is started directly. Exit code 2 means "could not tell".
 * More words than `most` are refused before the first request: a shell can take an option apart, and then it would be left out silently.
 */
export async function runMain(metaUrl, usage, options, main, { most = 1 } = {}) {
  if (!process.argv[1] || fs.realpathSync(process.argv[1]) !== fileURLToPath(metaUrl)) return;
  try {
    const { values, positionals } = parseArgs({ options: { ...options, help: { type: 'boolean', short: 'h' } }, allowPositionals: true });
    if (values.help) return console.log(usage);
    if (positionals.length > most) throw usageError(`one address at a time. Not understood: ${positionals.slice(most).join(' ')}`);
    process.exitCode = (await main(values, positionals)) ?? 0;
  } catch (error) {
    console.error(`error: ${error.message}`);
    if (error.code?.startsWith?.('ERR_PARSE_ARGS') || error.showUsage) console.error(`\n${usage}`);
    process.exitCode = 2;
  }
}

export const usageError = (message) => Object.assign(new Error(message), { showUsage: true });

export function wholeNumber(value, name, min = 0) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < min) throw usageError(`${name} must be a whole number of ${min} or more`);
  return n;
}

/** Windows programs often write UTF-16, so the byte order mark decides. */
export function readText(file) {
  const raw = fs.readFileSync(file);
  const text = raw[0] === 0xff && raw[1] === 0xfe ? raw.toString('utf16le') : raw.toString('utf8');
  return text.replace(/^\uFEFF/, '');
}

export function webUrl(text) {
  const url = address(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  if (!url) throw usageError(`"${text}" is not a web address`);
  return url;
}

/** One spelling for one address: full, without the part after #, percent codes in capitals (RFC 3986). Null when it is no web address. */
export function address(href, base) {
  const url = URL.parse(href, base);
  if (!url || !/^https?:$/.test(url.protocol)) return null;
  url.hash = '';
  return url.href.replace(/%[\da-f]{2}/gi, (code) => code.toUpperCase());
}

/** A URL that may stand in a report: no password, no values of secret-looking names. */
export function safeUrl(text) {
  const url = URL.parse(text);
  if (!url) return String(text);
  url.username = url.password = '';
  return safeText(url.href);
}
/** In doubt a value is hidden: "oobCode" of a reset link opens an account. A name such as resetToken is parted before. */
const PRIVATE_KEY =
  /token|secret|passw|credential|jwt|(api|access|private|client|order)_?key|(key|code)$|(^|[^a-z])(pass(code|phrase)?|pwd|pw|sig|signature|otp|sid|tel|auth(?!or)\w*|authori[sz]ation|(php|j|asp(net)?_?)?sess\w*|mobile(_?n(o|um)\w*)?)(?![a-z])|email|(^|_)e_mail|(?<!head|ear|micro|smart|i)phone(?!s)/i;
/** Codes and keys that open nothing. */
const HARMLESS =
  /^(mon|tur|hoc|joc|whis|don|hot|sort)_?key$|(^|_)(post(al)?|zip|pin|country|state|city|area|region|lang(uage)?|currency|promo|coupon|discount|voucher|offer|campaign|product|item|article|course|store|shop|school|college|error|status|response|qr|bar|colou?r|source)_?code$/i;
const isPrivateKey = (name) => {
  let text = name;
  try {
    text = decodeURIComponent(name);
  } catch {
    // A broken percent code stays as it is.
  }
  // api_key_2, accessKeyId and key[] are keys too.
  text = text
    .replace(/([a-z\d])([A-Z])/g, '$1_$2')
    .replace(/[^\p{L}\d]+/gu, '_')
    .replace(/(_?v?\d+|_id|_)+$/i, '');
  return PRIVATE_KEY.test(text) && !HARMLESS.test(text);
};
/** The same for a path or a line that holds one, and for every e-mail address in it. The text stays as it was written otherwise. */
export const safeText = (text) =>
  String(text)
    .replace(/([?&;#])([^=&#;\s]+)=([^&#;\s]+)/g, (all, mark, key) => (isPrivateKey(key) ? `${mark}${key}=hidden` : all))
    // An address inside an address: ?next=%2Freset%3Ftoken%3Dabc
    .replace(/(%3F|%26|%23)([\w.-]+)%3D((?:(?!%26|%23)[^&#;\s])+)/gi, (all, mark, key) =>
      isPrivateKey(key) ? `${mark}${key}%3Dhidden` : all,
    )
    // "react@18.2.0" and "logo@1.5x.png" are no people. The limit keeps a very long line fast.
    .replace(/[^\s/?&=:;,()]{1,200}(?:@|%40|%2540)(?!\d+\.\d|\dx\.)[\p{L}\d-]+(?:\.[\p{L}\d-]+)*\.\p{L}{2,}/giu, 'hidden');

// ---------- findings ----------

/**
 * fail  proven, against a documented rule or against itself
 * look  a person must decide, because it can be right
 * info  a fact, nothing to do
 * pass  checked and fine
 * open  could not be checked, never counted as fine
 *
 * `about` holds every address that a finding is about. The evidence is a short choice of them, for people.
 */
export const STATES = { fail: 'FAIL', look: 'NEEDS A LOOK', open: 'NOT CHECKED', info: 'GOOD TO KNOW', pass: 'PASS' };

export function report() {
  const items = [];
  const add = (state) => (rule, what, evidence, about) =>
    items.push({ state, rule, what, ...(evidence ? { evidence: [evidence].flat() } : {}), ...(about ? { about } : {}) });
  return { items, ...Object.fromEntries(Object.keys(STATES).map((s) => [s, add(s)])) };
}

/** Prints a line that can hold text of a stranger's page: without the characters that steer a terminal or turn the reading order. */
export const say = (text) => console.log(text.replace(/[\0-\x08\x0b-\x1f\x7f-\x9f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, ''));

export function printReport(items, { evidence = 5 } = {}) {
  for (const [state, title] of Object.entries(STATES)) {
    const list = items.filter((i) => i.state === state);
    if (!list.length) continue;
    if (state === 'pass') {
      say(`\n${title} (${list.length}): ${list.map((i) => i.rule).join(', ')}`);
      continue;
    }
    say(`\n${title} (${list.length})`);
    for (const { rule, what, evidence: lines = [] } of list) {
      say(`  ${rule}: ${what}`);
      for (const line of lines.slice(0, evidence)) say(`      ${String(line).replaceAll('\n', ' ')}`);
      const rest = lines.length - evidence;
      if (rest > 0) say(`      and ${rest} more line${rest === 1 ? '' : 's'} (all with --json)`);
    }
  }
}

// ---------- requests ----------

const PRIVATE = new net.BlockList();
const PRIVATE_V4 = [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.168.0.0', 16],
];
for (const [from, bits] of PRIVATE_V4) PRIVATE.addSubnet(from, bits);
for (const [from, bits] of [
  ['::', 96],
  ['fc00::', 7],
  ['fe80::', 10],
  ['fec0::', 10],
  ['64:ff9b:1::', 48],
])
  PRIVATE.addSubnet(from, bits, 'ipv6');
// Networks without IPv4 write its addresses behind 64:ff9b::, and old tunnels behind 2002:, also those of the own network.
for (const [from, bits] of PRIVATE_V4) {
  PRIVATE.addSubnet(`64:ff9b::${from}`, 96 + bits, 'ipv6');
  const [a, b, c, d] = from.split('.').map((x) => Number(x).toString(16).padStart(2, '0'));
  PRIVATE.addSubnet(`2002:${a}${b}:${c}${d}::`, 16 + bits, 'ipv6');
}
export const isPrivate = (ip) =>
  PRIVATE.check(ip.replace(/^::ffff:(?=\d+\.)/i, ''), net.isIPv6(ip) && !/^::ffff:\d+\./i.test(ip) ? 'ipv6' : 'ipv4');

let privateAllowed = false;
/** A page on the internet must not send this script into the user's own network. Only an address the user typed may be there. */
export async function trustStart(url) {
  const host = new URL(url).hostname.replace(/^\[|\]$/g, '');
  const ips = net.isIP(host)
    ? [host]
    : await new Promise((ok) => lookup(host, { all: true }, (error, list) => ok(error ? [] : list.map((x) => x.address))));
  privateAllowed = ips.some(isPrivate);
}
function guardedLookup(host, options, done) {
  lookup(host, options, (error, address, family) => {
    const list = Array.isArray(address) ? address.map((a) => a.address) : [address];
    if (!error && !privateAllowed && list.some(isPrivate)) return done(new Error(`${host} is an address in a private network`));
    done(error, address, family);
  });
}

const UNPACK = { gzip: zlib.createGunzip, 'x-gzip': zlib.createGunzip, br: zlib.createBrotliDecompress, deflate: zlib.createInflate };
const MAX_BYTES = 60_000_000;

/**
 * One request, redirects not followed. Resolves always: a failure is in `error`. Sends no Accept-Language, like Googlebot.
 * Node's own `fetch` would send `accept-language: *`, which some sites answer with another language.
 * `standIn: { real, copy }` asks the copy of a site and speaks of the real one, so that a test build reads like the live site.
 */
export function get(target, { agent = USER_AGENT, headers = {}, timeout = 20_000, max = MAX_BYTES, method = 'GET', standIn } = {}) {
  const url = new URL(target);
  if (url.origin === standIn?.real)
    return get(standIn.copy + url.href.slice(url.origin.length), { agent, headers, timeout, max, method }).then((a) => ({
      ...a,
      url: url.href,
    }));
  const host = url.hostname.replace(/^\[|\]$/g, '');
  return new Promise((resolve) => {
    const result = { url: url.href, status: 0, headers: {}, robotsTags: [], body: Buffer.alloc(0), error: null };
    const finish = (error) => {
      clearTimeout(timer);
      if (error) result.error = error.message || String(error);
      request.destroy();
      resolve(result);
    };
    if (!/^https?:$/.test(url.protocol)) return resolve({ ...result, error: `${url.protocol} is no address of a web page` });
    if (net.isIP(host) && isPrivate(host) && !privateAllowed)
      return resolve({ ...result, error: `${host} is an address in a private network` });
    const request = (url.protocol === 'https:' ? https : http).request(url, {
      method,
      headers: {
        'user-agent': agent,
        accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'accept-encoding': 'gzip, br',
        ...headers,
      },
      lookup: guardedLookup,
      agent: false,
    });
    const timer = setTimeout(() => finish(new Error(`no complete answer in ${timeout / 1000} s`)), timeout);
    request.on('error', finish);
    request.on('response', (response) => {
      result.status = response.statusCode;
      result.headers = response.headers;
      for (let i = 0; i < response.rawHeaders.length; i += 2)
        if (/^x-robots-tag$/i.test(response.rawHeaders[i])) result.robotsTags.push(response.rawHeaders[i + 1]);
      // A redirect may name a packing and send nothing.
      const make =
        response.statusCode < 300 || response.statusCode > 399
          ? UNPACK[String(response.headers['content-encoding'] ?? '').toLowerCase()]
          : null;
      const stream = make ? response.pipe(make()) : response;
      const chunks = [];
      let size = 0;
      stream.on('data', (chunk) => {
        chunks.push(chunk);
        if ((size += chunk.length) > max) finish(new Error(`more than ${max} bytes`));
      });
      stream.on('error', finish);
      response.on('error', finish);
      stream.on('end', () => {
        result.body = Buffer.concat(chunks);
        finish();
      });
    });
    request.end();
  });
}

/** An address on the copy of a site, written as on the real one. */
export const onReal = (url, standIn) =>
  standIn && url?.startsWith(`${standIn.copy}/`) ? standIn.real + url.slice(standIn.copy.length) : url;

/** Where a redirect leads, or null. Node reads headers as Latin-1, and many servers send the letters of other scripts as UTF-8. */
export function redirectOf({ status, headers }, url, { standIn } = {}) {
  if (status < 300 || status > 399 || !headers.location) return null;
  const bytes = Buffer.from(headers.location, 'latin1');
  return onReal(address(isUtf8(bytes) ? bytes.toString('utf8') : headers.location, url), standIn);
}

/** Follows redirects like Googlebot: up to 10. `hops` holds every answer on the way, `endless` says that they never end. */
export async function follow(target, options = {}) {
  const hops = [];
  let url = target;
  for (;;) {
    const answer = await get(url, options);
    const to = redirectOf(answer, url, options);
    if (!to) return { ...answer, hops };
    hops.push({ url, status: answer.status, to });
    if (hops.length > 10 || hops.some((h) => h.url === to))
      return { ...answer, hops, endless: true, error: hops.length > 10 ? 'more than 10 redirects' : 'redirects in a circle' };
    url = to;
  }
}

/** The text of an answer in the character set of its first bytes, or else in the one that it names. */
export function textOf({ body, headers }) {
  const mark = body.subarray(0, 2).toString('hex');
  const name =
    { fffe: 'utf-16le', feff: 'utf-16be', efbb: 'utf-8' }[mark] ??
    /charset=["']?([\w-]+)/i.exec(headers['content-type'] ?? '')?.[1] ??
    /<meta[^>]+charset=["']?([\w-]+)/i.exec(body.subarray(0, 2048).toString('latin1'))?.[1];
  try {
    return new TextDecoder(name ?? 'utf-8').decode(body);
  } catch {
    return body.toString('utf8');
  }
}

const CHALLENGE =
  /just a moment\.\.\.|cf-challenge|challenge-platform|attention required! \| cloudflare|captcha-delivery|px-captcha|_incapsula_|awswaf/i;
/** A firewall page is not the page. Everything that is read from it would be wrong. */
export function blockedBy({ status, headers, body }) {
  if (headers['cf-mitigated'] === 'challenge') return 'a Cloudflare challenge';
  if (headers['x-amzn-waf-action']) return 'a firewall challenge';
  if (status === 202) return 'a page that is not ready (202), mostly a check for bots';
  if ([401, 403, 429, 503].includes(status) && CHALLENGE.test(body.subarray(0, 60_000).toString('latin1'))) return 'a firewall challenge';
  if (status === 401) return 'a log-in (401)';
  if (status === 403) return 'a refusal (403)';
  if (status === 429) return 'a rate limit (429)';
  return null;
}

export const isHtml = (answer) =>
  /html/i.test(answer.headers['content-type'] ?? '') || /^\s*(<!doctype html|<html)/i.test(answer.body.subarray(0, 300).toString('latin1'));

// ---------- HTML ----------

const NAMED = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '\u2013',
  mdash: '\u2014',
  euro: '€',
  pound: '£',
  copy: '©',
  reg: '®',
  hellip: '…',
  rsquo: '’',
  lsquo: '‘',
  rdquo: '”',
  ldquo: '“',
  middot: '·',
  bull: '•',
};
export const decode = (text) =>
  text.replace(/&(?:#x([\da-f]{1,6})|#(\d{1,7})|([a-z]+));/gi, (all, hex, dec, name) => {
    if (name) return NAMED[name.toLowerCase()] ?? all;
    const code = hex ? parseInt(hex, 16) : Number(dec);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : all;
  });
export const oneLine = (text) => decode(text).replace(/\s+/g, ' ').trim();
/** Spaces or commas may stand between the words: rel="nofollow,ugc". */
const relOf = (a) => (a.rel ?? '').toLowerCase().split(/[\s,]+/);

const RAW = new Set(['script', 'style', 'textarea', 'title', 'noscript', 'iframe', 'noembed', 'noframes', 'xmp']);
const IN_HEAD = new Set(['title', 'meta', 'link', 'script', 'style', 'base', 'noscript', 'template', 'basefont', 'bgsound', 'noframes']);
const TAG_NAME = /<(\/?)([a-z][^\s/>]*)/iy;
const TAG_PART = /[\s/]*(?:(>)|([^\s/>][^\s/>=]*)(\s*=\s*)?)/y;
const BARE_VALUE = /[^\s>]*/y;
const readAt = (pattern, text, at) => {
  pattern.lastIndex = at;
  return pattern.exec(text);
};

/**
 * One tag, read like a browser does: a quote mark opens a value only directly after `=`, so `alt="Pan 15" wide"` ends where the tag ends.
 * Undefined when no tag starts here, null when the file ends inside the tag.
 */
function readTag(html, start) {
  const open = readAt(TAG_NAME, html, start);
  if (!open) return undefined;
  const attributes = {};
  let at = TAG_NAME.lastIndex;
  for (;;) {
    const part = readAt(TAG_PART, html, at);
    if (!part) return null;
    at = TAG_PART.lastIndex;
    const [all, end, name, equals] = part;
    if (end) return { name: open[2].toLowerCase(), closing: Boolean(open[1]), attributes, closed: all.includes('/'), end: at };
    let value = '';
    if (equals && /["']/.test(html[at])) {
      const close = html.indexOf(html[at], at + 1);
      if (close < 0) return null;
      value = html.slice(at + 1, close);
      at = close + 1;
    } else if (equals) {
      [value] = readAt(BARE_VALUE, html, at);
      at = BARE_VALUE.lastIndex;
    }
    attributes[name.toLowerCase()] ??= decode(value);
  }
}

/** Calls `onTag`, `onText` for one document, with the place in the text. Comments are left out. */
function walk(html, onTag, onText) {
  let at = 0;
  while (at < html.length) {
    const open = html.indexOf('<', at);
    if (open < 0) return onText(html.slice(at), at);
    if (open > at) onText(html.slice(at, open), at);
    if (html.startsWith('<!--', open)) {
      const end = html.indexOf('-->', open + 4);
      at = end < 0 ? html.length : end + 3;
      continue;
    }
    if (html[open + 1] === '!' || html[open + 1] === '?') {
      const end = html.indexOf('>', open);
      at = end < 0 ? html.length : end + 1;
      continue;
    }
    const tag = readTag(html, open);
    if (tag === null) return;
    if (!tag) {
      onText('<', open);
      at = open + 1;
      continue;
    }
    at = tag.end;
    const { name } = tag;
    const raw = !tag.closing && RAW.has(name) && !(name === 'title' && onTag.insideSvg());
    let inner = '';
    if (raw) {
      const close = new RegExp(`</${name}[\\s/>]`, 'gi');
      close.lastIndex = at;
      const end = close.exec(html);
      inner = html.slice(at, end ? end.index : html.length);
      at = end ? html.indexOf('>', end.index) + 1 || html.length : html.length;
    }
    onTag(tag, inner, open);
  }
}

/**
 * What a search engine can read in one HTML file. It follows the rule of browsers for where `<head>` ends:
 * at `</head>`, or at the first tag or text that may not stand in it.
 */
export function readHtml(html) {
  const doc = {
    lang: null,
    base: null,
    titles: [],
    metas: [],
    links: [],
    anchors: [],
    fakeLinks: [],
    headings: [],
    jsonld: [],
    images: [],
    files: [],
    scripts: 0,
    headEndedBy: null,
    text: '',
  };
  let place = 'before'; // before, head, after (between head and body), body
  let svg = 0;
  let template = 0;
  let anchor = null;
  let heading = null;
  const text = [];
  const endHead = (reason, at) => {
    if (place === 'body') return;
    if (place === 'head' && reason) doc.headEndedBy = { by: reason, at };
    place = 'body';
  };
  const onText = (part, at) => {
    if (template) return;
    if (place !== 'body') {
      if (!/[^ \t\n\f\r]/.test(part)) return;
      const words = oneLine(part).slice(0, 40);
      endHead(
        words
          ? `the text "${words}"`
          : `an invisible character (U+${part.trim().codePointAt(0)?.toString(16).toUpperCase().padStart(4, '0') ?? 'FEFF'})`,
        at,
      );
    }
    if (svg) return;
    text.push(part);
    if (anchor) anchor.text += part;
    if (heading) heading.text += part;
  };
  const onTag = ({ name, closing, closed, attributes: a }, inner, at) => {
    if (name === 'template') return void (template = Math.max(0, template + (closing ? -1 : 1)));
    if (template) return;
    if (name === 'svg') svg = Math.max(0, svg + (closing ? -1 : closed ? 0 : 1));
    if (closing) {
      if (name === 'head') place = 'after';
      if (name === 'a') anchor = null;
      if (/^h[1-6]$/.test(name)) heading = null;
      if (/^(p|div|li|h[1-6]|td|th|tr|section|article|ul|ol|dt|dd|br)$/.test(name)) text.push(' ');
      return;
    }
    if (name === 'html') return void (doc.lang ??= a.lang ?? null);
    if (name === 'head') return void (place = place === 'before' ? 'head' : place);
    if (name === 'body') return endHead(null, at);
    if (place === 'before') place = 'head';
    if (place !== 'body' && !IN_HEAD.has(name)) endHead(`<${name}>`, at);
    const where = place === 'body' ? 'body' : 'head';
    if (/^(p|div|li|h[1-6]|td|th|tr|section|article|ul|ol|dt|dd|br)$/.test(name)) text.push(' ');
    if (name === 'base') doc.base ??= a.href ?? null;
    else if (name === 'title' && !svg) doc.titles.push({ text: oneLine(inner), where, at });
    else if (name === 'meta')
      doc.metas.push({
        name: (a.name ?? '').toLowerCase(),
        property: (a.property ?? '').toLowerCase(),
        equiv: (a['http-equiv'] ?? '').toLowerCase(),
        content: a.content ?? '',
        where,
        at,
      });
    else if (name === 'link')
      doc.links.push({
        rel: relOf(a),
        href: a.href ?? '',
        hreflang: a.hreflang ?? null,
        media: a.media ?? null,
        type: a.type ?? null,
        where,
        at,
      });
    else if (name === 'script') {
      if (/ld\+json/i.test(a.type ?? '')) doc.jsonld.push({ text: inner, at });
      else {
        doc.scripts += 1;
        if (a.src) doc.files.push(a.src);
      }
    } else if (name === 'img') {
      doc.images.push(a.src ?? '');
      if (anchor) anchor.text += ` ${a.alt ?? ''} `;
    } else if (/^h[1-6]$/.test(name)) doc.headings.push((heading = { level: Number(name[1]), text: '', at }));
    else if (name === 'a') {
      anchor = { href: a.href ?? null, rel: relOf(a), text: '', at };
      doc.anchors.push(anchor);
    } else if (a.role === 'link' || (/^(span|div|li|button)$/.test(name) && /location|navigate|router|href/i.test(a.onclick ?? '')))
      doc.fakeLinks.push({ tag: name, at });
  };
  onTag.insideSvg = () => svg > 0;
  walk(html, onTag, onText);
  for (const h of doc.headings) h.text = oneLine(h.text);
  for (const a of doc.anchors) a.text = oneLine(a.text);
  doc.text = oneLine(text.join(''));
  return doc;
}

const segmenter = new Intl.Segmenter('en', { granularity: 'word' });
/** Counts words in any script, also in those without spaces. Stops at 5,000. */
const MAIN = /<main[\s>][\s\S]*<\/main>/i;
/** The words of the main part, without what every page shares. */
export const mainText = (html, doc) =>
  MAIN.test(html)
    ? html
        .match(MAIN)[0]
        .replace(/<(script|style|nav|footer|header)[\s>][\s\S]*?<\/\1>/gi, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
    : doc.text;

/** The words of a text, each once and without numbers. */
export const wordSet = (text) => new Set(text.toLowerCase().match(/\p{L}{2,}/gu) ?? []);
/** Do two texts say the same? A menu in another language or a new date may differ. */
export function sameText(a, b) {
  const [x, y] = [wordSet(a), wordSet(b)];
  const both = [...x].filter((w) => y.has(w)).length;
  return both >= 0.8 * (x.size + y.size - both);
}

export function countWords(text) {
  let n = 0;
  for (const part of segmenter.segment(text.slice(0, 40_000))) if (part.isWordLike) n += 1;
  return n;
}

/** Bytes of UTF-8 before a place in the text. */
export const bytesBefore = (html, at) => Buffer.byteLength(html.slice(0, at));

// ---------- robots rules of a page ----------

const BOT_NAME = /^(robots|googlebot(-(news|image|video))?|bingbot|applebot|otherbot|yandex|slurp)$/i;
const VALUED = /^(max-snippet|max-image-preview|max-video-preview|unavailable_after|ai-grounding|ai-training)$/i;

/** `[{ bot, rule, from }]` of all robots meta tags and X-Robots-Tag headers. A meta tag in the body counts too. */
export function robotsRules(doc, robotsTags = []) {
  const rules = [];
  const split = (first, content, from) => {
    let bot = first;
    // A date in unavailable_after may hold commas, so only known words start a new rule.
    for (const part of content.split(/,(?!\s*\d)/)) {
      // A proxy may join two headers in one line: "noarchive, googlebot: noindex".
      const [, name, rest] = /^\s*([\w-]+)\s*:(.*)$/s.exec(part) ?? [];
      if (name && BOT_NAME.test(name)) bot = name.toLowerCase();
      const rule = (name && BOT_NAME.test(name) ? rest : part).trim().toLowerCase();
      if (rule) rules.push({ bot, rule: rule.replace(/\s*:\s*/, ':'), from });
    }
  };
  for (const m of doc.metas)
    if (BOT_NAME.test(m.name)) split(m.name, m.content, `<meta name="${m.name}" content="${m.content}"> in the ${m.where}`);
  for (const tag of robotsTags) {
    const [, first, rest] = /^\s*([\w-]+)\s*:\s*(.*)$/s.exec(tag) ?? [];
    if (first && !VALUED.test(first)) split(first.toLowerCase(), rest, `X-Robots-Tag: ${tag} (HTTP header)`);
    else split('robots', tag, `X-Robots-Tag: ${tag} (HTTP header)`);
  }
  return rules;
}
/** The rules for one bot: its own and those for everybody. The strictest counts. */
export const rulesFor = (rules, bot) => rules.filter((r) => r.bot === 'robots' || r.bot === bot);
export const isNoindex = (rules, bot = 'googlebot') => rulesFor(rules, bot).find((r) => r.rule === 'noindex' || r.rule === 'none');

// ---------- robots.txt ----------

const DISALLOW = /^(disallow|dissallow|dissalow|disalow|diasllow|disallaw)$/i;
const AGENT = /^(user-agent|useragent|user agent)$/i;

export function parseRobots(text) {
  const groups = [];
  const sitemaps = [];
  const other = [];
  let group = null;
  let open = false;
  // Google reads the first 500 KiB.
  for (const [i, line] of text
    .slice(0, 512_000)
    .replace(/^\uFEFF/, '')
    .split(/\r\n|\r|\n/)
    .entries()) {
    const [, key, value] = /^\s*([^:#]+?)\s*:\s*([^#]*)/.exec(line) ?? [];
    if (!key) {
      if (line.replace(/#.*/, '').trim()) other.push({ line: i + 1, text: line.trim() });
      continue;
    }
    if (AGENT.test(key)) {
      if (!open) groups.push((group = { agents: [], rules: [], line: i + 1 }));
      open = true;
      group.agents.push(value.trim());
    } else if (DISALLOW.test(key) || /^allow$/i.test(key)) {
      open = false;
      if (group && value.trim()) group.rules.push({ allow: /^allow$/i.test(key), path: value.trim(), line: i + 1 });
    } else if (/^sitemap$/i.test(key)) sitemaps.push(value.trim());
    else other.push({ line: i + 1, key: key.toLowerCase(), value: value.trim(), text: line.trim(), agents: group?.agents });
  }
  return { groups, sitemaps, other };
}

const token = (agent) => (agent.trim() === '*' ? '*' : (/^[a-z_-]+/i.exec(agent.trim().replace(/^__/, '__'))?.[0] ?? agent).toLowerCase());
/** Same letters for the same address: percent signs in upper case, other scripts encoded. */
const normal = (path) =>
  path
    .replace(/[^\x21-\x7e]/gu, (c) => encodeURIComponent(c))
    .replace(/%([\da-f]{2})/gi, (all, hex) => {
      const c = String.fromCharCode(parseInt(hex, 16));
      return /[\w.~-]/.test(c) ? c : all.toUpperCase();
    });

function matches(pattern, path) {
  const end = pattern.endsWith('$');
  const parts = (end ? pattern.slice(0, -1) : pattern).split('*');
  if (!path.startsWith(parts[0])) return false;
  let at = parts[0].length;
  for (const [i, part] of parts.slice(1).entries()) {
    const last = end && i === parts.length - 2;
    const found = last ? (path.length - part.length >= at && path.endsWith(part) ? path.length - part.length : -1) : path.indexOf(part, at);
    if (found < 0) return false;
    at = found + part.length;
  }
  return !end || at === path.length;
}

/** The rules that a bot follows: all groups with its name, or with a name it falls back to, or `*`. */
export function groupFor(robots, names) {
  for (const name of [names].flat()) {
    const found = robots.groups.filter((g) => g.agents.some((a) => token(a) === name.toLowerCase()));
    if (found.length) return { name, rules: found.flatMap((g) => g.rules), lines: found.map((g) => g.line) };
  }
  return null;
}

/** RFC 9309 and Google: the longest path wins, and `Allow` wins a tie. */
export function mayFetch(robots, names, url) {
  const { pathname, search } = new URL(url);
  const path = normal(pathname + search);
  if (pathname === '/robots.txt') return { allowed: true };
  let best = null;
  for (const rule of groupFor(robots, [...[names].flat(), '*'])?.rules ?? []) {
    const pattern = normal(rule.path);
    if (matches(pattern, path) && (!best || pattern.length > best.size || (pattern.length === best.size && rule.allow)))
      best = { ...rule, size: pattern.length };
  }
  return { allowed: best?.allow ?? true, rule: best };
}

/** Reads /robots.txt the way Google treats its answers. `state`: rules, none, down, unknown. */
export async function loadRobots(origin, options) {
  const answer = await follow(new URL('/robots.txt', origin).href, options);
  const text = answer.error ? '' : textOf(answer);
  const base = { answer, text, robots: parseRobots('') };
  if (answer.error) return { ...base, state: 'unknown', why: answer.error };
  const wall = blockedBy(answer);
  if (wall && answer.status !== 429 && CHALLENGE.test(text)) return { ...base, state: 'unknown', why: wall };
  if (answer.status === 429 || answer.status >= 500) return { ...base, state: 'down', why: `it answers ${answer.status}` };
  if (answer.status >= 400) return { ...base, state: 'none', why: `it answers ${answer.status}, so everything may be read` };
  if (isHtml(answer) && !/^\s*(user-agent|sitemap)\s*:/im.test(text))
    return { ...base, state: 'html', why: 'the address gives an HTML page' };
  return { ...base, state: 'rules', robots: parseRobots(text) };
}

// ---------- sitemaps ----------

/** Google takes RSS 2.0 and Atom 1.0 as a sitemap. */
function feedEntries(xml) {
  if (/<rss[\s>]/.test(xml))
    return [...xml.matchAll(/<item[\s>][\s\S]*?<link>\s*(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?\s*<\/link>/g)].map(([, loc]) => ({
      loc: decode(loc).trim(),
    }));
  if (/<feed[\s>]/.test(xml))
    return [...xml.matchAll(/<entry[\s>][\s\S]*?<\/entry>/g)].flatMap(([entry]) => {
      const link = [...entry.matchAll(/<link\s([^>]*)>/g)].map(([, part]) => part).find((part) => !/rel=["'](?!alternate)/.test(part));
      const loc = link && /href=["']([^"']+)/.exec(link)?.[1];
      return loc ? [{ loc: decode(loc) }] : [];
    });
  return null;
}

export function parseSitemap(text) {
  const xml = text.replace(/<!--[\s\S]*?-->/g, '');
  const problems = [];
  const feed = feedEntries(xml);
  if (feed) return { kind: 'feed', entries: feed, problems };
  const kind = /<(?:\w+:)?sitemapindex[\s/>]/.test(xml) ? 'index' : /<(?:\w+:)?urlset[\s/>]/.test(xml) ? 'urls' : null;
  if (!kind) {
    const lines = xml.split(/\s+/).filter(Boolean);
    return lines.length && lines.every((l) => /^https?:\/\//.test(l))
      ? { kind: 'text', entries: lines.map((loc) => ({ loc })), problems }
      : { kind: null, entries: [], problems };
  }
  // A list without entries may be one tag that closes itself: a news sitemap on a quiet day.
  const root = `(?:\\w+:)?${kind === 'index' ? 'sitemapindex' : 'urlset'}`;
  if (!new RegExp(`(?:</${root}>|<${root}(?:\\s[^>]*)?/>)\\s*$`).test(xml)) problems.push('the file ends before its last tag');
  const bare = xml.replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, '').match(/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[\da-f]+);)[^\s<]{0,30}/i);
  if (bare) problems.push(`a & that is not written as &amp; breaks the whole file: "${bare[0]}"`);
  const field = (part, name) => {
    const value = new RegExp(`<(?:\\w+:)?${name}[^>]*>([\\s\\S]*?)</(?:\\w+:)?${name}>`).exec(part)?.[1];
    return value === undefined ? undefined : decode(value.replace(/^\s*<!\[CDATA\[|\]\]>\s*$/g, '')).trim();
  };
  const entries = [...xml.matchAll(/<((?:\w+:)?(?:url|sitemap))>([\s\S]*?)<\/\1>/g)].map(([, , part]) => ({
    loc: field(part.replace(/<image:image>[\s\S]*?<\/image:image>|<video:video>[\s\S]*?<\/video:video>/g, ''), 'loc') ?? '',
    lastmod: field(part, 'lastmod'),
  }));
  return { kind, entries, problems };
}

/** All addresses of a sitemap and of the files that an index names. */
export async function loadSitemaps(starts, options = {}) {
  const files = [];
  const entries = new Map();
  const queue = starts.map((url) => ({ url, from: null }));
  const seen = new Set();
  while (queue.length && files.length < 60) {
    const { url, from } = queue.shift();
    if (seen.has(url)) continue;
    seen.add(url);
    const answer = await follow(url, options);
    let body = answer.body;
    let damaged = false;
    try {
      if (body[0] === 0x1f && body[1] === 0x8b) body = zlib.gunzipSync(body, { maxOutputLength: MAX_BYTES });
    } catch {
      damaged = true;
    }
    const text = answer.error ? '' : textOf({ ...answer, body });
    const parsed =
      answer.status === 200 && !answer.error && !damaged
        ? parseSitemap(text)
        : { kind: null, entries: [], problems: damaged ? ['the packed file cannot be unpacked'] : [] };
    files.push({
      url,
      from,
      status: answer.status,
      error: answer.error ?? (answer.status !== 200 && blockedBy(answer)),
      bytes: body.length,
      ...parsed,
      early: /^\s+<\?xml/.test(text),
      entries: parsed.entries.length,
      lastmods: parsed.entries.map((e) => e.lastmod),
    });
    for (const entry of parsed.entries) {
      const loc = address(entry.loc);
      if (parsed.kind === 'index') {
        if (loc) queue.push({ url: loc, from: url });
      } else if (loc) entries.set(loc, { ...entry, file: url });
      else files.at(-1).problems.push(`"${entry.loc}" is not a full address`);
    }
  }
  return { files, entries, complete: !queue.length };
}

// ---------- languages ----------

const LANGUAGES = new Set(
  'aa ab ae af ak am an ar as av ay az ba be bg bh bi bm bn bo br bs ca ce ch co cr cs cu cv cy da de dv dz ee el en eo es et eu fa ff fi fj fo fr fy ga gd gl gn gu gv ha he hi ho hr ht hu hy hz ia id ie ig ii ik io is it iu iw ja jv ka kg ki kj kk kl km kn ko kr ks ku kv kw ky la lb lg li ln lo lt lu lv mg mh mi mk ml mn mr ms mt my na nb nd ne ng nl nn no nr nv ny oc oj om or os pa pi pl ps pt qu rm rn ro ru rw sa sc sd se sg si sk sl sm sn so sq sr ss st su sv sw ta te tg th ti tk tl tn to tr ts tt tw ty ug uk ur uz ve vi vo wa wo xh yi yo za zh zu'.split(
    ' ',
  ),
);
const REGIONS = new Set(
  'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'.split(
    ' ',
  ),
);

/** Says what is wrong with an hreflang value, or nothing when Google supports it. */
export function hreflangProblem(value) {
  if (/^x-default$/i.test(value)) return null;
  const [language, ...rest] = value.split('-');
  if (!LANGUAGES.has(language.toLowerCase()))
    return REGIONS.has(language.toUpperCase()) && !rest.length
      ? 'is a country, a language must come first'
      : `starts with "${language}", which is no two-letter language code`;
  for (const part of rest) {
    if (/^[a-z]{4}$/i.test(part)) continue;
    if (/^uk$/i.test(part)) return 'uses UK, the code of the United Kingdom is GB';
    if (!REGIONS.has(part.toUpperCase())) return `ends with "${part}", which is no country code`;
  }
  return null;
}

// ---------- hosts that are not the real site ----------

/**
 * A build on localhost or a preview host names the live site in its canonicals. Then its pages are read as if they stood there.
 * Returns `{ real, copy }`, or undefined when the page speaks for itself.
 */
export function standInOf(pageUrl, canonical) {
  if (!canonical || !URL.canParse(canonical)) return undefined;
  const [real, copy] = [new URL(canonical).origin, new URL(pageUrl).origin];
  return real !== copy && !isLocal(canonical) && !leftover(canonical, pageUrl) && (isLocal(pageUrl) || leftover(pageUrl, canonical))
    ? { real, copy }
    : undefined;
}

const TEST_HOSTS =
  /(^|\.)(localhost|example\.(com|org|net)|vercel\.app|netlify\.app|pages\.dev|workers\.dev|webflow\.io|framer\.(website|app)|herokuapp\.com|ngrok(-free)?\.app|myshopify\.com|wixsite\.com|web\.app|onrender\.com|sveltekit-prerender)$|^127\.|^0\.0\.0\.0$/i;
const OWN_COMPUTER = /(^|\.)localhost$|^(0|10|127)\.|^192\.168\.|^172\.(1[6-9]|2\d|3[01])\.|^\[(::1|f[cd]|fe80)/i;
/** True for an address that nobody else can open. */
export const isLocal = (url) => OWN_COMPUTER.test(URL.parse(url)?.hostname ?? '');
const TEST_LABEL = /^(staging|stage|preview|dev|test|local)$|^(staging|preview|dev)-|-(staging|preview|dev)$/i;
const bare = (host) => host.replace(/^www\./, '');
/** True when `url` is on a test or preview host and the page itself is not on that host. */
export function leftover(url, pageUrl) {
  const host = URL.parse(url)?.hostname;
  if (!host || bare(host) === bare(new URL(pageUrl).hostname)) return false;
  return (
    isLocal(url) ||
    TEST_HOSTS.test(host) ||
    host
      .split('.')
      .slice(0, -2)
      .some((label) => TEST_LABEL.test(label))
  );
}

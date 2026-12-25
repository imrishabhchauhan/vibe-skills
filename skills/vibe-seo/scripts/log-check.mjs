#!/usr/bin/env node
// Reads a server log: which search and AI bots really came, which only used their names, what they were answered,
// and which addresses are asked for without end.
import dns from 'node:dns/promises';
import fs from 'node:fs';
import net from 'node:net';
import readline from 'node:readline';
import zlib from 'node:zlib';
import { get, isPrivate, printReport, readText, report, runMain, safeText, say, usageError } from './lib.mjs';
import { groupBy, num, share, TRACKING } from './lib-tables.mjs';

const USAGE = `Usage: node log-check.mjs <log> [more logs] [options]
  <log>              access log of nginx or Apache (combined), of CloudFront, of an AWS load balancer, or one JSON object a line
                     (Cloudflare, Vercel, Caddy and others). Packed with gzip is fine
  --addresses <file> your own list for the bots in it, instead of the published one: {"Googlebot": ["66.249.64.0/19"]}
  --json             print JSON

A name in a log is only a claim. The script compares each address with the list that the company publishes.
It prints no address of a visitor. Exit code: 0 read, 2 could not tell.`;

const GOOGLE = 'https://developers.google.com/static/crawling/ipranges/';
/** Name in the log, what it does, and the published addresses. All lists have the same form. Read on 24 December 2026. */
const BOTS = [
  ['Googlebot', 'search', /Googlebot/i, [`${GOOGLE}common-crawlers.json`]],
  ['bingbot', 'search', /bingbot/i, ['https://www.bing.com/toolbox/bingbot.json']],
  ['Applebot', 'search', /Applebot/i, ['https://search.developer.apple.com/applebot.json']],
  ['OAI-SearchBot', 'search', /OAI-SearchBot/i, ['https://openai.com/searchbot.json']],
  ['Claude-SearchBot', 'search', /Claude-SearchBot/i, ['https://claude.com/crawling/bots.json']],
  ['PerplexityBot', 'search', /PerplexityBot/i, ['https://www.perplexity.ai/perplexitybot.json']],
  ['Amzn-SearchBot', 'search', /Amzn-SearchBot/i, ['https://amzndevresources.com/amazonbot/searchbot-ip-addresses.json']],
  ['MistralAI-Index', 'search', /MistralAI-Index/i, ['https://mistral.ai/mistralai-index-ips.json']],
  ['DuckAssistBot', 'search', /DuckAssistBot/i, ['https://duckduckgo.com/duckassistbot.json']],
  ['ChatGPT-User', 'person', /ChatGPT-User/i, ['https://openai.com/chatgpt-user.json']],
  ['Claude-User', 'person', /Claude-User/i, ['https://claude.com/crawling/bots.json']],
  ['Perplexity-User', 'person', /Perplexity-User/i, ['https://www.perplexity.ai/perplexity-user.json']],
  ['MistralAI-User', 'person', /MistralAI-User/i, ['https://mistral.ai/mistralai-user-ips.json']],
  ['Google-Agent', 'person', /Google-Agent/i, [`${GOOGLE}user-triggered-agents.json`]],
  ['GPTBot', 'training', /GPTBot/i, ['https://openai.com/gptbot.json']],
  ['ClaudeBot', 'training', /ClaudeBot/i, ['https://claude.com/crawling/bots.json']],
  ['CCBot', 'training', /CCBot/i, ['https://index.commoncrawl.org/ccbot.json']],
  ['Amazonbot', 'training', /Amazonbot/i, ['https://amzndevresources.com/amazonbot/amazonbot-ip-addresses.json']],
];
/**
 * These three also document a second proof: the name of the address, which must lead back to the same address.
 * Every rented machine of Google Cloud has a name under googleusercontent.com, so that one proves nothing.
 */
const HOST_NAMES = {
  Googlebot: /\.googlebot\.com$/,
  bingbot: /\.search\.msn\.com$/,
  Applebot: /\.applebot\.apple\.com$/,
};
const NEEDED = ['Googlebot', 'bingbot', 'OAI-SearchBot', 'Claude-SearchBot', 'PerplexityBot'];
const FROM_AI =
  /(^|[/.=])(chatgpt\.com|perplexity\.ai|claude\.ai|gemini\.google\.com|copilot\.microsoft\.com|chat\.deepseek\.com|grok\.com)/i;

// ---------- one line ----------

const COMBINED =
  /^(\S+) (\S+) .*?\[([^\]]+)\] "(?:[A-Z]+) (\S+)(?:[^"\\]|\\.)*" (\d{3}) (\S+)(?: "((?:[^"\\]|\\.)*)" "((?:[^"\\]|\\.)*)")?/;
const BALANCER = /^(?:https?|h2|grpcs?|wss?) (\S+) \S+ (\S+):\d+ \S+ \S+ \S+ \S+ (\d{3}) \S+ \S+ (\S+) "[A-Z]+ (\S+)[^"]*" "([^"]*)"/;
const FIELDS = {
  agent:
    /^(client_?request_?user_?agent|cs\(user-agent\)|(http_)?user_?-?agent|proxy\.user_?agent(\.0)?|request\.headers\.user-agent(\.0)?)$/i,
  status: /^(edge_?response_?status|sc-status|(http_)?status(_?code)?|response_?status|proxy\.status_?code)$/i,
  path: /^(client_?request_?(uri|path)|cs-uri-stem|(request_?)?(uri|url|path)|proxy\.path|request\.uri)$/i,
  query: /^(cs-uri-query|args|query_?string|client_?request_?query)$/i,
  request: /^request(_?line)?$/i,
  bytes: /^(edge_?response_?bytes|sc-bytes|sent_bytes|(body_)?bytes(_sent)?|response_?(size|bytes)|size)$/i,
  time: /^(edge_?start_?timestamp|date|time(stamp|_local|_iso8601)?|@timestamp|datetime|ts)$/i,
  referrer: /^(client_?request_?refer(r)?er|cs\(referer\)|(http_)?refer(r)?er|proxy\.referer|request\.headers\.refer(r)?er(\.0)?)$/i,
};
/** With everything after the question mark. */
const WHOLE = /^(client_?request_?uri|request_?uri|request\.uri)$/i;
/** The visitor as the CDN saw it, and the neighbor of the server: the visitor, or the CDN itself. */
const CLIENT = /^(client_?ip|c-ip|proxy\.client_?ip|request\.client_ip)$/i;
const NEIGHBOR = /^(remote_?(addr|ip|host)|ip|request\.remote_ip)$/i;
/** Headers with the address of the visitor. A CDN writes them, but a visitor who reaches the server directly can write them too. */
const NAMED = /^(request\.headers\.|http_)?(cf[-_]connecting[-_]ip|true[-_]client[-_]ip|x[-_]real[-_]ip)(\.0)?$/i;
const FORWARDED = /^(request\.headers\.|http_)?x[-_]forwarded[-_]for(\.0)?$/i;
const cleanIp = (text) =>
  String(text ?? '')
    .trim()
    .replace(/^\[([^\]]+)\](:\d+)?$/, '$1')
    .replace(/^::ffff:(?=\d+\.)/i, '')
    .replace(/^(\d+(?:\.\d+){3}):\d+$/, '$1');
const isOpen = (ip) => net.isIP(ip) > 0 && !isPrivate(ip);
/** `told` is another address that a header names beside the one the server saw. */
function addressOf(pairs) {
  const value = (re) => String(pairs.find(([k, v]) => re.test(k) && v)?.[1] ?? '');
  const [client, neighbor, named] = [CLIENT, NEIGHBOR, NAMED].map((re) => cleanIp(value(re)));
  const [last, earlier] = value(FORWARDED).split(',').map(cleanIp).filter(isOpen).reverse();
  const told = isOpen(named) ? named : last;
  // Without trusted proxies Caddy writes its neighbor into client_ip too.
  if (isOpen(client) && client !== neighbor) return { ip: client };
  if (isOpen(neighbor)) return { ip: neighbor, told: told === neighbor ? undefined : told };
  return told
    ? { ip: told, told: isOpen(named) ? undefined : earlier, forwarded: true }
    : { ip: [client, neighbor].find((ip) => net.isIP(ip)) ?? '' };
}
const flat = (x, before = '') =>
  Object.entries(x).flatMap(([k, v]) => (v && typeof v === 'object' ? flat(v, `${before}${k}.`) : [[before + k, v]]));

const MONTHS = 'JanFebMarAprMayJunJulAugSepOctNovDec';
function dayOf(text) {
  const own = /^(\d\d)\/([A-Z][a-z]{2})\/(\d{4})/.exec(text);
  if (own) return `${own[3]}-${String(MONTHS.indexOf(own[2]) / 3 + 1).padStart(2, '0')}-${own[1]}`;
  if (/^\d{4}-\d\d-\d\d/.test(text)) return text.slice(0, 10);
  // Seconds, or their thousandth or billionth part, since 1970.
  const n = Number(text);
  const date = new Date(n > 1e17 ? n / 1e6 : n > 1e14 ? n / 1e3 : n > 1e11 ? n : n * 1000);
  return n > 1e9 && !Number.isNaN(date.getTime()) ? date.toISOString().slice(0, 10) : null;
}

/** Reads a line in any of the known forms. Null when it is none. `head` holds the names of the columns of CloudFront. */
export function readLine(line, head) {
  let [ip, forwarded, told, time, path, status, referrer, agent, bytes] = [];
  const named = (pairs) => {
    const of = (name) => String(pairs.find(([k, v]) => FIELDS[name].test(k) && v !== null && v !== '-')?.[1] ?? '');
    [time, path, status, referrer, agent, bytes] = ['time', 'path', 'status', 'referrer', 'agent', 'bytes'].map(of);
    // The address as it was asked for. "args" can hold what the server itself put behind it (try_files ... /index.php?q=$uri).
    const whole = pairs.find(([k, v]) => WHOLE.test(k) && v && v !== '-')?.[1] ?? /^[A-Z]+ (\S+)/.exec(of('request'))?.[1];
    // Some logs hold the path twice, once without what stands after the question mark.
    const full = pairs.find(([k, v]) => FIELDS.path.test(k) && String(v).includes(whole ? `${whole}?` : '?'))?.[1];
    path = String(full ?? whole ?? path ?? '');
    const query = of('query');
    const byServer = whole && (pairs.some(([k]) => /^args$/i.test(k)) || query.includes(whole));
    if (path && query && !byServer && !path.includes('?')) path += `?${query}`;
    ({ ip, forwarded, told } = addressOf(pairs));
  };
  if (line.startsWith('{')) {
    try {
      named(flat(JSON.parse(line)));
    } catch {
      return null;
    }
  } else if (head) named(line.split('\t').map((value, i) => [head[i] ?? '', value]));
  else {
    // Apache can begin the line with X-Forwarded-For, a list with commas.
    const list = /^[^\s,]+(?:, ?[^\s,]+)+(?= )/.exec(line)?.[0];
    const m = COMBINED.exec(list ? `-${line.slice(list.length)}` : line);
    const b = m ? null : BALANCER.exec(line);
    if (m) {
      let second;
      [, ip, second, time, path, status, bytes, referrer = '', agent = ''] = m;
      // Apache can write the name of the site first.
      if (!net.isIP(cleanIp(ip)) && net.isIP(cleanIp(second))) ip = second;
      // The usual log of nginx ends with X-Forwarded-For.
      const last = /^ "([^"]*)"/.exec(line.slice(m[0].length))?.[1];
      ({ ip, forwarded, told } = addressOf([
        ['remote_addr', ip],
        ['x-forwarded-for', list ?? last],
      ]));
    } else if (b) [, time, ip, status, bytes, path, agent] = b;
    else return null;
  }
  if (!path || !/^\d{3}$/.test(status)) return null;
  try {
    agent = decodeURIComponent(agent);
  } catch {
    // A name with a lone percent sign stays as it is.
  }
  const url = URL.parse(path, 'http://log.invalid');
  return {
    ip: cleanIp(ip),
    forwarded: Boolean(forwarded),
    told,
    day: dayOf(time),
    path: url ? url.pathname + url.search : path,
    status: Number(status),
    referrer: referrer ?? '',
    agent: agent === '-' ? '' : agent,
    bytes: /^\d+$/.test(bytes ?? '') ? Number(bytes) : null,
  };
}

async function* linesOf(name) {
  const raw = fs.createReadStream(name);
  const input = /\.gz$/i.test(name) ? raw.pipe(zlib.createGunzip()) : raw;
  let head = null;
  let n = 0;
  for await (const line of readline.createInterface({ input, crlfDelay: Infinity })) {
    if (line.startsWith('#Fields:')) head = line.slice(8).trim().split(/\s+/);
    if (!line.trim() || line.startsWith('#')) continue;
    yield readLine(n++ ? line : line.replace(/^\uFEFF/, ''), head);
  }
}

// ---------- whose address is it ----------

function blockList(prefixes) {
  const list = new net.BlockList();
  for (const prefix of prefixes) {
    const [ip, bits] = prefix.split('/');
    const family = net.isIPv6(ip) ? 'ipv6' : 'ipv4';
    list.addSubnet(ip, Number(bits ?? (family === 'ipv6' ? 128 : 32)), family);
  }
  return list;
}
/** Behind Cloudflare the server sees one of these, and the header names the visitor. Null when a list did not load. */
async function cloudflare() {
  const lists = await Promise.all(
    ['v4', 'v6'].map((v) => get(`https://www.cloudflare.com/ips-${v}`, { timeout: 15_000 }).catch(() => null)),
  );
  const lines = lists.map((x) => (x?.status === 200 ? x.body.toString('utf8').trim().split(/\s+/) : [])).flat();
  return lines.length && lines.every((x) => /^[\da-f.:]+\/\d+$/i.test(x)) ? blockList(lines) : null;
}
async function published(urls) {
  const lists = await Promise.all(
    urls.map(async (url) => {
      try {
        const { body } = await get(url, { timeout: 15_000 });
        return JSON.parse(body.toString('utf8')).prefixes.map((p) => p.ipv4Prefix ?? p.ipv6Prefix);
      } catch {
        return null;
      }
    }),
  );
  return lists.some((x) => !x) ? null : blockList(lists.flat());
}

/** Bing's list, for example, leaves out some of its own addresses. Gives "real", "false", or "open" when nobody answered. */
async function provenByName(bot, ips, names = new dns.Resolver({ timeout: 3000, tries: 1 })) {
  const own = HOST_NAMES[bot];
  if (!own) return new Map();
  const answers = await Promise.all(
    ips.map(async (ip, i) => {
      if (i >= 200) return [ip, 'open'];
      try {
        const name = (await names.reverse(ip)).find((x) => own.test(x));
        return [ip, name && (await (net.isIPv6(ip) ? names.resolve6(name) : names.resolve4(name))).includes(ip) ? 'real' : 'false'];
      } catch (error) {
        return [ip, /ENOTFOUND|ENODATA/.test(error.message) ? 'false' : 'open'];
      }
    }),
  );
  return new Map(answers);
}

// ---------- addresses without end ----------

const SAYS_BOT = /bot|crawl|spider|slurp|externalagent/i;
/** Of the browser or the build, not of a person who chooses something. */
const TECHNICAL = /^(_rsc|v|ver)$/;
const MOST_ADDRESSES = 1_000_000;
const size = (n) =>
  n >= 1e9 ? `${(n / 1e9).toFixed(1)} GB` : n >= 1e6 ? `${num(Math.round(n / 1e6))} MB` : `${num(Math.round(n / 1e3))} KB`;

/** `/finder?*`, `/jobs/*`, `/jobs/*?*`: one line for all addresses of a kind, and what stands after the question mark. */
function patternOf(path) {
  const at = path.indexOf('?');
  const name = at < 0 ? path : path.slice(0, at);
  const chosen = at < 0 ? [] : [...new URLSearchParams(path.slice(at + 1))].filter(([key]) => !TRACKING.test(key) && !TECHNICAL.test(key));
  const [first, ...deeper] = name.split('/').filter(Boolean);
  return {
    pattern: `/${first ?? ''}${deeper.length ? '/*' : ''}${chosen.length ? '?*' : ''}`,
    address: chosen.length ? `${name}?${new URLSearchParams(chosen)}` : null,
  };
}
/** 53 bits of the address: a month of a busy log fits in memory, and no address of a page is kept. */
function shortOf(text) {
  let [a, b] = [0xdeadbeef, 0x41c6ce57];
  for (let i = 0; i < text.length; i++) {
    a = Math.imul(a ^ text.charCodeAt(i), 2654435761);
    b = Math.imul(b ^ text.charCodeAt(i), 1597334677);
  }
  return (b >>> 11) * 2 ** 32 + (a >>> 0);
}

function countPatterns() {
  const patterns = new Map();
  let kept = 0;
  return {
    add({ path, bytes, agent }) {
      const { pattern, address } = patternOf(path);
      const known = patterns.get(pattern) ?? { n: 0, bytes: 0, bots: 0, seen: new Map() };
      patterns.set(pattern, known);
      known.n += 1;
      known.bytes += bytes ?? 0;
      if (SAYS_BOT.test(agent)) known.bots += 1;
      if (!address) return;
      const key = shortOf(address);
      if (known.seen.has(key)) known.seen.set(key, known.seen.get(key) + 1);
      else if (kept < MOST_ADDRESSES) {
        known.seen.set(key, 1);
        kept += 1;
      }
    },
    judge(r, lines) {
      const list = [...patterns].map(([pattern, x]) => ({ pattern, ...x, once: [...x.seen.values()].filter((n) => n === 1).length }));
      const bytes = list.reduce((sum, x) => sum + x.bytes, 0);
      const cost = (x) => (bytes ? `, ${size(x.bytes)} (${share(x.bytes / bytes)} of all data)` : '');
      // People ask for the same few filters again and again. Hundreds of addresses that are asked for once are a machine.
      const endless = list
        .filter((x) => x.seen.size >= 100 && x.once >= x.seen.size * 0.7 && (x.n >= lines * 0.05 || x.bytes >= bytes * 0.05))
        .sort((a, b) => b.bytes - a.bytes || b.n - a.n);
      if (endless.length)
        r.look(
          'addresses without end',
          `filters, a search or a calendar that machines walk through, a new address nearly each time. Each one is a page that your server makes and pays for, and robots.txt stops only bots that obey it. Take the cause away: few real addresses, the rest filtered in the browser (structure)${bytes ? '' : '. This log does not hold the size of the answers'}`,
          endless.map(
            (x) =>
              `${safeText(x.pattern)}: ${num(x.n)} requests, ${kept >= MOST_ADDRESSES ? 'at least ' : ''}${num(x.seen.size)} addresses, ${num(x.once)} of them asked for once${cost(x)}, ${num(x.bots)} requests by a name of a bot`,
          ),
        );
      if (bytes)
        r.info(
          'where the data goes',
          `${size(bytes)} sent in this log`,
          list
            .sort((a, b) => b.bytes - a.bytes)
            .slice(0, 6)
            .map((x) => `${safeText(x.pattern)}: ${num(x.n)} requests${cost(x)}`),
        );
    },
  };
}

// ---------- the report ----------

export async function checkLogs(names, { addresses, dns: resolver, today = new Date() } = {}) {
  const r = report();
  const claims = new Map(BOTS.map(([bot]) => [bot, new Map()]));
  const days = new Set();
  const patterns = countPatterns();
  let [lines, unread, people, nameless, forwarded] = [0, 0, 0, 0, 0];
  const fromAi = new Map();
  for (const name of names)
    for await (const x of linesOf(name)) {
      lines += 1;
      if (!x) {
        unread += 1;
        continue;
      }
      if (x.day) days.add(x.day);
      patterns.add(x);
      if (!x.agent) nameless += 1;
      if (x.forwarded) forwarded += 1;
      const bot = BOTS.find(([, , token]) => token.test(x.agent))?.[0];
      if (bot) {
        // One entry for each address, answer and page: a log of a month fits in memory.
        const key = `${x.ip}\n${x.told ?? ''}\n${x.status}\n${x.path}`;
        const seen = claims.get(bot);
        const known = seen.get(key);
        if (known) {
          known.n += 1;
          if (x.day > known.last) known.last = x.day;
        } else seen.set(key, { ip: x.ip, told: x.told, forwarded: x.forwarded, status: x.status, path: x.path, n: 1, last: x.day ?? '' });
      } else {
        people += 1;
        // Only the host: the files of a page name the page itself, with the mark in its address.
        const from =
          FROM_AI.exec(URL.parse(x.referrer)?.hostname ?? '')?.[2] ?? FROM_AI.exec(/[?&]utm_source=([^&]+)/.exec(x.path)?.[0] ?? '')?.[2];
        if (from) fromAi.set(from.toLowerCase(), (fromAi.get(from.toLowerCase()) ?? 0) + 1);
      }
    }
  if (unread === lines)
    throw new Error('no line could be read. Known: combined log, CloudFront, AWS load balancer, one JSON object a line');
  if (unread > lines * 0.01) r.look('lines that could not be read', `${num(unread)} of ${num(lines)}`);

  const count = (list) => list.reduce((sum, x) => sum + x.n, 0);
  const twofold = [...claims.values()].flatMap((seen) => [...seen.values()].filter((x) => x.told));
  const edge = twofold.length ? (addresses?.Cloudflare ? blockList(addresses.Cloudflare) : await cloudflare()) : null;
  for (const x of twofold) {
    if (edge?.check(x.ip, net.isIPv6(x.ip) ? 'ipv6' : 'ipv4')) [x.ip, x.told] = [x.told, undefined];
    // Behind an own balancer the last address is the visitor, whatever he wrote before it.
    else if (x.forwarded) x.told = undefined;
  }
  const came = BOTS.filter(([bot]) => claims.get(bot).size);
  const lists = new Map(
    await Promise.all(came.map(async ([bot, , , urls]) => [bot, addresses?.[bot] ? blockList(addresses[bot]) : await published(urls)])),
  );
  const table = await Promise.all(
    came.map(async ([bot, job]) => {
      const all = [...claims.get(bot).values()];
      const list = lists.get(bot);
      const listed = (ip) => net.isIP(ip) > 0 && list.check(ip, net.isIPv6(ip) ? 'ipv6' : 'ipv4');
      const others = [...groupBy(all, (x) => x.ip)]
        .filter(([ip]) => list && (!addresses?.[bot] || resolver) && net.isIP(ip) && !isPrivate(ip) && !listed(ip))
        .sort((a, b) => count(b[1]) - count(a[1]))
        .map(([ip]) => ip);
      const named = await provenByName(bot, others, resolver);
      const real = list ? all.filter((x) => listed(x.ip) || named.get(x.ip) === 'real') : null;
      return {
        bot,
        job,
        claimed: count(all),
        addresses: new Set(all.map((x) => x.ip)).size,
        real,
        visits: real ? count(real) : null,
        unchecked: count(
          all.filter(
            (x) => !net.isIP(x.ip) || named.get(x.ip) === 'open' || (x.told && !(list && listed(x.ip)) && named.get(x.ip) !== 'real'),
          ),
        ),
      };
    }),
  );
  const sorted = [...days].sort();
  if (days.size && today - new Date(sorted.at(-1)) > 90 * 86_400_000)
    r.open('old log', `it ends on ${sorted.at(-1)}. The lists of addresses are those of today, so a bot can look false here`);

  const missing = table.filter((t) => !t.real);
  if (missing.length)
    r.open('real or not', `the published list did not load for ${missing.map((t) => t.bot).join(', ')}. Their visits are left out below`);
  const judged = table.filter((t) => t.real);
  const [named, proven, unchecked] = ['claimed', 'visits', 'unchecked'].map((key) => judged.reduce((s, t) => s + t[key], 0));
  const claimed = named - unchecked;
  if (unchecked)
    r.open(
      'not checked',
      `${num(unchecked)} visits by the name of a bot: the log holds no address of the visitor for them, or two (that of a CDN and the one that a header names), or the name service did not answer. They count neither as real nor as false. Let the server write down the visitor behind its CDN (nginx: real_ip_header with set_real_ip_from)`,
    );
  if (forwarded)
    r.info(
      'addresses from a header',
      `in ${num(forwarded)} lines the server saw only its own network, so the address comes from CF-Connecting-IP or the last public one of X-Forwarded-For. A visitor can write the first ones`,
    );
  if (claimed >= 10 && !proven) {
    r.open(
      'real or not',
      'not one address belongs to its company. Either all of them only borrowed the name, or the log holds the address of your own CDN or load balancer. Then log the address of the visitor (CF-Connecting-IP, X-Forwarded-For) and run again',
    );
  } else {
    const liars = judged.filter((t) => t.claimed - t.unchecked > t.visits);
    if (liars.length)
      r.info(
        'false names',
        `${num(claimed - proven)} of ${num(claimed)} visits only call themselves a bot. Do not count them, and do not block a bot by its name because of them`,
        liars.map((t) => `${t.bot}: ${num(t.claimed - t.unchecked - t.visits)} false, ${num(t.visits)} real`),
      );
    for (const t of judged.filter((x) => x.visits)) {
      const part = (test) => t.real.filter((x) => test(x.status));
      const pages = (list) =>
        [...groupBy(list, (x) => `${x.status} ${safeText(x.path)}`)]
          .map(([page, rows]) => [page, count(rows)])
          .sort((a, b) => b[1] - a[1])
          .map(([page, n]) => `${page}: ${num(n)}`);
      const refused = part((s) => [401, 403, 429].includes(s));
      const broken = part((s) => s >= 500);
      const gone = part((s) => s === 404 || s === 410);
      if (count(refused) >= Math.max(3, t.visits * 0.02))
        r.look(
          `${t.bot} is refused`,
          `${share(count(refused) / t.visits)} of its real visits. A firewall, a limit or a log-in`,
          pages(refused),
        );
      if (count(broken) >= Math.max(3, t.visits * 0.01))
        r.look(
          `${t.bot} meets errors of the server`,
          `${share(count(broken) / t.visits)} of its real visits. Too many of them slow the crawling down`,
          pages(broken),
        );
      if (t.job === 'search' && count(gone) >= Math.max(5, t.visits * 0.05))
        r.look(
          `${t.bot} asks for pages that are gone`,
          `${share(count(gone) / t.visits)} of its real visits. Redirect those that have a successor, leave the others`,
          pages(gone),
        );
    }
    const google = judged.find((t) => t.bot === 'Googlebot');
    if (google?.visits >= 200) {
      const query = count(google.real.filter((x) => x.path.includes('?')));
      if (query > google.visits * 0.3)
        r.look(
          'Googlebot spends its visits on addresses with parameters',
          `${share(query / google.visits)}. Filters, sorting or tracking that nobody needs in search`,
        );
    }
    if (nameless > (lines - unread) * 0.9)
      r.open(
        'which bots came',
        'this log does not hold the names of browsers and bots (user agent), so nobody can tell. Switch the log to the form "combined"',
      );
    else if (days.size >= 7) {
      const absent = NEEDED.filter(
        (bot) => !judged.some((t) => t.bot === bot && (t.visits || t.unchecked)) && !missing.some((t) => t.bot === bot),
      );
      if (absent.length)
        r.look(
          'never came',
          `no real visit in ${days.size} days: ${absent.join(', ')}. Look at robots.txt and the firewall (bots-check). A small site can also simply not be known there yet`,
        );
    } else r.open('who never came', `the log covers ${days.size} day${days.size === 1 ? '' : 's'}. Take a week or more`);
  }
  patterns.judge(r, lines - unread);
  if (fromAi.size)
    r.info(
      'people who came from an AI answer',
      'opened from a page of the service. Its apps often send no address, so there are more',
      [...fromAi].sort((a, b) => b[1] - a[1]).map(([name, n]) => `${name}: ${num(n)} request${n === 1 ? '' : 's'}`),
    );
  return {
    facts: { lines, days: days.size ? `${sorted[0]} to ${sorted.at(-1)}` : 'unknown', 'other requests': people },
    table: table.map(({ real, ...t }) => ({
      ...t,
      fine: real ? count(real.filter((x) => x.status < 400)) : null,
      last: real
        ? (real
            .map((x) => x.last)
            .sort()
            .at(-1) ?? null)
        : null,
    })),
    findings: r.items,
  };
}

await runMain(
  import.meta.url,
  USAGE,
  { addresses: { type: 'string' }, json: { type: 'boolean' } },
  async (values, names) => {
    if (!names.length) throw usageError('which log?');
    const { facts, table, findings } = await checkLogs(names, { addresses: values.addresses && JSON.parse(readText(values.addresses)) });
    if (values.json) return console.log(JSON.stringify({ facts, table, findings }, null, 2));
    say(`${num(facts.lines)} lines, ${facts.days}`);
    for (const [job, title] of [
      ['search', 'Finds pages for search and answers'],
      ['person', 'Opens a page because a person asked'],
      ['training', 'Collects texts for training'],
    ]) {
      const list = table.filter((t) => t.job === job);
      if (list.length) say(`\n${title}`);
      for (const t of list)
        say(
          `  ${t.bot.padEnd(18)}${t.visits === null ? `${num(t.claimed)} visits by that name, not proven` : `${num(t.visits)} real visits${t.visits ? `, ${num(t.fine)} answered well, last ${t.last || '?'}` : ''}${t.unchecked ? `, ${num(t.unchecked)} not checked` : ''}`}`,
        );
    }
    printReport(findings, { evidence: 8 });
  },
  { most: Infinity },
);

#!/usr/bin/env node
// Opens pages of other sites that link to you, or should, and addresses that stand in print. Says what a visitor and a search engine find there.
import {
  address,
  blockedBy,
  follow,
  get,
  isHtml,
  isNoindex,
  printReport,
  readHtml,
  readText,
  report,
  robotsRules,
  rulesFor,
  runMain,
  safeText,
  safeUrl,
  say,
  textOf,
  trustStart,
  usageError,
  webUrl,
  wholeNumber,
} from './lib.mjs';
import { csv, groupBy, MEDIUM, namesOf, nameTest, num, siteOf } from './lib-tables.mjs';

const USAGE = `Usage: node link-check.mjs <list> --to <your domain> [--name "Your Name"] [options]
       node link-check.mjs --print <address> [--print <address>] [--own <your domain>]
  <list>      text or CSV with the addresses of pages: an export of links, a list of partners, an offer of an agency
  --to        your domain. Are the links there, of which kind, and do they end on a page that works?
              After a move take both, the new one first: "new.com, old.com"
  --name      your name: finds pages that name you without a link. Several spellings: "Fixwell, Fix Well"
  --print     an address on a flyer, a sign, a pack or in a QR code. Opened like a phone does it
  --own       your domain, when the printed address stands on another one
  --max <n>   pages to open, normally 200
  --json      print JSON

It opens each page once, and pages of one site one after the other. It never asks a search engine.
Exit code: 0 no problem, 1 a proven problem, 2 could not tell.`;

const PHONE =
  'Mozilla/5.0 (Linux; Android 16; Pixel 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36 VibeSEO/1.0';
const bare = (host) => host.toLowerCase().replace(/^www\./, '');
const hostOf = (url) => bare(URL.parse(url)?.hostname ?? '');
const isOwn = (url, domains) => domains.some((x) => hostOf(url) === x || hostOf(url).endsWith(`.${x}`));
/** "new.com, old.com": the first one is the address of today. */
const domainsOf = (text) => [...new Set(namesOf(text).map((x) => hostOf(webUrl(x))))];

async function inTurns(list, keyOf, job, lanes = 8) {
  const queues = [...groupBy(list, keyOf).values()];
  const results = new Map();
  await Promise.all(
    Array.from({ length: Math.min(lanes, queues.length) }, async () => {
      for (let queue = queues.shift(); queue; queue = queues.shift()) for (const x of queue) results.set(x, await job(x));
    }),
  );
  return list.map((x) => results.get(x));
}

// ---------- links on other sites ----------

const SELLS =
  /\b(sponsored|guest) posts?\b[^.]{0,60}(\$|€|£|₹|\b(price|prices|pricing|rates?|fee|buy|paid)\b)|\bbuy (a )?(back)?links?\b|\bdo-?follow (back)?links?\b[^.]{0,40}(\$|€|£|₹|price|guarante)/gi;
/** "do not accept", "are never published": the no belongs to the offer. In "No spam, guest posts from $50" it does not. */
const REFUSED =
  /\b(no|not|never|neither|nor|cannot|\w+n['’]t)\s+(\w+\s+|able to\s+)?(accept|sell|sold|offer|publish|allow|take|provid|host|do|buy|want|consider|permit|welcome|place|participate|engage)\w*\b/i;
const NO_BEFORE = /\b(no|not|never|neither|nor|declin\w*|refus\w*|reject\w*|against|without)(\s+\w+){0,2}\s*$/i;
/** The words with which a page offers links. "We do not accept sponsored posts" is no offer. */
const offer = (text) =>
  [...text.matchAll(SELLS)].find((m) => {
    const before = text
      .slice(Math.max(0, m.index - 100), m.index)
      .split(/[.!?]/)
      .at(-1);
    const after = text.slice(m.index, m.index + m[0].length + 80).split(/[.!?;,](?!\d)/)[0];
    // "Guest posts are free and we never charge a fee": the no belongs to the last word, the money.
    // An amount is a price, also beside "no hidden fee".
    const amount = /[$€£₹]\s?\d|\d\s?[$€£₹]/.test(text.slice(m.index, m.index + m[0].length + 8));
    const inside = amount ? '' : m[0].replace(/(\w+|\W)$/, '');
    return ![before, inside].some((x) => NO_BEFORE.test(x)) && !REFUSED.test(before) && !REFUSED.test(after);
  })?.[0] ?? null;
const BAD =
  /\b(casinos?|online slots?|slot machines?|sports betting|poker|payday loans?|escorts?|viagra|cialis|essay writing service|togel|judi (online|slot|bola)|satta|rummy cash)\b/i;

/** The words of a link say nothing when they are the name, the address or "here". */
const plainWords = (text, domains, named) =>
  !text.trim() ||
  named?.test(text) ||
  domains.some((x) => text.toLowerCase().includes(x.split('.')[0])) ||
  /^(https?:|www\.)|^(here|website|visit( website)?|link|read more|more|source|homepage)$/i.test(text.trim());

async function readPage(url, domains, named, open) {
  const answer = await open(url);
  const row = { url, status: answer.status };
  if (!answer.status) return { ...row, state: 'open', why: answer.error };
  if (isOwn(answer.url, domains)) return { ...row, state: 'own', end: answer.url };
  if (answer.status === 404 || answer.status === 410) return { ...row, state: 'gone', why: `answers ${answer.status}` };
  const blocked = blockedBy(answer);
  if (blocked) return { ...row, state: 'open', why: blocked };
  if (answer.status >= 400) return { ...row, state: 'open', why: `answers ${answer.status}` };
  if (!isHtml(answer)) return { ...row, state: 'open', why: 'no HTML page' };
  const doc = readHtml(textOf(answer));
  const base = address(doc.base ?? '', answer.url) ?? answer.url;
  const anchors = doc.anchors.flatMap((a) => {
    const href = a.href === null ? null : address(a.href, base);
    return href ? [{ href, rel: a.rel, text: a.text }] : [];
  });
  const mine = anchors.filter((a) => isOwn(a.href, domains));
  const canonical = doc.links.find((l) => l.rel.includes('canonical'));
  const original = canonical && address(canonical.href, base);
  const others = new Set(
    anchors
      .filter((a) => !isOwn(a.href, domains))
      .map((a) => siteOf(hostOf(a.href)))
      .filter((h) => h !== siteOf(hostOf(answer.url))),
  );
  const rules = robotsRules(doc, answer.robotsTags);
  const closed = rulesFor(rules, 'googlebot').some((x) => x.rule === 'nofollow' || x.rule === 'none');
  const bad = [
    ...new Set(
      anchors
        .filter((a) => siteOf(hostOf(a.href)) !== siteOf(hostOf(answer.url)) && BAD.test(`${a.text} ${a.href}`))
        .map((a) => siteOf(hostOf(a.href))),
    ),
  ];
  return {
    ...row,
    state: mine.length ? 'link' : named?.test(doc.text) ? 'name' : 'none',
    links: mine.map((a) => ({
      to: a.href,
      words: a.text.slice(0, 80),
      kind: ['sponsored', 'ugc', 'nofollow'].filter((k) => a.rel.includes(k) || (k === 'nofollow' && closed)).join(' ') || 'plain',
    })),
    hidden: Boolean(isNoindex(rules)),
    original: original && siteOf(hostOf(original)) !== siteOf(hostOf(answer.url)) ? original : null,
    scripts: !anchors.length && doc.scripts > 3,
    others: others.size,
    sells: offer(doc.text)?.replace(/\s+/g, ' ').slice(0, 80) ?? null,
    bad,
  };
}

const FULL = /^https?:\/\/./i;
const SHORT = /^(?:[\p{L}\d-]+\.)+\p{L}{2,}(?:\/\S*)?$/iu;
/** (https://a.example/x), <https://a.example/x> and [Text](https://a.example/x) */
const unwrap = (word) =>
  /\]\((\S+)\)[.,;]?$/.exec(word)?.[1] ??
  word
    .replace(/[,;]$/, '')
    .replace(/^<(.*)>$/, '$1')
    .replace(/^\((.*)\)$/, '$1');
/** The addresses of a list. The bare name of a site, "example.com", stays bare: it names no page. */
export function readList(text, domains) {
  const wordsOf = (cell) =>
    cell
      .trim()
      .replace(/^([-*•+]|\d+[.)])\s+/, '')
      .split(/\s+/)
      .map(unwrap);
  const rows = csv(text).map((row) => row.map(wordsOf));
  // A table names its pages in full in one column, and then a title such as "Intro to Node.js" is no address.
  const full = new Set(rows.flatMap((row) => row.flatMap((words, i) => (FULL.test(words[0]) ? [i] : []))));
  const table = rows[0]?.length > 1 && full.size > 0;
  const found = rows.flatMap((row) =>
    row.flatMap((words, column) =>
      words.filter(
        (x, i) =>
          FULL.test(x) || ((!table || full.has(column)) && SHORT.test(x) && (!i || words.every((w) => SHORT.test(w) || FULL.test(w)))),
      ),
    ),
  );
  // An export holds the page that links and the page of yours that it links to.
  const all = found.map((x) => [x, address(FULL.test(x) ? x : `https://${x}`)]).filter(([, url]) => url && !isOwn(url, domains));
  return [...new Set(all.map(([x, url]) => (x.includes('/') ? url : x.toLowerCase())))];
}

export async function checkLinks(pages, { to, name = '', max = 200, open = follow }) {
  const r = report();
  const domains = domainsOf(to);
  const ownName = nameTest(name);
  if (pages.length > max) r.open('pages left out', `${num(pages.length - max)} of ${num(pages.length)}. Take more with --max`);
  const onlyNames = new Set(pages.filter((x) => !FULL.test(x)).map((x) => `https://${x}/`));
  const addresses = pages.slice(0, max).map((x) => (FULL.test(x) ? x : `https://${x}/`));
  const rows = await inTurns(addresses, hostOf, async (url) => {
    const row = await readPage(url, domains, ownName, open);
    return { ...row, url: safeText(url), bare: onlyNames.has(url) };
  });
  const list = (test) => rows.filter(test);
  const urls = (some) => some.map((x) => x.url);

  const linked = list((x) => x.state === 'link');
  const targets = [
    ...groupBy(
      linked.flatMap((x) => x.links.map((l) => ({ ...l, from: x.url }))),
      (l) => l.to,
    ),
  ];
  for (const domain of domains) await trustStart(`https://${domain}`);
  const ends = await inTurns(
    targets,
    () => 'own',
    async ([url]) => open(url),
    4,
  );
  const dead = targets.filter((_, i) => ends[i].status === 404 || ends[i].status === 410 || ends[i].endless);
  if (dead.length)
    r.fail(
      'links that end nowhere',
      'they lead to an address of yours that is gone. Redirect it to the page that took its place: the cheapest gain of all',
      dead.map(([url, from]) => `${safeText(url)} from ${from[0].from}${from.length > 1 ? ` and ${from.length - 1} more` : ''}`),
    );
  const sick = targets.map(([url], i) => ({ url, ...ends[i] })).filter((x) => !x.endless && (!x.status || x.status >= 500));
  if (sick.length)
    r.look(
      'links to a page of yours that does not work now',
      'your own server gave an error or no answer. Try again, then look into its log',
      sick.map((x) => `${safeText(x.url)}: ${x.status ? `answers ${x.status}` : x.error}`),
    );
  const old = targets
    .map(([url, from], i) => ({ url, from, end: ends[i] }))
    .filter((x) => !isOwn(x.url, domains.slice(0, 1)) && x.end.status > 0 && x.end.status < 400 && !x.end.endless);
  const [moved, stayed] = [true, false].map((want) => old.filter((x) => isOwn(x.end.url, domains.slice(0, 1)) === want));
  const oldLines = (some) =>
    some.map((x) => `${x.from[0].from}${x.from.length > 1 ? ` and ${x.from.length - 1} more` : ''}: ${safeText(x.url)}`);
  if (moved.length)
    r.look(
      'links that still name an old domain',
      `${moved.length} address${moved.length === 1 ? '' : 'es'}. A redirect leads to ${domains[0]}. Ask the sites that matter most to write that name`,
      oldLines(moved),
    );
  if (stayed.length)
    r.look(
      'the other domain answers by itself',
      `${stayed.length} address${stayed.length === 1 ? '' : 'es'} with a link and no redirect to ${domains[0]}. After a move that is a missing redirect`,
      oldLines(stayed),
    );
  const led = list((x) => x.state === 'own');
  if (led.length)
    r.info(
      'addresses that only lead to you',
      'a redirect, no page with a link: a short address, or a domain that you own',
      led.map((x) => `${x.url} to ${safeText(x.end)}${x.status >= 400 ? `, which answers ${x.status}` : ''}`),
    );

  const gone = list((x) => x.state === 'gone');
  if (gone.length) r.look('pages that are gone', `${gone.length} of ${rows.length}`, urls(gone));
  const named = list((x) => x.state === 'name');
  if (named.length)
    r.look('named without a link', 'read the text around the name. If it is good, thank them and give the address', urls(named));
  const home = list((x) => x.state === 'none' && x.bare);
  if (home.length)
    r.open(
      'only the home page was read',
      'your list names sites, not pages, and a link mostly stands deeper. Take the pages: an export of a link tool, or the site in Search Console under Links',
      urls(home),
    );
  const none = list((x) => x.state === 'none' && !x.scripts && !x.bare);
  if (none.length) r.look(ownName ? 'neither link nor name' : 'no link to you', `${none.length} of ${rows.length}`, urls(none));
  const drawn = list((x) => x.state !== 'link' && x.scripts);
  if (drawn.length) r.open('drawn by scripts', 'the HTML holds no link at all. Look in a browser', urls(drawn));
  const closed = list((x) => x.state === 'open');
  if (closed.length)
    r.open(
      'did not answer a script',
      'open them yourself. It says nothing about the link',
      closed.map((x) => `${x.url}: ${x.why}`),
    );

  const hidden = linked.filter((x) => x.hidden);
  if (hidden.length)
    r.look('your link stands on a page that is kept out of search', 'noindex: worth something for its readers only', urls(hidden));
  const copies = linked.filter((x) => x.original);
  if (copies.length)
    r.look(
      'your link stands on a copy',
      'the page names another site as the original',
      copies.map((x) => `${x.url}: ${safeText(x.original)}`),
    );
  const sells = list((x) => x.sells);
  if (sells.length)
    r.look(
      'sites that sell links',
      'a link from there is bought, or looks like it',
      sells.map((x) => `${x.url}: "${x.sells}"`),
    );
  const bad = list((x) => x.bad?.length);
  if (bad.length)
    r.look(
      'bad neighbours',
      'the page also links to casinos, loans or the like',
      bad.map((x) => `${x.url}: ${x.bad.slice(0, 4).join(', ')}`),
    );
  const crowded = linked.filter((x) => x.others > 100);
  if (crowded.length)
    r.look(
      'link lists',
      'more than 100 other sites on one page. Does a person ever read it?',
      crowded.map((x) => `${x.url}: ${x.others} sites`),
    );

  // Real links have the name, the address or "here". Many sites with the same sales words were asked or paid to write them.
  const words = groupBy(
    linked.flatMap((x) =>
      [...new Set(x.links.filter((l) => !plainWords(l.words, domains, ownName)).map((l) => l.words.toLowerCase()))].map((w) => ({
        w,
        site: siteOf(hostOf(x.url)),
      })),
    ),
    (x) => x.w,
  );
  const sites = new Set(linked.map((x) => siteOf(hostOf(x.url)))).size;
  for (const [text, from] of words) {
    const n = new Set(from.map((x) => x.site)).size;
    if (n >= 5 && n > sites * 0.25)
      r.look('the same words in many links', `"${text}" on ${n} of ${sites} sites. That is how bought links look`);
  }
  const kinds = groupBy(
    linked.flatMap((x) => [...new Set(x.links.map((l) => l.kind))].map((kind) => ({ kind }))),
    (x) => x.kind,
  );
  if (linked.length)
    r.info(
      'links found',
      `on ${linked.length} of ${rows.length} pages, from ${sites} sites`,
      [...kinds].map(
        ([kind, l]) =>
          `${kind === 'plain' ? 'plain, a search engine may count it' : `rel="${kind}"`}: ${l.length} page${l.length === 1 ? '' : 's'}`,
      ),
    );
  const clean = rows.map((x) => ({
    ...x,
    ...(x.links ? { links: x.links.map((l) => ({ ...l, to: safeText(l.to) })) } : {}),
    ...(x.original ? { original: safeText(x.original) } : {}),
    ...(x.end ? { end: safeText(x.end) } : {}),
  }));
  return { domain: domains.join(' and '), rows: clean, findings: r.items };
}

// ---------- addresses in print ----------

const SHORTENER =
  /^(bit\.ly|tinyurl\.com|t\.co|goo\.gl|rb\.gy|cutt\.ly|shorturl\.at|is\.gd|ow\.ly|buff\.ly|qrco\.de|qr\.link|qrfy\.(io|com)|me-qr\.com|q-r\.to|scan\.page|l\.ead\.me|linktr\.ee|qr1\.be|tiny\.cc|t\.ly|dub\.sh|short\.io|app\.link|page\.link)$/;
const AS_AD = /^(banner|display|cpm|expandable|interstitial)$/i;
const AS_PUSH = /push$|mobile|notification/i;
/** Characters that fit into a QR code of version 1, 2, 3 ... with correction M. https://www.qrcode.com/en/about/version.html */
const CODE_HOLDS = [14, 26, 42, 62, 84, 106, 122, 152, 180, 213];
const UTM = ['utm_source', 'utm_medium', 'utm_campaign'];
/** The goal of a page that only sends people on: <meta http-equiv="refresh" content="0;url=/new">. */
function sentOn(answer) {
  if (answer.status !== 200 || !isHtml(answer)) return null;
  const line = readHtml(textOf(answer)).metas.find((m) => m.equiv === 'refresh')?.content ?? '';
  const [, seconds, to] = /^\s*(\d+)[\d.]*\s*[;,]\s*(?:url\s*=\s*)?['"]?([^'"]+)/i.exec(line) ?? [];
  const goal = to && seconds <= 10 ? address(to.trim(), answer.url) : null;
  return goal && goal !== answer.url ? goal : null;
}

export async function checkPrinted(printed, { own } = {}) {
  const r = report();
  const domains = own && domainsOf(own);
  const start = webUrl(printed);
  const url = new URL(start);
  await trustStart(start);
  let answer = await follow(start, { agent: PHONE });
  const { hops } = answer;
  let next = sentOn(answer);
  const itself = Boolean(next);
  for (let i = 0; next && i < 5; i++) {
    hops.push({ status: 'by the page itself', url: answer.url, to: next });
    answer = await follow(next, { agent: PHONE });
    hops.push(...answer.hops);
    next = sentOn(answer);
  }
  if (next) answer = { ...answer, endless: true, error: 'the pages send people on without an end' };
  if (itself)
    r.look(
      'the page sends people on by itself',
      'a line in the page (meta refresh) does it. It is slower than a redirect, and not every app follows it',
    );
  const say_ = safeUrl(answer.url);

  if (SHORTENER.test(hostOf(start)) || (domains && !isOwn(start, domains)))
    r.look(
      'an address that is not yours',
      `${hostOf(start)} can end, cost money or lead elsewhere while your print still hangs. Print an address of your own domain and redirect there`,
    );
  if (url.protocol === 'http:') r.look('http', 'print https. A phone can warn, or lose the way');
  if (!answer.status || answer.endless || answer.status >= 400) {
    const why = blockedBy(answer);
    if (why && !answer.endless) r.open('where it ends', `${say_}: ${why}. Scan it with a phone`);
    else
      r.fail(
        'where it ends',
        answer.endless ? answer.error : answer.status ? `${say_} answers ${answer.status}` : `${say_}: ${answer.error}`,
      );
  } else r.pass('where it ends');
  if (hops.length > 2)
    r.look(
      'the way is long',
      `${hops.length} redirects. Each one costs time on a phone and can lose the mark`,
      hops.map((h) => `${h.status} ${safeUrl(h.to)}`),
    );
  // Only the step from the short address may change later. http to https, www and a slash at the end are meant to stay.
  const plain = (path) => path.replace(/\/+$/, '');
  const first = hops.find((h) => {
    const [a, b] = [new URL(h.url), new URL(h.to)];
    return bare(a.hostname) !== bare(b.hostname) || plain(a.pathname) !== plain(b.pathname);
  });
  if (first && [301, 308].includes(first.status))
    r.look(
      'permanent redirect',
      `${first.status}. Browsers may keep it, so people who scanned once go to the old goal when you change it. For print take 302`,
      `${safeUrl(first.url)} to ${safeUrl(first.to)}`,
    );

  const seen = [start, ...hops.map((h) => h.to)].map((u) => new URL(u).searchParams);
  const end = seen.at(-1);
  const marks = UTM.filter((k) => seen.some((p) => p.get(k)));
  const lost = marks.filter((k) => !end.get(k));
  if (!marks.length)
    r.look(
      'no mark',
      'Analytics cannot tell these visits from typed addresses. Let the redirect add utm_source, utm_medium and utm_campaign',
    );
  else if (lost.length)
    r.fail(
      'the mark is lost on the way',
      `${lost.join(', ')} ${lost.length > 1 ? 'are' : 'is'} gone at the end`,
      hops.map((h) => `${h.status} ${safeUrl(h.to)}`),
    );
  else {
    const missing = UTM.filter((k) => !end.get(k));
    if (missing.length) r.look('half a mark', `${missing.join(', ')} missing`);
    const medium = end.get('utm_medium') ?? '';
    if (AS_AD.test(medium))
      r.look('counted as an ad', `utm_medium=${medium} goes to the channel Display, together with ads on websites. Take print or qr`);
    else if (AS_PUSH.test(medium))
      r.look('counted as a push message', `utm_medium=${medium} goes to the channel Mobile Push Notifications. Take print or qr`);
    else if (/^organic$/i.test(medium))
      r.look(
        'counted as search',
        'utm_medium=organic goes to the channel Organic Search, together with the visits from Google. Take print or qr',
      );
    else if (medium && !MEDIUM.test(medium))
      r.info('channel', `utm_medium=${medium} goes to "Unassigned". Make a channel group of your own for it (Admin, Channel groups)`);
    if (/^(.*(([^a-df-z]|^)shop|shopping).*)$/.test(end.get('utm_campaign') ?? '') && !/cp|ppc|paid/i.test(medium))
      r.look(
        'counted as shopping',
        `the campaign name "${end.get('utm_campaign')}" sends the visits to Organic Shopping. Take the word shop out`,
      );
    if (UTM.some((k) => /[A-Z]/.test(end.get(k) ?? '')))
      r.look('capitals in the mark', 'Flyer and flyer are two sources in Analytics. Write all in small letters');
  }

  if (answer.status === 200 && isHtml(answer)) {
    const doc = readHtml(textOf(answer));
    if (!doc.metas.some((m) => m.name === 'viewport'))
      r.look('not made for phones', 'the page has no viewport line, so a phone shows it tiny');
  }
  const shown = start.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
  if (/[A-Z]/.test(url.pathname)) {
    const small = await get(start.replace(url.pathname, url.pathname.toLowerCase()), { agent: PHONE });
    if (small.status >= 400) r.look('capitals in the address', 'typed in small letters it does not work. People type small letters');
  }
  if (shown.length > 25 || url.search)
    r.info('too long to type', `${shown.length} characters. Fine inside a code, but print a short one beside it for people who type`);
  const version = CODE_HOLDS.findIndex((most) => start.length <= most) + 1;
  const side = (n) => `${17 + 4 * n} x ${17 + 4 * n}`;
  const size = version ? side(version) : `more than ${side(CODE_HOLDS.length)}`;
  if (!version || version > 3)
    r.look(
      'a dense code',
      `${start.length} characters make ${size} squares. Up to 42 characters it stays at 29 x 29 and reads from farther away or in bad light`,
    );
  return {
    printed: start,
    end: say_,
    status: answer.status,
    squares: size,
    hops: hops.map((h) => ({ status: h.status, to: safeUrl(h.to) })),
    findings: r.items,
  };
}

await runMain(
  import.meta.url,
  USAGE,
  {
    to: { type: 'string' },
    name: { type: 'string' },
    print: { type: 'string', multiple: true },
    own: { type: 'string' },
    max: { type: 'string' },
    json: { type: 'boolean' },
  },
  async (values, [file]) => {
    if (values.print) {
      const results = [];
      for (const printed of values.print) results.push(await checkPrinted(printed, { own: values.own ?? values.to }));
      if (values.json) console.log(JSON.stringify(results, null, 2));
      else
        for (const x of results) {
          say(`\n${x.printed}\n  ends on ${x.end} (${x.status || 'no answer'}), as a code ${x.squares} squares`);
          printReport(x.findings);
        }
      return Number(results.some((x) => x.findings.some((f) => f.state === 'fail')));
    }
    if (!file || !values.to) throw usageError('give a list of pages and --to with your domain, or --print with an address');
    const pages = readList(readText(file), domainsOf(values.to));
    if (!pages.length) throw new Error('no address of another site in the list');
    const result = await checkLinks(pages, {
      to: values.to,
      name: values.name,
      max: values.max ? wholeNumber(values.max, '--max', 1) : 200,
    });
    if (values.json) console.log(JSON.stringify(result, null, 2));
    else {
      say(`${result.rows.length} pages, links to ${result.domain}`);
      printReport(result.findings, { evidence: 10 });
    }
    return Number(result.findings.some((f) => f.state === 'fail'));
  },
);

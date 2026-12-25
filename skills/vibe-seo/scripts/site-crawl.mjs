#!/usr/bin/env node
// Reads a whole site politely: robots.txt, sitemaps, every linked page. Groups what it finds by the kind of page.
import fs from 'node:fs';
import { checkMarkup } from './lib-markup.mjs';
import { checkHtml, untranslated } from './page-check.mjs';
import {
  address,
  blockedBy,
  countWords,
  follow,
  get,
  groupFor,
  isHtml,
  isLocal,
  isNoindex,
  leftover,
  loadRobots,
  loadSitemaps,
  mainText,
  mayFetch,
  onReal,
  printReport,
  readText,
  redirectOf,
  report,
  runMain,
  safeUrl,
  sameText,
  say,
  standInOf,
  textOf,
  trustStart,
  usageError,
  wordSet,
  USER_AGENT,
  webUrl,
  wholeNumber,
} from './lib.mjs';

const USAGE = `Usage: node site-crawl.mjs <url> [options]
  --max <n>            pages to read, default 300
  --delay <ms>         pause between two requests, default 100 (a Crawl-delay in robots.txt counts too)
  --sitemap <url>      a sitemap that robots.txt does not name
  --save <file>        keep the result, to compare later
  --compare <file>     show only what got worse since that result (for a release or for CI)
  --as <origin>        <url> is a test copy: read it as if it were this site, so canonical, hreflang and sitemap agree.
                       Localhost and preview hosts are read like that by themselves when their canonical or the file
                       of --compare names the live site
  --alike              list pairs of pages with nearly the same text, for a person to judge
  --redirects <file>   check a move instead: one old address per line, or "old,new"
  --at <origin>        with --redirects: ask this host for the old paths, for example a test host. Then only paths are compared
  --json               print JSON

It obeys robots.txt, stays on one host and stops when the site asks for fewer requests. Use it on sites that you may test.
Exit code: 0 no proven fault, 1 at least one, 2 could not read the site, 3 no fault but something was not read.`;

const BOT = 'vibeseo';
/** Below so many words in the main part, a sign of parts that only the browser draws is worth a second look. */
const THIN = 200;
const DOOR = /^\/(password|log-?in|sign-?in|account\/login|wp-login\.php|coming-soon|maintenance)\b/i;
const strip = (host) => host.replace(/^www\./, '');
/** Files that people open. Their address is asked, their content is not read. */
const DOCUMENT = /\.(pdf|docx?|xlsx?|pptx?|odt|csv|epub|zip)$/i;
const ASSET = /\.(jpe?g|png|gif|webp|avif|svg|ico|mp4|webm|mp3|css|js|xml|txt|json)$/i;
/** Closed on purpose nearly everywhere. */
const PRIVATE_PATH =
  /\/(cart|basket|checkout|account|my-account|login|log-in|signin|sign-in|register|search|wishlist|compare|admin|wp-admin|wp-login\.php|api|cdn-cgi)(\/|$)/i;
const pathOf = (url) => {
  const { pathname, search } = new URL(url);
  return pathname + search;
};

/** "1 page", "2 pages", "3 addresses". */
const many = (n, word) => `${n} ${word}${n === 1 ? '' : word.endsWith('s') ? 'es' : 's'}`;

/** The number of a page in a list: `?page=3` and `/page/3/` give 3. */
const PAGING = /^(page|p|paged|pg|seite|pagina)$/i;
const pageNumber = (url) => {
  const { searchParams, pathname } = new URL(url);
  for (const [key, value] of searchParams) if (PAGING.test(key) && /^\d+$/.test(value)) return Number(value);
  return Number(/\/page\/(\d+)\/?$/.exec(pathname)?.[1] ?? 1);
};

/** What the main part leaves behind where only the browser will draw something. Null when nothing shows it. */
export function drawnLater(html) {
  const all = html.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ');
  // A chat button or a menu that comes later, outside of the main part, takes no text away.
  const shown = /<main[\s>][\s\S]*<\/main>/i.exec(all)?.[0] ?? all;
  const waiting = [...shown.matchAll(/<!--\$\?--><template id="B:([\w-]+)"/g)].filter(([, id]) => !all.includes(`id="S:${id}"`));
  const signs = [
    [/<!--\$!-->/.test(shown), 'a part that React left to the browser'],
    [waiting.length, 'a part that was still loading when the answer ended'],
    [/<astro-island\b[^>]*\bclient="only"/i.test(shown), 'an Astro island with client:only'],
    [/<(div|main|section)\b[^>]*\bid="(root|app|__next|__nuxt|___gatsby)"[^>]*>\s*<\/\1>/i.test(shown), 'an empty box for an app'],
    [/<[a-z][\w-]*\b[^>]*(\baria-busy="true"|\bclass="([^"]*[\s_-])?skeleton)/i.test(shown), 'a placeholder that waits for its text'],
  ];
  return signs.find(([yes]) => yes)?.[1] ?? null;
}
/** Words of the main part. React sends late parts behind the page and moves them with a script: they were sent, so they count. */
function sentWords(html, text) {
  const late = html.search(/<div hidden(="")? id="S:/);
  if (late < 0 || !/<main[\s>]/i.test(html)) return countWords(text);
  const rest = html
    .slice(late)
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ');
  return countWords(`${text} ${rest}`);
}

// ---------- titles ----------

const segments = (title) => title.split(/\s+[|\u2013\u2014\u00b7\u2022-]\s+|:\s+/).filter(Boolean);
const PLAIN_CAPITALS = /^(ABOUT|BLOG|FAQS?|HELP|HOME|JOBS?|LOGIN|MENU|NEWS|PRESS|SALE|SHOP|TEAM|TERMS)$/;
/** "BBA", "B.Sc.", "HX-200", "MBA HR": initials or a code. The name of a thing in small letters is none. */
const isCode = (text) => {
  const words = text.split(/\s+/);
  return (
    words.length <= 2 &&
    /[A-Z]/.test(text) &&
    words.every(
      (w) =>
        !PLAIN_CAPITALS.test(w) &&
        (/^[A-Z][A-Z&/]{0,5}$/.test(w) || /^(?=.*\d)[A-Z\d][A-Z\d./-]{0,9}$/.test(w) || /^([A-Z][a-z]{0,4}\.)+([A-Z][a-z]{0,4})?$/.test(w)),
    )
  );
};
/** Pages whose title is only a code, when the name of the site and other parts that many titles share are taken away. */
export function codeTitles(pages) {
  const count = new Map();
  for (const p of pages) for (const part of new Set(segments(p.title))) count.set(part, (count.get(part) ?? 0) + 1);
  return pages.filter((p) => {
    const own = segments(p.title).filter((part) => count.get(part) < 3 && part !== p.siteName);
    return new URL(p.url).pathname !== '/' && own.length > 0 && own.every(isCode);
  });
}

// ---------- crawl ----------

function hash(text) {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h * 33) ^ text.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

export async function crawl(start, { max = 300, delay = 100, sitemaps = [], as = null, log = () => {} } = {}) {
  await trustStart(start);
  const copy = new URL(start).origin;
  const standIn = as && as !== copy ? { real: as, copy } : undefined;
  const first = await follow(new URL(pathOf(start), as ?? copy).href, { standIn });
  if (first.error || blockedBy(first)) return { unread: first.error ?? blockedBy(first), endless: first.endless };
  if (!as && isHtml(first)) {
    const live = standInOf(first.url, checkHtml({ url: first.url, html: textOf(first) }).canonical);
    if (live) return crawl(first.url, { max, delay, sitemaps, as: live.real, log });
  }
  const origin = new URL(first.url).origin;
  const host = new URL(first.url).host;
  const robots = await loadRobots(origin, { standIn });
  const pause = Math.max(
    delay,
    Math.min(
      10,
      Number(
        robots.robots.other.find((o) => o.key === 'crawl-delay' && o.agents?.some((a) => a === '*' || a.toLowerCase() === BOT))?.value,
      ) || 0,
    ) * 1000,
  );
  const named = [...new Set([...robots.robots.sitemaps, ...sitemaps].map((s) => address(s, origin)).filter(Boolean))];
  const map = await loadSitemaps(
    named.length
      ? named
      : [new URL('/sitemap.xml', origin).href, new URL('/sitemap_index.xml', origin).href, new URL('/wp-sitemap.xml', origin).href],
    { standIn },
  );
  const offered = new Set(map.entries.keys());

  const pages = new Map();
  const from = new Map();
  const skipped = { robots: [], variants: [] };
  const files = { pictures: new Map(), code: new Map() };
  const perPath = new Map();
  const queue = [];
  const known = new Set();
  const want = (url, source) => {
    if (source && !from.has(url)) from.set(url, new Set());
    if (source && from.get(url).size < 200) from.get(url).add(source);
    if (known.has(url) || new URL(url).host !== host) return;
    known.add(url);
    if (!mayFetch(robots.robots, BOT, url).allowed) return void skipped.robots.push(url);
    // Filters and calendars make endless addresses of one path. Page 2, 3, 4 of a list lead to real pages.
    const { pathname, searchParams } = new URL(url);
    if (searchParams.size && !offered.has(url)) {
      const paged = [...searchParams].every(([key, value]) => PAGING.test(key) && /^\d+$/.test(value));
      const key = `${paged} ${pathname}`;
      const n = (perPath.get(key) ?? 0) + 1;
      perPath.set(key, n);
      if (n > (paged ? 500 : 15)) return void skipped.variants.push(url);
    }
    queue.push(url);
  };
  want(address(first.url), null);
  const walls = [];
  let stopped = null;
  let nextAt = 0;
  let busy = 0;
  let mapAdded = false;
  const one = async (url) => {
    const wait = nextAt - Date.now();
    nextAt = Math.max(Date.now(), nextAt) + pause;
    if (wait > 0) await new Promise((ok) => setTimeout(ok, wait));
    const isFile = DOCUMENT.test(new URL(url).pathname);
    let a = await get(url, { standIn, method: isFile ? 'HEAD' : 'GET' });
    // One bad moment of a server is no fault of the site.
    if (a.error || (a.status >= 500 && !blockedBy(a))) {
      await new Promise((ok) => setTimeout(ok, 1500));
      a = await get(url, { standIn, method: isFile ? 'HEAD' : 'GET' });
    }
    // Some servers know no HEAD. The first bytes of a normal request tell the same.
    if (isFile && a.status >= 400) a = { ...(await get(url, { standIn, max: 1 })), error: null };
    const page = { url, status: a.status };
    pages.set(url, page);
    if (pages.size % 50 === 0) log(`${many(pages.size, 'page')} read, ${queue.length} waiting`);
    if (a.error) return void (page.error = a.error);
    const wall = blockedBy(a);
    // A log-in is a clear answer and no sign to slow down.
    if (wall?.startsWith('a log-in')) return void (page.login = true);
    walls.push(wall);
    if (wall) {
      page.wall = wall;
      const row = /refusal/.test(wall) ? 10 : 5;
      if (a.status === 429 || (walls.length >= row && walls.slice(-row).every(Boolean))) stopped ??= `the site answered with ${wall}`;
      return;
    }
    page.to = redirectOf(a, url, { standIn });
    if (page.to) return want(page.to, null);
    if (a.status !== 200 || !isHtml(a)) return;
    const html = textOf(a);
    const { doc, rules, words, canonical, me, versions, full, findings } = checkHtml({
      url,
      html,
      headers: a.headers,
      robotsTags: a.robotsTags,
    });
    const text = mainText(html, doc);
    Object.assign(page, {
      html: true,
      title: doc.titles[0]?.text ?? '',
      heading: doc.headings.find((h) => h.level === 1)?.text ?? '',
      described: Boolean(doc.metas.find((m) => m.name === 'description')?.content),
      canonical,
      noindex: isNoindex(rules)?.from ?? null,
      words,
      siteName: doc.metas.find((m) => m.property === 'og:site_name')?.content ?? '',
      // A short page is fine. Few words beside a sign of a missing part are worth a second look.
      later: sentWords(html, text) < THIN ? drawnLater(html) : null,
      print: hash(text),
      me: address(me),
      versions: versions.map((v) => [v.hreflang, address(full(v.href))]),
      markup: checkMarkup(doc, url, report()).types,
      findings: findings.filter((f) => f.state === 'fail' || f.state === 'look'),
      text: text.slice(0, 20_000),
    });
    const addressOf = (href) => onReal(address(full(href)), standIn);
    for (const to of [canonical, ...page.versions.map(([, v]) => v)]) if (to && new URL(to).host === host) want(to, null);
    const styles = doc.links.filter((l) => l.rel.includes('stylesheet')).map((l) => l.href);
    for (const [list, found] of [
      [files.pictures, doc.images],
      [files.code, [...doc.files, ...styles]],
    ])
      for (const src of found) {
        const file = src && addressOf(src);
        if (file && new URL(file).host === host && !list.has(file)) list.set(file, url);
      }
    for (const link of doc.anchors) {
      const to = link.href && addressOf(link.href);
      if (to && !ASSET.test(new URL(to).pathname)) want(to, url);
    }
  };
  await new Promise((done) => {
    const next = () => {
      if (!queue.length && !busy && !mapAdded) {
        // Links first, so that "no link found" means something. Then what only the sitemap knows.
        mapAdded = true;
        for (const url of offered) want(url, null);
      }
      while (busy < 4 && queue.length && pages.size + busy < max && !stopped) {
        busy += 1;
        const url = queue.shift();
        one(url)
          .catch((error) => pages.set(url, { url, status: 0, error: `this script cannot read it: ${error.message}` }))
          .finally(() => {
            busy -= 1;
            next();
          });
      }
      if (!busy && (!queue.length || pages.size >= max || stopped)) done();
    };
    next();
  });
  const silent = [...pages.values()].filter((p) => p.error || p.wall).length;
  const closed = skipped.robots.filter((url) => mayFetch(robots.robots, 'googlebot', url).allowed).length;
  const gaps = [
    stopped && `stopped, ${stopped}`,
    queue.length && `${queue.length} known addresses were not read`,
    !map.complete && 'more than 60 sitemap files',
    silent && `${many(silent, 'page')} gave no answer`,
    closed && `robots.txt closes ${many(closed, 'address')} to this script that Google may read`,
  ].filter(Boolean);
  return {
    start,
    standIn,
    named,
    first: address(first.url),
    origin,
    date: new Date().toISOString(),
    robots,
    map,
    pages,
    from,
    files,
    skipped,
    gaps,
    complete: !gaps.length,
  };
}

// ---------- what the pages say together ----------

/** `/teas/smoked-pine/` and its brothers are one kind: `/teas/*`. */
function kinds(urls) {
  const count = new Map();
  const parent = (path) => path.replace(/[^/]+\/?$/, '');
  for (const url of urls) {
    const p = parent(new URL(url).pathname);
    count.set(p, (count.get(p) ?? 0) + 1);
  }
  return (url) => {
    const { pathname, search } = new URL(url);
    const p = parent(pathname);
    if (pathname === '/') return search ? '/?*' : '/';
    return (p !== '/' && count.get(p) >= 3 ? `${p}*` : pathname) + (search ? '?*' : '');
  };
}

/** `[['/teas/*', 12, 'https://.../teas/a']]`, the largest group first. */
function byKind(urls, kind) {
  const groups = new Map();
  for (const url of urls) groups.set(kind(url), [...(groups.get(kind(url)) ?? []), url]);
  return [...groups]
    .sort((a, b) => b[1].length - a[1].length)
    .map(([k, list]) => (list.length === 1 ? safeUrl(list[0]) : `${k}  ${many(list.length, 'page')}, for example ${safeUrl(list[0])}`));
}

/** The list with one line of proof among the first, where it is always seen. */
const withSample = (lines, sample) => (sample ? [...lines.slice(0, 4), sample, ...lines.slice(4)] : lines);

/** Pages whose words are not those of the page that they name as the main one. Without that page: not those that most of them share. */
function withOtherText(list, target) {
  const wordsOf = (p) => wordSet(`${p.title} ${p.heading} ${p.text}`);
  const sets = list.map(wordsOf);
  const count = new Map();
  for (const set of sets) for (const w of set) count.set(w, (count.get(w) ?? 0) + 1);
  const common = target?.html ? wordsOf(target) : new Set([...count].filter(([, n]) => n > list.length / 2).map(([w]) => w));
  return list.filter((_, i) => [...sets[i]].filter((w) => !common.has(w)).length >= Math.max(5, sets[i].size * 0.15));
}

/** The other ways to write the address of a site: http or https, with and without www. All should lead to one. */
export async function judgeDoors(r, origin, start, ask = follow) {
  const { protocol, host, hostname, port } = new URL(origin);
  if (/^(localhost|[\d.]+|\[.*\])$/.test(hostname) || !hostname.includes('.')) return;
  const doors = [
    ...(port ? [] : [`${protocol === 'https:' ? 'http' : 'https'}://${host}/`]),
    ...(hostname.split('.').length <= 3 ? [`${protocol}//${hostname.startsWith('www.') ? host.slice(4) : `www.${host}`}/`] : []),
  ];
  const found = { same: [], named: [], other: [], open: [], right: [] };
  for (const door of doors) {
    const a = await ask(door);
    // A name that does not exist is no second address.
    if (/ENOTFOUND|ENODATA/.test(a.error ?? '')) continue;
    // Nor is www.shop.example.com, when only a catch-all of the host answers there.
    if (/altnames/.test(a.error ?? '') && hostname.split('.').length === 3 && !hostname.startsWith('www.')) continue;
    if (a.error && protocol === 'http:' && door.startsWith('https:') && !/no complete answer/.test(a.error))
      r.look('HTTPS does not work', 'browsers warn people, and Google prefers the https address', `${door} ${a.error}`);
    else if (a.error || blockedBy(a)) found.open.push(`${door} ${a.error ?? blockedBy(a)}`);
    else if (a.status !== 200) found.open.push(`${door} answers ${a.status}`);
    else if (new URL(a.url).origin === origin) found.right.push(door);
    else {
      const page = isHtml(a) ? checkHtml({ url: a.url, html: textOf(a), headers: a.headers, robotsTags: a.robotsTags }) : null;
      const line = `${door} stays at ${safeUrl(a.url)}`;
      if (page?.canonical && new URL(page.canonical).origin === origin) found.named.push(line);
      else if (page && start?.html && sameText(start.text, mainText(textOf(a), page.doc))) found.same.push(line);
      else found.other.push(line);
    }
  }
  if (found.same.length)
    r.fail(
      'the site answers at several addresses',
      `the same page as ${origin}/. Send all others to one with a permanent redirect (301)`,
      found.same,
    );
  if (found.named.length)
    r.look(
      'other addresses without a redirect',
      `they name ${origin}/ as the main one, so Google can join them. A permanent redirect (301) is clearer`,
      found.named,
    );
  if (found.other.length) r.look('another page at a sister address', 'is it yours, and should it lead here?', found.other);
  if (found.open.length) r.open('other addresses of the site', 'no page there, so it is not clear if they lead here', found.open);
  if (!Object.entries(found).some(([kind, list]) => kind !== 'right' && list.length) && found.right.length)
    r.pass('one address for the site', `${found.right.join(' and ')} lead to ${origin}/`);
}

export async function judge(site, { alike = false } = {}) {
  const r = report();
  const { origin, robots, map, pages, from, skipped, complete } = site;
  const all = [...pages.values()];
  const kind = kinds([...pages.keys(), ...skipped.robots]);
  const html = all.filter((p) => p.html);
  const inMap = map.entries;
  const { host } = new URL(origin);
  const linkedFrom = (url) => [...(from.get(url) ?? [])].filter((f) => f !== url);
  const show = (urls) => byKind(urls, kind);
  const listOf = (url) => new URL(url).pathname.replace(/\/(page\/)?\d+\/?$/, '/').replace(/\/$/, '');

  // robots.txt and sitemaps
  const judgeClosed = () => {
    const google = (url) => mayFetch(robots.robots, 'googlebot', url);
    const shut = [...new Set([...inMap.keys(), ...from.keys(), ...skipped.robots])].filter(
      (u) => new URL(u).host === host && !google(u).allowed,
    );
    const closedBy = (urls) => {
      const lines = [...new Set(urls.map((u) => `line ${google(u).rule.line} (${google(u).rule.path})`))];
      return `Closed by ${lines.slice(0, 3).join(', ')}${lines.length > 3 ? ` and ${lines.length - 3} more` : ''}`;
    };
    const offered = shut.filter((u) => inMap.has(u));
    const usual = shut.filter((u) => !inMap.has(u) && (new URL(u).search || PRIVATE_PATH.test(new URL(u).pathname)));
    const rest = shut.filter((u) => !inMap.has(u) && !usual.includes(u));
    if (offered.length)
      r.fail(
        'sitemap offers what robots.txt forbids',
        `${many(offered.length, 'address')}. Google may not read these pages, so they can hardly be found. ${closedBy(offered)}`,
        show(offered),
        offered,
      );
    if (rest.length)
      r.look(
        'robots.txt shuts Google out of linked pages',
        `${many(rest.length, 'address')}. Right for private parts, wrong for all that should be found. ${closedBy(rest)}`,
        show(rest),
      );
    if (usual.length)
      r.info(
        'closed to Google by robots.txt',
        `${many(usual.length, 'linked address')}, such as carts, log-ins, filters and searches. ${closedBy(usual)}`,
        show(usual),
      );
    if (!offered.length && !rest.length) r.pass('robots.txt lets Google in');
  };
  if (robots.state === 'down') r.fail('robots.txt is down', `${robots.why}. Google stops reading the site while that lasts`);
  else if (robots.state === 'html')
    r.look(
      'robots.txt is a web page',
      'the address gives HTML, so there are no rules. Usual with apps that answer everything with one page',
    );
  else if (robots.state === 'unknown') r.open('robots.txt', robots.why);
  else if (robots.state === 'none') r.info('no robots.txt', robots.why);
  else {
    const shut = mayFetch(robots.robots, 'googlebot', `${origin}/`);
    if (!shut.allowed)
      r.fail('Google is shut out', 'robots.txt forbids Googlebot the start page', `line ${shut.rule.line}: ${shut.rule.path}`);
    else judgeClosed();
    const bots = ['OAI-SearchBot', 'Claude-SearchBot', 'PerplexityBot', 'bingbot'].filter(
      (b) => !mayFetch(robots.robots, b, `${origin}/`).allowed,
    );
    if (bots.length && shut.allowed)
      r.look(
        'search bots shut out',
        'these find pages for ChatGPT, Claude, Perplexity and Bing with Copilot. Right only if the owner wants that',
        bots,
      );
  }
  const half = robots.robots.sitemaps.filter((s) => !/^https?:\/\//i.test(s));
  if (half.length) r.look('sitemap line without a full address', 'in robots.txt it needs https:// and the host', half);
  const goodMaps = map.files.filter((f) => f.kind);
  if (!goodMaps.length && !site.named.length) {
    const walls = map.files.filter((f) => f.error);
    if (walls.length) r.open('sitemap', String(walls[0].error));
    else
      r.look(
        'no sitemap',
        'none in robots.txt and none at the usual addresses. A small, well linked site can live without',
        map.files.map((f) => `${safeUrl(f.url)}: ${f.status === 200 ? 'no sitemap in it' : f.status}`),
      );
  }
  for (const f of map.files) {
    if (f.problems.length) r.fail('sitemap is broken', safeUrl(f.url), f.problems);
    if ((f.from || site.named.includes(f.url)) && !f.kind && !f.problems.length) {
      const [rule, what] = f.from
        ? ['sitemap in the index does not open', 'the index names it, but it cannot be read, so its pages are in no sitemap']
        : ['named sitemap does not open', 'robots.txt or --sitemap names it, but it cannot be read'];
      if (f.error) r.open(rule, `${safeUrl(f.url)}: ${f.error}`);
      else r.fail(rule, what, `${safeUrl(f.url)}: ${f.status === 200 ? 'no sitemap in it' : `answers ${f.status}`}`, [f.url]);
    }
    if (f.early) r.info('white space before <?xml', 'Google can still read the file. Other readers refuse it', safeUrl(f.url));
    if (f.kind !== 'index' && f.entries > 50_000)
      r.fail('sitemap is too long', `${many(f.entries, 'address')}, 50,000 are allowed`, safeUrl(f.url));
    if (f.bytes > 52_428_800) r.fail('sitemap is too large', `${Math.round(f.bytes / 1e6)} MB, 50 MB are allowed`, safeUrl(f.url));
    const dates = f.lastmods.filter(Boolean);
    if (dates.length > 9 && new Set(dates.map((d) => d.slice(0, 16))).size === 1)
      r.look(
        'one date for all pages',
        'the sitemap gives every page the same lastmod, probably the time of the build. Google stops trusting it',
        `${dates[0]} on ${many(dates.length, 'address')}`,
      );
    if (f.lastmods.some((d) => /T\d\d:\d\d/.test(d ?? '') && !/(Z|[+-]\d\d:?\d\d)$/.test(d)))
      r.look('lastmod without a time zone', 'a date with a time needs one', safeUrl(f.url));
  }
  const nested = map.files.filter((f) => f.from && f.kind === 'index').map((f) => f.url);
  if (nested.length)
    r.fail(
      'index inside an index',
      'Google does not read a list of sitemaps that another list names. Name the sitemap files themselves in the upper one',
      nested.map(safeUrl),
      nested,
    );
  const foreign = [...inMap.keys()].filter((u) => strip(new URL(u).host) !== strip(host));
  if (foreign.length)
    (foreign.some((u) => leftover(u, origin)) ? r.fail : r.look)(
      'sitemap names another host',
      `${many(foreign.length, 'address')}`,
      foreign.slice(0, 5).map(safeUrl),
    );

  // Answers
  const startPage = pages.get(site.first);
  if (startPage && startPage.status !== 200 && startPage.status < 500 && !startPage.to && !startPage.wall && !startPage.error)
    r.fail(
      'the start address is no page',
      startPage.login ? 'it asks for a log-in' : `it answers ${startPage.status}`,
      safeUrl(site.first),
      [site.first],
    );
  if (!html.length) r.open('pages', 'not one page was read, so nothing here is said about them');
  const failed = all.filter((p) => p.error || p.wall);
  if (failed.length)
    r.open(
      'pages without an answer',
      `${many(failed.length, 'page')}`,
      failed.slice(0, 5).map((p) => `${safeUrl(p.url)}: ${p.error ?? p.wall}`),
    );
  const doors = all.filter((p) => p.login && linkedFrom(p.url).length);
  if (doors.length) r.info('behind a log-in', `${doors.length} linked pages answer 401`, show(doors.map((p) => p.url)));
  const gone = all.filter((p) => [404, 410].includes(p.status));
  const linkedGone = gone.filter((p) => linkedFrom(p.url).length);
  if (linkedGone.length)
    r.fail(
      'links to pages that are gone',
      `${many(linkedGone.length, 'address')}`,
      linkedGone.map(
        (p) =>
          `${safeUrl(p.url)}  linked from ${safeUrl(linkedFrom(p.url)[0])}${linkedFrom(p.url).length > 1 ? ` and ${linkedFrom(p.url).length - 1} more` : ''}`,
      ),
      linkedGone.map((p) => p.url),
    );
  const mapGone = gone.filter((p) => inMap.has(p.url)).map((p) => p.url);
  if (mapGone.length) r.fail('sitemap names pages that are gone', `${many(mapGone.length, 'address')}`, show(mapGone), mapGone);
  const down = all.filter((p) => p.status >= 500);
  if (down.length)
    r.fail(
      'server errors',
      `${many(down.length, 'page')} answered with an error of the server, also when asked again`,
      down.map((p) => `${p.status} ${safeUrl(p.url)}`),
      down.map((p) => p.url),
    );

  // Redirects: where does the way end?
  const wayOf = (page) => {
    const way = [page.url];
    let p = page;
    while (p?.to) {
      way.push(p.to);
      if (way.indexOf(p.to) < way.length - 1) return { way, broken: 'and so on, without an end' };
      p = pages.get(p.to);
    }
    return { way, broken: p && (p.status >= 500 || [404, 410].includes(p.status)) ? `answers ${p.status}` : null };
  };
  const hopping = all.filter((p) => p.to && (linkedFrom(p.url).length || inMap.has(p.url)));
  const lost = hopping.filter((p) => wayOf(p).broken);
  if (lost.length)
    r.fail(
      'redirects that lead nowhere',
      `${many(lost.length, 'address')}. The way ends at an error, or never ends`,
      lost.map((p) => {
        const { way, broken } = wayOf(p);
        const [source] = linkedFrom(p.url);
        return `${way.map(safeUrl).join(' -> ')} ${broken}  ${source ? `linked from ${safeUrl(source)}` : 'in the sitemap'}`;
      }),
      lost.map((p) => p.url),
    );
  const mapMoved = hopping.filter((p) => inMap.has(p.url) && !lost.includes(p));
  if (mapMoved.length)
    r.look(
      'sitemap names old addresses',
      'they redirect. List the final ones',
      mapMoved.map((p) => `${safeUrl(p.url)} -> ${safeUrl(p.to)}`),
    );
  const moved = hopping.filter((p) => linkedFrom(p.url).length && !lost.includes(p));
  if (moved.length)
    r.info(
      'links that take a detour',
      `${many(moved.length, 'linked address')} with a redirect. Link to the final one when you touch the page`,
      moved.slice(0, 5).map((p) => `${safeUrl(p.url)} -> ${safeUrl(p.to)}`),
    );

  // Index or not
  const out = html.filter((p) => p.noindex);
  const clash = out.filter((p) => inMap.has(p.url));
  if (clash.length)
    r.fail(
      'sitemap and noindex contradict',
      'the sitemap offers these pages, and the pages say that they stay out of Search',
      withSample(show(clash.map((p) => p.url)), clash[0].noindex),
      clash.map((p) => p.url),
    );
  const quiet = out.filter((p) => !inMap.has(p.url));
  if (quiet.length)
    (quiet.length > 9 && quiet.length > html.length / 3 ? r.look : r.info)(
      'kept out by noindex',
      'is each group kept out on purpose?',
      withSample(show(quiet.map((p) => p.url)), quiet[0].noindex),
    );
  // A page with noindex is out of the index anyway, wherever its canonical points.
  const away = html.filter((p) => !p.noindex && p.canonical && p.canonical !== p.url && !leftover(p.canonical, p.url));
  const heap = new Map();
  for (const p of away) heap.set(p.canonical, [...(heap.get(p.canonical) ?? []), p]);
  for (const [target, list] of heap) {
    const paths = new Set(list.map((p) => new URL(p.url).pathname));
    const different = new Set(list.map((p) => p.print)).size;
    // Sort and filter addresses of one path point to one page on purpose.
    if (paths.size < 3 || different < 3 || paths.has(new URL(target).pathname)) continue;
    const own = withOtherText(list, pages.get(target));
    if (own.length >= 3)
      r.fail(
        'many pages, one canonical',
        `${many(own.length, 'page')} with other texts name ${safeUrl(target)} as the main one, so Google may drop them`,
        show(own.map((p) => p.url)),
        own.map((p) => p.url),
      );
    else
      r.look(
        'similar pages, one canonical',
        `${many(list.length, 'page')} with nearly the text of ${safeUrl(target)} name it as the main one. Right for versions of one page, such as the manual of each release. Wrong if people search for one of them`,
        show(list.map((p) => p.url)),
      );
  }
  const laterPages = away.filter(
    (p) =>
      pageNumber(p.url) > 1 &&
      pageNumber(p.canonical) === 1 &&
      listOf(p.url) === listOf(p.canonical) &&
      pages.get(p.canonical)?.print !== p.print,
  );
  if (laterPages.length)
    r.fail(
      'page 2 names page 1 as the main one',
      `${many(laterPages.length, 'page')} of lists. Google may drop them and miss what only they link to. Give each its own address as canonical`,
      laterPages.map((p) => `${safeUrl(p.url)} -> ${safeUrl(p.canonical)}`),
      laterPages.map((p) => p.url),
    );
  /** Why the target of a canonical or hreflang cannot stand for a page, or null. */
  const useless = (url) => {
    const p = pages.get(url);
    if (!p || p.error || p.wall) return null;
    return p.to ? 'redirects' : p.status !== 200 ? `answers ${p.status}` : p.noindex ? 'says noindex' : null;
  };
  const badTarget = away.filter((p) => useless(p.canonical));
  if (badTarget.length)
    r.fail(
      'canonical to a page that does not count',
      `${many(badTarget.length, 'page')} hand themselves over to an address that redirects, is gone or says noindex`,
      badTarget.map((p) => `${safeUrl(p.url)} -> ${safeUrl(p.canonical)} ${useless(p.canonical)}`),
      badTarget.map((p) => p.url),
    );
  const abroad = away.filter((p) => new URL(p.canonical).host !== host);
  if (abroad.length)
    r.look(
      'canonical to another host',
      `${many(abroad.length, 'page')} tell Google to show ${[...new Set(abroad.map((p) => new URL(p.canonical).host))].slice(0, 3).join(', ')} in their place. Right for a copy of a text from there, wrong after a move or for www`,
      show(abroad.map((p) => p.url)),
    );
  const awayInMap = away.filter((p) => inMap.has(p.url) && !badTarget.includes(p) && !abroad.includes(p));
  if (awayInMap.length)
    r.look(
      'sitemap names pages with another canonical',
      'list only the main addresses',
      awayInMap.map((p) => `${safeUrl(p.url)} -> ${safeUrl(p.canonical)}`),
    );

  // Faults of single pages, one line for each kind of page
  const open = html.filter((p) => !p.noindex);
  const rules = new Map();
  for (const p of html)
    for (const found of p.findings) {
      const f =
        found.rule === 'canonical names another language' && pages.get(p.canonical)?.html && sameText(p.text, pages.get(p.canonical).text)
          ? untranslated(found)
          : found;
      if (['noindex', 'canonical is another page'].includes(f.rule) || (p.noindex && f.state === 'look')) continue;
      const key = `${f.state}|${f.rule}|${f.what.replace(/\d+/g, '#')}`;
      const entry = rules.get(key) ?? { ...f, urls: [], sample: f.evidence?.[0] };
      entry.urls.push(p.url);
      rules.set(key, entry);
    }
  for (const { state, rule, what, urls, sample } of rules.values())
    r[state](
      rule,
      urls.length > 1 ? what.replace(/^\d+ words/, 'few or no words') : what,
      withSample(show(urls), sample && `seen: ${sample}`),
      urls,
    );

  const later = open.filter((p) => p.later && !p.findings.some((f) => f.rule === 'almost no text in the HTML'));
  if (later.length)
    r.look(
      'parts drawn only in the browser',
      `${many(later.length, 'page')} with little text in the HTML and a sign that more comes later. Run page-check on these: it counts the words before and after JavaScript`,
      withSample(show(later.map((p) => p.url)), `seen: ${later[0].later}`),
      later.map((p) => p.url),
    );

  // Texts that repeat
  const own = open.filter((p) => !p.canonical || p.canonical === p.url);
  const prints = new Map();
  for (const p of own.filter((x) => x.words > 20)) {
    const key = `${p.title}|${p.heading}|${p.print}`;
    prints.set(key, [...(prints.get(key) ?? []), p]);
  }
  const doubles = [...prints.values()].filter((list) => new Set(list.map((p) => new URL(p.url).pathname)).size > 1);
  if (doubles.length)
    r.look(
      'one page at two addresses',
      `${doubles.length} ${doubles.length > 1 ? 'pages have' : 'page has'} the same text at more than one address, and each address names itself as the main one. Keep one, send the others there with 301 or name it as canonical`,
      doubles.map((list) =>
        list
          .map((p) => safeUrl(p.url))
          .slice(0, 3)
          .join(' and '),
      ),
    );
  const copy = new Set(doubles.flatMap((list) => list.slice(1).map((p) => p.url)));
  const titles = new Map();
  for (const p of own.filter((x) => x.title && !copy.has(x.url))) titles.set(p.title, [...(titles.get(p.title) ?? []), p]);
  // Page 2, 3, 4 of a list may share its title.
  const twice = [...titles].filter(([, list]) => list.length > 1 && new Set(list.map((p) => listOf(p.url))).size > 1);
  if (twice.length)
    r.look(
      'same title on several pages',
      `${twice.length} ${twice.length > 1 ? 'titles' : 'title'}. Give each page its own, or join pages that do the same job`,
      twice
        .sort((a, b) => b[1].length - a[1].length)
        .map(
          ([t, list]) =>
            `"${t.slice(0, 70)}"  ${many(list.length, 'page')}, for example ${list
              .slice(0, 2)
              .map((p) => safeUrl(p.url))
              .join(' and ')}`,
        ),
    );
  else if (open.length > 1) r.pass('each page has its own title');
  const codes = codeTitles(own);
  if (codes.length)
    r.look(
      'title has only initials or a code',
      `${many(codes.length, 'page')}. Start with the full name that people search, then the short form. Right if the short form is what they type`,
      withSample(show(codes.map((p) => p.url)), `seen: "${codes[0].title.slice(0, 70)}"`),
      codes.map((p) => p.url),
    );
  const years = new Map();
  for (const p of open)
    for (const year of new Set(p.title.match(/(?<![\d.,/-])20[1-4]\d(?![\d,/])/g) ?? []))
      years.set(year, [...(years.get(year) ?? []), p.url]);
  if (years.size)
    r.info(
      'a year in the title',
      'true only while the text under it was checked for that year. The year of a law, a report or an edition stays',
      [...years].sort(([a], [b]) => a - b).map(([year, urls]) => `${year}: ${many(urls.length, 'page')}, for example ${safeUrl(urls[0])}`),
    );
  const plain = open.filter((p) => !p.described);
  if (plain.length)
    r.info(
      'no description',
      `${plain.length} of ${many(open.length, 'page')}. Google takes a sentence from the page`,
      show(plain.map((p) => p.url)),
    );
  if (alike) {
    const pairs = nearCopies(open);
    if (pairs.length)
      r.look(
        'nearly the same text',
        'a count of equal word groups, not a rule of Google. A person decides: local facts can make each one useful',
        pairs,
      );
    else r.pass('no near copies');
  }

  // Languages: a pair needs both sides
  // A page with ?sort= names the clean one as canonical, and that one is judged itself.
  const spoken = html.filter((p) => p.versions.length && p.me === p.url);
  const pairs = spoken.flatMap((p) => p.versions.filter(([, to]) => to && to !== p.url).map(([lang, to]) => ({ p, lang, to })));
  const oneWay = pairs.filter(
    ({ p, to }) => !useless(to) && pages.get(to)?.html && !pages.get(to).versions.some(([, back]) => back === p.url),
  );
  if (oneWay.length)
    r.fail(
      'hreflang without a way back',
      'Google ignores these pairs',
      oneWay.map(({ p, lang, to }) => `${safeUrl(p.url)} names ${lang} ${safeUrl(to)}, which does not name it back`),
      oneWay.map(({ p }) => p.url),
    );
  const dead = pairs.filter(({ to }) => useless(to));
  if (dead.length)
    r.fail(
      'hreflang to a page that does not count',
      'Google ignores these pairs',
      dead.map(({ p, lang, to }) => `${safeUrl(p.url)} names ${lang} ${safeUrl(to)}, which ${useless(to)}`),
      dead.map(({ p }) => p.url),
    );
  if (spoken.length && !oneWay.length && !dead.length) r.pass('hreflang pairs');

  // Links
  const lonely = [...inMap.keys()].filter(
    (u) => pages.get(u)?.status === 200 && pages.get(u).html && !linkedFrom(u).length && u !== `${origin}/`,
  );
  if (lonely.length && complete)
    r.look(
      'no link found',
      `${many(lonely.length, 'page')} of the sitemap. No page that was read links there (first HTML only${skipped.variants.length ? `; ${skipped.variants.length} filter addresses were not read` : ''})`,
      show(lonely),
    );
  else if (!complete) r.open('pages without links', 'not everything was read, so a missing link proves nothing');
  else if (inMap.size) r.pass('every page of the sitemap is linked');

  // One door for every address: a shop before its opening, a log-in, a maintenance page
  const door = DOOR.test(new URL(site.first).pathname) ? site.first : null;
  if (door)
    r.look(
      'the site is closed',
      'every visitor is sent to one page, so nothing else can be found. On Shopify: Online Store, Preferences, Store access',
      `${safeUrl(site.start)} -> ${safeUrl(door)}`,
    );

  // An address that cannot exist, at the top and beside each large kind of page: one template can answer 404 and the next 200
  const folders = new Map();
  for (const p of html.filter((x) => x.status === 200)) {
    const { pathname } = new URL(p.url);
    const folder = pathname.replace(/[^/]+\/?$/, '');
    if (pathname !== '/') folders.set(folder, (folders.get(folder) ?? 0) + 1);
  }
  folders.delete('/');
  const largest = [...folders].sort((a, b) => b[1] - a[1]).slice(0, 7);
  const probes = ['/', ...largest.map(([folder]) => folder)].map((folder) => `${origin}${folder}vibe-seo-no-such-page-7f3a91`);
  const soft = [];
  const broken = [];
  const copies = new Set();
  for (const probe of probes) {
    if (door || !mayFetch(robots.robots, BOT, probe).allowed) continue;
    const a = await follow(probe, { standIn: site.standIn });
    if (a.error || blockedBy(a)) r.open('address that does not exist', a.error ?? blockedBy(a));
    else if (a.status === 200) {
      const page = isHtml(a) ? checkHtml({ url: a.url, html: textOf(a), headers: a.headers, robotsTags: a.robotsTags }) : null;
      if (page && isNoindex(page.rules))
        r.info('missing pages answer 200 with noindex', 'Google accepts that. A real 404 is clearer', safeUrl(probe));
      else {
        soft.push(`${safeUrl(probe)} answers 200${a.hops.length ? ` after a redirect to ${safeUrl(a.url)}` : ''}`);
        const print = page && !a.hops.length && hash(mainText(textOf(a), page.doc));
        for (const p of html) if (p.print === print && p.words && new URL(p.url).pathname !== '/') copies.add(p.url);
      }
    } else if (a.status >= 500) broken.push(`${safeUrl(probe)} answers ${a.status}`);
  }
  if (broken.length)
    r.fail(
      'missing pages answer with a server error',
      'they should answer 404 (page not found). Too many server errors slow Google down',
      broken,
      broken,
    );
  if (soft.length)
    r.fail('missing pages answer 200', 'wrong addresses there look like real pages to a search engine. They should answer 404', soft, soft);
  if (copies.size)
    r.fail(
      'real links to a missing page',
      'these show the same text as an address that does not exist',
      [...copies].map(
        (u) =>
          `${safeUrl(u)}${linkedFrom(u).length ? `  linked from ${safeUrl(linkedFrom(u)[0])}` : ''}${inMap.has(u) ? '  in the sitemap' : ''}`,
      ),
      [...copies],
    );
  if (door) r.open('missing pages', 'the site is closed');
  else if (!soft.length && !broken.length && !r.items.some((i) => /does not exist|missing pages/.test(i.rule)))
    r.pass('missing pages answer 404');

  // One address for the site
  if (!site.standIn) await judgeDoors(r, origin, pages.get(site.first));

  // What a page needs to be seen
  for (const [what, bot, list, why] of [
    [
      'pictures',
      ['googlebot-image', 'googlebot'],
      site.files.pictures,
      'Google cannot show them in Images, in product results or beside a result',
    ],
    ['scripts and styles', 'googlebot', site.files.code, 'Google sees the page without them, so text that a script loads may be missing'],
  ]) {
    // Google allows to close files that do not matter, and Cloudflare advises it for its own folder.
    const shut = [...list]
      .filter(([file]) => !new URL(file).pathname.startsWith('/cdn-cgi/'))
      .map(([file, on]) => [file, on, mayFetch(robots.robots, bot, file)])
      .filter(([, , may]) => !may.allowed);
    if (shut.length)
      (shut.length > list.size / 2 && shut.length > 2 ? r.fail : r.look)(
        `robots.txt shuts out ${what}`,
        `${shut.length} of ${list.size} files. ${why}`,
        [
          `line ${shut[0][2].rule.line}: ${shut[0][2].rule.path}`,
          ...shut.slice(0, 3).map(([file, on]) => `${safeUrl(file)} on ${safeUrl(on)}`),
        ],
      );
  }

  if (skipped.variants.length)
    r.look(
      'many addresses of one page',
      `${skipped.variants.length} more addresses with other parameters were not read. Filters and sorting can make endless copies`,
      show(skipped.variants),
    );
  if (!complete) r.open('the rest of the site', `${site.gaps.join('; ')}. Nothing here is said about them`);
  r.open('what Google has stored', 'only Search Console shows which pages are in the index');
  return r.items;
}

/** Pairs whose word groups agree by 85% or more, after numbers and names in the address are taken out. */
function nearCopies(list) {
  const prints = list.slice(0, 600).map((p) => {
    const own = new Set(
      new URL(p.url).pathname
        .toLowerCase()
        .split(/[^a-z]+/)
        .filter((w) => w.length > 3),
    );
    const words = p.text
      .toLowerCase()
      .split(/[^\p{L}\d]+/u)
      .filter((w) => w && !own.has(w));
    return { p, set: new Set(words.map((_, i) => words.slice(i, i + 5).join(' ')).slice(0, -4)) };
  });
  const pairs = [];
  for (const [i, a] of prints.entries())
    for (const b of prints.slice(i + 1)) {
      if (Math.min(a.set.size, b.set.size) < 20 || Math.min(a.set.size, b.set.size) < Math.max(a.set.size, b.set.size) * 0.7) continue;
      let both = 0;
      for (const x of a.set) if (b.set.has(x)) both += 1;
      const share = both / (a.set.size + b.set.size - both);
      if (share >= 0.85) pairs.push([share, `${Math.round(share * 100)}%  ${safeUrl(a.p.url)} and ${safeUrl(b.p.url)}`]);
    }
  return pairs.sort((x, y) => y[0] - x[0]).map(([, line]) => line);
}

// ---------- before and after ----------

/** The live site that a test host stands for. A new domain after a move stands for itself. */
export const standsFor = (start, live) => (isLocal(start) || leftover(start, live) ? live : null);

export const snapshot = (site, findings) => ({
  version: 1,
  start: site.start,
  origin: site.origin,
  date: site.date,
  complete: site.complete,
  gaps: site.gaps,
  findings,
  pages: Object.fromEntries(
    [...site.pages.values()].map(({ url, status, to, title, canonical, noindex, words, versions, markup }) => [
      pathOf(url),
      {
        status,
        to: to && (new URL(to).origin === site.origin ? pathOf(to) : to),
        title,
        canonical: canonical && (new URL(canonical).origin === site.origin ? pathOf(canonical) : canonical),
        noindex: Boolean(noindex),
        words,
        languages: versions?.map(([l]) => l),
        markup,
      },
    ]),
  ),
});

/** What got worse. Pages that only the longer crawl saw are not called lost. */
export function worse(before, now) {
  const r = report();
  const lost = [];
  const add = { status: [], home: [], moved: [], noindex: [], canonical: [], title: [], words: [], languages: [], markup: [] };
  for (const [path, old] of Object.entries(before.pages)) {
    const page = now.pages[path];
    if (old.status !== 200) continue;
    if (!page) {
      lost.push(path);
      continue;
    }
    if (page.status >= 400 || page.status === 0) add.status.push(`${path}: ${old.status} -> ${page.status || 'no answer'}`);
    if (page.to) (page.to === '/' && !/^\/(home|start|index)?(\.\w+)?\/?$/.test(path) ? add.home : add.moved).push(`${path} -> ${page.to}`);
    if (page.status !== 200) continue;
    if (!old.noindex && page.noindex) add.noindex.push(path);
    if (old.canonical !== page.canonical) add.canonical.push(`${path}: ${old.canonical} -> ${page.canonical}`);
    if (old.title !== page.title) add.title.push(`${path}: "${old.title}" -> "${page.title}"`);
    if (old.words > 60 && page.words < old.words / 2) add.words.push(`${path}: ${old.words} -> ${page.words} words`);
    const away = (old.languages ?? []).filter((l) => !page.languages?.includes(l));
    if (away.length) add.languages.push(`${path}: ${away.join(', ')}`);
    const types = (old.markup ?? []).filter((t) => !page.markup?.includes(t));
    if (types.length) add.markup.push(`${path}: ${types.join(', ')}`);
  }
  if (add.status.length) r.fail('pages stopped working', `${many(add.status.length, 'page')}`, add.status);
  if (add.home.length)
    r.fail('pages now go to the start page', `${many(add.home.length, 'page')}. Google treats that like a page that is gone`, add.home);
  if (add.moved.length) r.look('pages now redirect', `${many(add.moved.length, 'page')}. Right if they moved on purpose`, add.moved);
  if (add.noindex.length) r.fail('new noindex', `${many(add.noindex.length, 'page')} left Search`, add.noindex);
  if (add.canonical.length) r.look('canonical changed', `${many(add.canonical.length, 'page')}`, add.canonical);
  if (add.languages.length) r.look('hreflang lost', `${many(add.languages.length, 'page')}`, add.languages);
  if (add.words.length) r.look('less than half of the text', `${many(add.words.length, 'page')}`, add.words);
  if (add.markup.length) r.look('markup lost', `${many(add.markup.length, 'page')}`, add.markup);
  if (add.title.length) r.info('title changed', `${many(add.title.length, 'page')}`, add.title);
  if (lost.length)
    (before.complete && now.complete ? r.look : r.open)(
      'pages not found any more',
      before.complete && now.complete
        ? 'no link and no sitemap leads to them now'
        : 'one of the two crawls was not complete, so this proves nothing',
      lost,
    );
  // A fault that was there before counts again when it reaches more addresses that the old crawl could have seen.
  const had = new Map();
  for (const f of before.findings.filter((x) => x.state === 'fail'))
    had.set(f.rule, new Set([...(had.get(f.rule) ?? []), ...(f.about ?? [])]));
  const couldSee = (url) => before.complete || before.pages[pathOf(url)];
  for (const f of now.findings.filter((x) => x.state === 'fail')) {
    const old = had.get(f.rule);
    const fresh = old ? (f.about ?? []).filter((url) => !old.has(url) && couldSee(url)) : [];
    if (!old) r.items.unshift({ ...f, rule: `new: ${f.rule}` });
    else if (fresh.length)
      r.items.unshift({
        ...f,
        rule: `more: ${f.rule}`,
        what: `${many(fresh.length, 'address')} that did not have it before`,
        evidence: fresh.map(safeUrl),
        about: fresh,
      });
  }
  if (!r.items.some((i) => i.state === 'fail' || i.state === 'look')) r.pass('nothing got worse');
  return r.items;
}

// ---------- a move ----------

/** `old,new` or `old` in each line. The first line may hold names of columns. */
function readMoves(lines, at) {
  const rows = lines
    .filter((line) => line.trim())
    .map((line) => line.split(/[,;\t]/).map((x) => x.trim().replace(/^"|"$/g, '')))
    .filter(([old], i) => i || /[./]/.test(old));
  if (!rows.length) throw usageError('the list has no address');
  if (!at && rows.some(([old]) => old.startsWith('/')))
    throw usageError('the list has paths without a host. Say with --at where to ask, for example --at https://www.example.com');
  return rows.map(([old, to]) => ({ old: old.startsWith('/') ? new URL(old, at).href : webUrl(old), to }));
}

export async function checkMove(lines, at) {
  const r = report();
  const rows = readMoves(lines, at);
  const bad = { gone: [], home: [], wrong: [], soft: [], chain: [], open: [], outside: [], endless: [], stays: [] };
  let right = 0;
  let noTarget = 0;
  let siteMap = null;
  const askAt = (url) => (at ? new URL(pathOf(url), at).href : url);
  /** Host and path. With --at the host is a test host, so only the path can be compared. */
  const place = (url) => (at ? '' : strip(new URL(url).host)) + pathOf(url).replace(/\/$/, '');
  await trustStart(askAt(rows[0].old));
  for (const { old, to: newText } of rows) {
    const a = await follow(askAt(old));
    const end = safeUrl(a.url);
    if (a.endless) {
      bad.endless.push(`${old}: ${a.error}`);
      continue;
    }
    if (a.error || blockedBy(a)) {
      bad.open.push(`${old}: ${a.error ?? blockedBy(a)}`);
      continue;
    }
    if (a.status !== 200) {
      bad.gone.push(`${old} ends at ${end} with ${a.status}`);
      continue;
    }
    const endPath = pathOf(a.url).replace(/\/$/, '');
    // "new.example.com/a" is an address without https://, "/a" is a path.
    const wanted = newText && (newText.startsWith('/') ? new URL(newText, a.url).href : webUrl(newText));
    let ok = true;
    if (wanted && place(a.url) !== place(wanted)) {
      bad.wrong.push(`${old} ends at ${end}, wanted ${newText}`);
      ok = false;
    } else if (!endPath && pathOf(old).replace(/\/$/, '') && !newText) {
      siteMap ??= [...(await loadSitemaps([new URL('/sitemap.xml', a.url).href])).entries.keys()];
      const slug = new URL(old).pathname
        .split('/')
        .filter(Boolean)
        .at(-1)
        ?.replace(/\.\w+$/, '');
      const better = siteMap.find((u) => slug && new URL(u).pathname.split('/').includes(slug));
      bad.home.push(`${old}${better ? `  its page is there: ${safeUrl(better)}` : ''}`);
      ok = false;
    }
    if (!newText && a.hops.length && endPath) noTarget += 1;
    if (!newText && !a.hops.length) {
      bad.stays.push(old);
      ok = false;
    }
    if (a.hops.some((h) => ![301, 308].includes(h.status))) {
      bad.soft.push(`${old}: ${a.hops.map((h) => h.status).join(', ')}`);
      ok = false;
    }
    if (a.hops.length > 3) bad.chain.push(`${old}: ${a.hops.length} redirects`);
    if (isHtml(a)) {
      const page = checkHtml({ url: a.url, html: textOf(a), headers: a.headers, robotsTags: a.robotsTags });
      if (isNoindex(page.rules)) {
        bad.outside.push(`${end} says noindex`);
        ok = false;
      }
    }
    if (ok) right += 1;
  }
  if (bad.endless.length) r.fail('the redirects never end', `${bad.endless.length} of ${rows.length}`, bad.endless);
  if (bad.gone.length) r.fail('old address is lost', `${bad.gone.length} of ${rows.length}`, bad.gone);
  if (bad.wrong.length) r.fail('ends at another page than wanted', `${bad.wrong.length} of ${rows.length}`, bad.wrong);
  if (bad.home.length)
    r.fail(
      'sent to the start page',
      `${bad.home.length} of ${rows.length}. Google treats that like a page that is gone. Send each to the page that took its place, or answer 404 or 410`,
      bad.home,
    );
  if (bad.outside.length)
    r.fail('ends at a page that is kept out', 'the redirect is right, the target is not in Search', [...new Set(bad.outside)]);
  if (bad.soft.length) r.look('redirect is not permanent', 'for a move use 301 or 308', bad.soft);
  if (bad.chain.length) r.look('long chain', 'send the first straight to the last', bad.chain);
  if (bad.open.length) r.open('no clear answer', `${bad.open.length} of ${rows.length}`, bad.open);
  if (noTarget)
    r.open(
      'is it the right page?',
      `${many(noTarget, 'address')} end somewhere, but the list does not say where they should end. Add the new address after a comma`,
    );
  if (bad.stays.length)
    r.look(
      'old address still answers itself',
      `${bad.stays.length} of ${rows.length}, without a redirect. Right only if the page keeps this address`,
      bad.stays,
    );
  if (right) r.pass(`${right} of ${rows.length} old addresses arrive${at ? ' (only paths were compared)' : ''}`);
  return r.items;
}

// ---------- command ----------

const exitCode = (items, complete = true, read = true) => (items.some((i) => i.state === 'fail') ? 1 : !read ? 2 : complete ? 0 : 3);

await runMain(
  import.meta.url,
  USAGE,
  {
    max: { type: 'string', default: '300' },
    delay: { type: 'string', default: '100' },
    sitemap: { type: 'string', multiple: true },
    save: { type: 'string' },
    compare: { type: 'string' },
    as: { type: 'string' },
    alike: { type: 'boolean' },
    redirects: { type: 'string' },
    at: { type: 'string' },
    json: { type: 'boolean' },
  },
  async (values, [start]) => {
    if (values.redirects) {
      const items = await checkMove(readText(values.redirects).split(/\r?\n/), values.at && webUrl(values.at));
      if (values.json) console.log(JSON.stringify(items, null, 2));
      else printReport(items, { evidence: 20 });
      return exitCode(items, !items.some((i) => i.state === 'open'));
    }
    if (!start) throw usageError('which site?');
    const before = values.compare && JSON.parse(readText(values.compare));
    const site = await crawl(webUrl(start), {
      max: wholeNumber(values.max, '--max', 1),
      delay: wholeNumber(values.delay, '--delay'),
      sitemaps: values.sitemap,
      as: values.as ? new URL(webUrl(values.as)).origin : before && standsFor(webUrl(start), before.origin),
      log: (t) => console.error(t),
    });
    if (site.endless) {
      say(`FAIL: ${start} never arrives: ${site.unread}, without cookies like Googlebot.`);
      return 1;
    }
    if (site.unread) {
      say(`NOT CHECKED: ${start} answers with ${site.unread}. It says nothing about the site.`);
      return 2;
    }
    const findings = await judge(site, { alike: values.alike });
    const now = snapshot(site, findings);
    if (values.save) fs.writeFileSync(values.save, JSON.stringify(now, null, 1));
    const items = before ? worse(before, now) : findings;
    if (values.json) console.log(JSON.stringify({ ...now, findings: items }, null, 2));
    else {
      const pages = [...site.pages.values()];
      say(
        `${site.origin}  ${site.date.slice(0, 16).replace('T', ' ')} UTC\n${many(pages.length, 'address')} read (${many(pages.filter((p) => p.html).length, 'page')}), ${site.map.entries.size} in the sitemap, ${site.complete ? 'complete' : 'NOT complete'}. First HTML only, as ${USER_AGENT.match(/VibeSEO\/[\d.]+/)[0]}.`,
      );
      if (before) say(`Compared with ${before.date.slice(0, 16).replace('T', ' ')} UTC`);
      printReport(items);
    }
    if (site.standIn && !values.json) say(`\nRead from ${site.standIn.copy}, as if it were ${site.standIn.real}`);
    return exitCode(
      items,
      site.complete,
      [...site.pages.values()].some((p) => p.html),
    );
  },
);

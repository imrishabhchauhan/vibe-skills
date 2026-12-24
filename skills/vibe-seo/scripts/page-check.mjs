#!/usr/bin/env node
// Reads one page the way a search engine and an AI crawler get it, and says what is proven, what needs a look and what was not checked.
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { checkMarkup } from './lib-markup.mjs';
import {
  address,
  blockedBy,
  bytesBefore,
  countWords,
  follow,
  GOOGLE_READS,
  hreflangProblem,
  isHtml,
  isLocal,
  isNoindex,
  leftover,
  loadRobots,
  mainText,
  mayFetch,
  onReal,
  printReport,
  readHtml,
  readText,
  report,
  robotsRules,
  rulesFor,
  runMain,
  safeUrl,
  sameText,
  say,
  standInOf,
  textOf,
  trustStart,
  usageError,
  webUrl,
} from './lib.mjs';

const USAGE = `Usage: node page-check.mjs <url> [options]
  --rendered <file>   HTML after JavaScript, saved from a browser, instead of starting one
  --no-browser        do not start a browser; what needs one is "not checked"
  --url <address>     read <url> as if it were this address. A copy on localhost or a preview host whose canonical names
                      the live site is read like that by itself
  --json              print JSON

Reads the first HTML, the headers, robots.txt, the canonical and the hreflang targets. Then it compares with the page after
JavaScript, if Chrome, Edge, Chromium or Brave is on this computer (CHROME_PATH names another one). There the scripts of the
page run as in a normal visit, so its statistics can count one; --no-browser avoids that. It reads the page that you name even
if robots.txt forbids it.
Exit code: 0 no proven fault, 1 at least one, 2 the page could not be read.`;

const TEMPLATE_TITLES =
  /^(vite( \+ (react|vue|svelte|preact|solid|lit|ts)(-ts| \+ ts)?)?|react app|create next app|vue app|untitled( document| page)?|just another wordpress site)$/i;
const EMPTY_TITLES =
  /^(home|homepage|start|index|document|page|new page|my site|title|next\.?js( app)?|angular|astro|nuxt( app)?|sveltekit)$/i;
const TEMPORARY = new Set([302, 303, 307]);
const LOCALE_PATH = /^\/[a-z]{2}([-_/][a-z]{2})?(\/|$)/i;
const AI_SEARCH = ['OAI-SearchBot', 'Claude-SearchBot', 'PerplexityBot'];

// ---------- the page after JavaScript ----------

function findBrowser() {
  const { env, platform } = process;
  const places =
    platform === 'win32'
      ? [env.ProgramFiles, env['ProgramFiles(x86)'], env.LOCALAPPDATA]
          .filter(Boolean)
          .flatMap((d) =>
            [
              'Google/Chrome/Application/chrome.exe',
              'Microsoft/Edge/Application/msedge.exe',
              'BraveSoftware/Brave-Browser/Application/brave.exe',
            ].map((p) => path.join(d, p)),
          )
      : platform === 'darwin'
        ? ['Google Chrome', 'Microsoft Edge', 'Chromium', 'Brave Browser', 'Helium'].map(
            (n) => `/Applications/${n}.app/Contents/MacOS/${n}`,
          )
        : (env.PATH ?? '')
            .split(':')
            .flatMap((d) =>
              ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge', 'brave-browser'].map((n) =>
                path.join(d, n),
              ),
            );
  return [env.CHROME_PATH, ...places].find((p) => p && fs.existsSync(p));
}

/** The document after scripts ran, printed by an installed browser. It waits for up to 6 s of page time. */
export async function render(url) {
  const browser = findBrowser();
  if (!browser) return { error: 'no Chrome, Edge, Chromium or Brave was found (CHROME_PATH can name the file)' };
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'page-check-'));
  const flags = [
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    '--mute-audio',
    // A new profile needs no password store. Without these two a Mac asks for one, or waits for it without end.
    '--use-mock-keychain',
    '--password-store=basic',
    `--user-data-dir=${profile}`,
    '--virtual-time-budget=6000',
    '--timeout=20000',
    '--dump-dom',
    url,
  ];
  const result = await new Promise((resolve) =>
    execFile(browser, flags, { timeout: 40_000, maxBuffer: 100_000_000, windowsHide: true }, (error, stdout) =>
      resolve(
        /<html/i.test(stdout)
          ? { html: stdout }
          : { error: `the browser gave no page${error ? ` (${String(error.message).split('\n')[0].slice(0, 80)})` : ''}` },
      ),
    ),
  );
  fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  return result;
}

// ---------- the checks ----------

const canonicals = (doc) => doc.links.filter((l) => l.rel.includes('canonical') && !l.hreflang && !l.media && !l.type);
const same = (a, b) => address(a) === address(b);
/** A zone like CET is unknown to JavaScript. Without it the day is still right, give or take one. */
const dateOf = (text) => Date.parse(text) || Date.parse(text.replace(/\s+[A-Z]{2,5}$/, '')) + 864e5;

/** Everything that one HTML file and its headers show, without another request. */
export function checkHtml({ url, html, headers = {}, robotsTags = [] }, r = report()) {
  const doc = readHtml(html);
  const rules = robotsRules(doc, robotsTags);
  const words = countWords(doc.text);
  const full = (href) => URL.parse(href, URL.parse(doc.base ?? '', url)?.href ?? url)?.href ?? null;

  // Is it kept out?
  const noindex = isNoindex(rules);
  if (noindex)
    r.look(
      'noindex',
      'Google leaves this page out of Search. Right for thank-you, account and test pages, wrong for all others',
      noindex.from,
    );
  else r.pass('no noindex');
  const leave = rulesFor(rules, 'googlebot').find((x) => x.rule.startsWith('unavailable_after:'));
  const leaveAt = leave && dateOf(leave.rule.slice('unavailable_after:'.length).toUpperCase());
  if (leaveAt < Date.now()) r.fail('unavailable_after has passed', 'the page asks Google to drop it after a date that is over', leave.from);
  else if (leave)
    r.info('unavailable_after', Number.isNaN(leaveAt) ? 'the date cannot be read' : 'the page leaves Search on that day', leave.from);
  const bing = !noindex && isNoindex(rules, 'bingbot');
  if (bing) r.look('noindex for Bing', 'Bing leaves this page out, and with it Copilot', bing.from);
  const snippet = rulesFor(rules, 'googlebot').filter((x) => /^(nosnippet|max-snippet:0)$/.test(x.rule));
  if (snippet.length)
    r.look(
      'no snippet',
      'Google shows no text of this page and does not use it in AI Overviews and AI Mode',
      snippet.map((x) => x.from),
    );
  const oldAi = rules.filter((x) => /^(noarchive|nocache)$/.test(x.rule) && x.bot !== 'googlebot');
  if (oldAi.length && !rules.some((x) => x.rule.startsWith('ai-grounding:')))
    r.look(
      'noarchive',
      'if this keeps the page out of Copilot: from 1 March 2027 it does not, and earlier if Bing finds one of its new AI rules on the site. The new rule is ai-grounding:disallow',
      oldAi.map((x) => x.from),
    );

  // Which address is the main one?
  const canon = canonicals(doc);
  const targets = [...new Set(canon.map((c) => full(c.href)))];
  const linkHeader = /<([^>]+)>\s*;[^,]*rel="?canonical/i.exec(headers.link ?? '')?.[1];
  if (linkHeader) {
    const named = URL.parse(linkHeader, url)?.href ?? null;
    if (!targets.some((t) => same(t, named))) targets.push(named);
  }
  const inHead = canon.find((c) => c.where === 'head');
  const again = (c) => inHead && same(full(c.href), full(inHead.href));
  const outside = canon.filter((c) => c.where === 'body' && !again(c));
  if (canon.some((c) => c.where === 'body' && again(c)))
    r.info('canonical twice', 'the second one stands in the body and does not count. It names the same address, so nothing is lost');
  const streamed = !doc.headEndedBy && /self\.__next_f\b|\bdata-vinext-streamed/.test(html);
  if (outside.length) {
    const by =
      doc.headEndedBy && doc.headEndedBy.at < outside[0].at ? `${doc.headEndedBy.by} ends the head before it` : 'it stands after the head';
    // Next.js and vinext send these tags later, into the body, when a page is streamed.
    if (streamed)
      r.look(
        'canonical streamed into the body',
        'Next.js says that Google copes with it, Google writes that it counts only in <head>. URL Inspection shows which one Google took',
        outside.map((c) => c.href),
      );
    else
      r.fail(
        'canonical outside the head',
        `Google accepts it only in <head>; here ${by}`,
        outside.map((c) => c.href),
      );
  }
  if (targets.length > 1)
    r.fail('several canonicals', 'they name different addresses, so Google may ignore all of them', targets.map(String));
  else if (targets[0] === null) r.fail('canonical cannot be read', 'it is no address', canon[0]?.href ?? linkHeader);
  else if (/^(www\.|[\w-]+\.(com|org|net|de|in|io|co)\/)/i.test(canon[0]?.href ?? ''))
    r.fail(
      'canonical without https://',
      'so it means a folder of this site, not that address',
      `${canon[0].href} is read as ${targets[0]}`,
    );
  else if (targets.length) {
    if (leftover(targets[0], url))
      r.fail('canonical to a test host', 'the page tells Google that the main version is on another, not public site', targets[0]);
    else if (new URL(targets[0]).hash) r.fail('canonical with a #', 'the part after # does not count', targets[0]);
    else if (same(targets[0], url)) r.pass('canonical is this page');
    else r.look('canonical is another page', 'this page asks Google to show the other one in its place', targets[0]);
    if (canon.length && !/^https?:\/\//i.test(canon[0].href))
      r.info('canonical is relative', 'it works, a full address is safer', canon[0].href);
  } else r.info('no canonical', 'Google chooses by itself. Add one when the same page has several addresses');

  // Title and texts
  const titles = doc.titles;
  if (!titles.length || !titles[0].text) r.fail('no title', titles.length ? 'the title is empty' : 'the HTML has no <title>');
  else if (TEMPLATE_TITLES.test(titles[0].text)) r.fail('title of the template', 'it was never written', titles[0].text);
  else if (new Set(titles.map((t) => t.text)).size > 1)
    r.fail(
      'several titles',
      'only one counts, and you do not choose which',
      titles.map((t) => t.text),
    );
  else if (EMPTY_TITLES.test(titles[0].text) && !new URL(url).hostname.includes(titles[0].text.toLowerCase()))
    r.look('title says nothing', 'nobody can tell what the page is about', titles[0].text);
  else r.pass('title');
  const described = doc.metas.filter((m) => m.name === 'description');
  if (described.length > 1)
    r.look(
      'several descriptions',
      'keep one',
      described.map((m) => m.content),
    );
  else if (!described[0]?.content) r.info('no description', 'Google takes a sentence from the page');
  if (!doc.headings.some((h) => h.level === 1 && h.text))
    r.info('no main heading', 'the HTML has no h1 with text. Google does not need one, readers do');
  const linked = doc.anchors.filter((a) => a.href && !/^(#|javascript:|mailto:|tel:)/i.test(a.href));
  // A short page is fine. Few words, scripts and hardly a link look like an app that draws itself later.
  if (words < 30 && doc.scripts && linked.length < 3)
    r.look(
      'almost no text in the HTML',
      `${words} words without JavaScript. Google can run it later; most AI crawlers and link previews cannot`,
      `${doc.scripts} scripts, ${linked.length} links`,
    );
  else r.pass('text in the HTML');

  // Links
  if (!linked.length && !noindex) r.look('no links', 'no <a href> in the HTML. Google follows only those');
  if (doc.fakeLinks.length)
    r.look(
      'links that are no links',
      'elements with a click but no <a href> are not followed',
      doc.fakeLinks.map((f) => `<${f.tag}> at character ${f.at}`),
    );

  // Size
  const size = Buffer.byteLength(html);
  if (size > GOOGLE_READS) {
    const late = [
      ...canon.map((c) => ['canonical', c.at]),
      ...doc.jsonld.map((j) => ['JSON-LD', j.at]),
      ...doc.headings.slice(-1).map((h) => ['last heading', h.at]),
    ].filter(([, at]) => bytesBefore(html, at) > GOOGLE_READS);
    r.fail(
      'larger than Google reads',
      `the HTML has ${(size / 1e6).toFixed(1)} MB, Google reads the first 2 MB`,
      late.length ? `not read: ${late.map(([what]) => what).join(', ')}` : 'the end is not read',
    );
  } else r.pass('size');

  // Languages. Only the main address needs them: a page with ?sort= or ?utm_source= names the clean one as canonical.
  const main = targets.length === 1 && targets[0] ? targets[0] : url;
  let me = url;
  const versions = doc.links.filter((l) => l.rel.includes('alternate') && l.hreflang);
  if (versions.length) {
    const wrong = versions.map((v) => [v, hreflangProblem(v.hreflang)]).filter(([, why]) => why);
    if (wrong.length)
      r.fail(
        'hreflang code',
        'Google ignores these codes for a language or country',
        wrong.map(([v, why]) => `${v.hreflang} ${why}`),
      );
    if (versions.some((v) => !/^https?:\/\//i.test(v.href)))
      r.fail(
        'hreflang address',
        'it needs full addresses',
        versions.filter((v) => !/^https?:\/\//i.test(v.href)).map((v) => v.href),
      );
    if (versions.some((v) => v.where === 'body') && !streamed)
      r.fail(
        'hreflang outside the head',
        'it counts only in <head>',
        versions.filter((v) => v.where === 'body').map((v) => v.hreflang),
      );
    const lists = (address) => versions.find((v) => same(full(v.href), address));
    if (!lists(url)) me = main;
    else if (!same(main, url) && lists(main) && lists(main).hreflang !== 'x-default')
      r.fail(
        'canonical names another language',
        'this page lists itself as a version of its own, and its canonical hands it over to the other one. Google may drop it. Each language names itself',
        `${lists(url).hreflang} ${url} -> ${lists(main).hreflang} ${main}`,
      );
    if (!lists(me))
      r.fail(
        'hreflang without this page',
        'every version must also list itself',
        versions.map((v) => `${v.hreflang} ${v.href}`),
      );
  }

  // Other addresses that were left from a test
  const share = doc.metas.filter((m) => /^og:(url|image)$/.test(m.property));
  const strange = [...share.map((m) => [m.property, m.content]), ...versions.map((v) => [`hreflang ${v.hreflang}`, v.href])].filter(
    ([, v]) => leftover(v, url),
  );
  // Pictures may live on the public host of another company with such a name.
  const site = new URL(url).hostname.replace(/^www\./, '');
  const isPicture = ([name, v]) => name === 'og:image' && !isLocal(v) && !new URL(v).hostname.endsWith(site);
  const wrongHost = strange.filter((x) => !isPicture(x));
  if (strange.some(isPicture))
    r.look('share picture on a test host', 'open it without a log-in: if it shows, all is well', strange.find(isPicture)[1]);
  if (wrongHost.length)
    r.fail(
      'address of a test host',
      'left over from development',
      wrongHost.map(([k, v]) => `${k}: ${v}`),
    );
  const refresh = doc.metas.find((m) => m.equiv === 'refresh' && /url\s*=/i.test(m.content));
  if (refresh) r.look('forwards by meta refresh', 'a redirect of the server (301 or 308) is clearer', refresh.content);

  checkMarkup(doc, url, r);
  return { doc, rules, words, canonical: address(targets[0]), me, versions, full, findings: r.items };
}

/** Google allows a canonical in another language for a page that has no text of its own language yet. */
export const untranslated = (finding) => ({
  ...finding,
  state: 'look',
  rule: 'not translated yet',
  what: 'the text is the one of the other language, and the canonical names that page. Right until the translation exists. Then each language names itself',
});

function compare(raw, late, r) {
  const main = (d) => canonicals(d).map((c) => URL.parse(c.href, raw.url)?.href)[0] ?? null;
  const before = isNoindex(raw.rules);
  const after = isNoindex(robotsRules(late, raw.robotsTags));
  if (before && !after)
    r.fail('noindex removed by JavaScript', 'Google may stop at the noindex of the first HTML and never run the script', before.from);
  if (!before && after) r.look('noindex added by JavaScript', 'the page is kept out once the script runs', after.from);
  const [a, b] = [main(raw.doc), main(late)];
  if (a && b && a !== b)
    r.fail('canonical changed by JavaScript', 'it must be the same in the first HTML, or be missing there', [`first: ${a}`, `later: ${b}`]);
  else if (!a && b) r.info('canonical only after JavaScript', b);
  const lateCanonical = canonicals(late).filter((c) => c.where === 'body');
  if (lateCanonical.length && !canonicals(raw.doc).some((c) => c.where === 'body'))
    r.look(
      'canonical outside the head after JavaScript',
      'a script put it into the body. Google accepts it only in <head>',
      lateCanonical.map((c) => c.href),
    );
  const words = countWords(late.text);
  if (words >= 30 && raw.words < words * 0.4)
    r.look(
      'text needs JavaScript',
      `${raw.words} words in the HTML, ${words} after JavaScript. Google can read them later; most AI crawlers and link previews see only the first number`,
      `starts with: ${late.text.slice(0, 90)}`,
    );
  else r.pass('same text with and without JavaScript');
  const links = (d) => d.anchors.filter((x) => x.href && !/^(#|javascript:)/i.test(x.href)).length;
  if (links(late) > 5 && links(raw.doc) < links(late) * 0.4)
    r.look('links need JavaScript', `${links(raw.doc)} links in the HTML, ${links(late)} after JavaScript`);
  const types = checkMarkup(late, raw.url, report()).types.filter((t) => !raw.types.includes(t));
  if (types.length)
    r.info(
      'markup only after JavaScript',
      'it is there, but not in the first HTML. For products Google advises the first HTML',
      types.join(', '),
    );
  return words;
}

export async function checkPage(target, { rendered, browser = true, as } = {}) {
  const r = report();
  await trustStart(target);
  const answer = await follow(target);
  const named = !answer.error && isHtml(answer) ? address(canonicals(readHtml(textOf(answer)))[0]?.href, answer.url) : null;
  const copy = new URL(answer.url).origin;
  const standIn = as ? { real: new URL(as).origin, copy } : standInOf(answer.url, named);
  const url = as ?? onReal(answer.url, standIn);
  const facts = {
    asked: safeUrl(target),
    url: safeUrl(url),
    status: answer.status,
    hops: answer.hops.map((h) => `${h.status} ${safeUrl(h.url)} -> ${safeUrl(h.to)}`),
    checked: new Date().toISOString(),
  };
  if (answer.endless) {
    r.fail('the redirects never end', `${answer.error}, without cookies like Googlebot. Nobody gets to a page`, facts.hops);
    return { ...facts, findings: r.items };
  }
  const wall = !answer.error && blockedBy(answer);
  if (answer.error || wall) return { ...facts, unread: answer.error ?? wall, findings: r.items };

  if (standIn && !as) r.info('a test copy', `read as if it were ${standIn.real}, the host in its canonical`, copy);
  if (answer.status === 404 || answer.status === 410)
    r.look('page is gone', `it answers ${answer.status}. Google drops it. Right only if it has no replacement`);
  else if (answer.status !== 200) r.fail('status', `it answers ${answer.status}, not 200`);
  else r.pass('status 200');
  if (answer.hops.length > 1)
    r.look('redirect chain', `${answer.hops.length} redirects one after the other. Send the first straight to the last`, facts.hops);
  const soft = answer.hops.filter((h) => TEMPORARY.has(h.status));
  if (soft.length && LOCALE_PATH.test(new URL(answer.url).pathname))
    r.info(
      'sent to a country or language version',
      'by your place or language. Googlebot comes mostly from the US and names no language: each version needs an address that opens without this',
      facts.hops,
    );
  else if (soft.length)
    r.look(
      'temporary redirect',
      'for an address that moved for good use 301 or 308',
      soft.map((h) => `${h.status} ${safeUrl(h.url)}`),
    );
  if (!isHtml(answer)) {
    r.info('not an HTML page', String(answer.headers['content-type']));
    return { ...facts, findings: r.items };
  }

  // robots.txt decides who may read the page at all.
  const { state, robots, why } = await loadRobots(new URL(url).origin, { standIn });
  const google = mayFetch(robots, 'googlebot', url);
  if (state === 'unknown') r.open('robots.txt', why);
  else if (state === 'down') r.fail('robots.txt is down', `${why}. Google stops reading the site while that lasts`);
  else if (!google.allowed)
    r.look(
      'blocked for Google',
      'robots.txt forbids Googlebot to read this page. The address can still show up in Search, without a text',
      `line ${google.rule.line}: ${google.rule.path}`,
    );
  else r.pass('robots.txt lets Google in');
  if (state === 'rules') {
    const shut = AI_SEARCH.filter((bot) => !mayFetch(robots, bot, url).allowed);
    if (shut.length && google.allowed)
      r.look(
        'blocked for AI search',
        'these bots find pages for the answers of ChatGPT, Claude and Perplexity. They are not the ones for training',
        shut,
      );
  }

  const html = textOf(answer);
  const page = checkHtml({ url, html, headers: answer.headers, robotsTags: answer.robotsTags }, r);
  if (!google.allowed && isNoindex(page.rules))
    r.fail(
      'noindex that nobody can see',
      'robots.txt stops Google before it can read the noindex, so the address may stay in Search. Allow the page until it is gone',
    );

  // The canonical and the other languages must be real pages that agree.
  if (page.canonical && !same(page.canonical, url) && !leftover(page.canonical, url)) {
    const target = await follow(page.canonical, { standIn });
    const tdoc = target.status === 200 && isHtml(target) ? readHtml(textOf(target)) : null;
    if (target.error || blockedBy(target)) r.open('canonical target', target.error ?? blockedBy(target));
    else if (target.status !== 200) r.fail('canonical target', `it answers ${target.status}`, page.canonical);
    else if (target.hops.length) r.fail('canonical target', 'it redirects', `${page.canonical} -> ${target.url}`);
    else if (tdoc && isNoindex(robotsRules(tdoc, target.robotsTags))) r.fail('canonical target', 'it says noindex', page.canonical);
    const abroad = r.items.findIndex((i) => i.rule === 'canonical names another language');
    if (tdoc && abroad >= 0 && sameText(mainText(html, page.doc), mainText(textOf(target), tdoc)))
      r.items[abroad] = untranslated(r.items[abroad]);
  }
  const others = page.versions
    .map((v) => ({ ...v, to: address(page.full(v.href)) }))
    .filter((v) => v.to && !same(v.to, url) && !same(v.to, page.me));
  if (others.length) {
    const unique = [...new Map(others.map((v) => [v.to, v])).values()].slice(0, 12);
    const answers = [];
    while (answers.length < unique.length)
      answers.push(...(await Promise.all(unique.slice(answers.length, answers.length + 3).map((v) => follow(v.to, { standIn })))));
    const bad = [];
    const mute = [];
    for (const [i, a] of answers.entries()) {
      const name = `${unique[i].hreflang} ${unique[i].to}`;
      if (a.error || blockedBy(a)) mute.push(`${name}: ${a.error ?? blockedBy(a)}`);
      else if (a.hops.some((h) => TEMPORARY.has(h.status))) mute.push(`${name}: sends visitors on, maybe because of their country`);
      else if (a.status !== 200 || a.hops.length) bad.push(`${name}: ${a.hops.length ? 'redirects' : `answers ${a.status}`}`);
      else if (!readHtml(textOf(a)).links.some((l) => l.hreflang && same(URL.parse(l.href, a.url)?.href, page.me)))
        bad.push(`${name}: does not link back`);
    }
    if (bad.length) r.fail('hreflang pairs', 'Google ignores a pair when one side is missing', bad);
    if (mute.length) r.open('hreflang pairs', 'no clear answer from these', mute);
    if (!bad.length && !mute.length) r.pass('hreflang pairs');
  }

  // After JavaScript
  const raw = { ...page, url, robotsTags: answer.robotsTags, types: checkMarkup(page.doc, url, report()).types };
  let late = null;
  if (rendered) late = { html: readText(rendered) };
  else if (browser && answer.status === 200) late = await render(answer.url);
  if (late?.html) facts.wordsAfterJavaScript = compare(raw, readHtml(late.html), r);
  else r.open('the page after JavaScript', `${late?.error ?? 'no browser was started'}. Everything here is from the first HTML`);
  r.open(
    'what Google has stored',
    'only Search Console (URL Inspection) shows if the page is in the index and which canonical Google chose',
  );
  return {
    ...facts,
    title: page.doc.titles[0]?.text ?? null,
    words: page.words,
    bytes: Buffer.byteLength(html),
    markup: raw.types,
    findings: r.items,
  };
}

await runMain(
  import.meta.url,
  USAGE,
  { rendered: { type: 'string' }, 'no-browser': { type: 'boolean' }, url: { type: 'string' }, json: { type: 'boolean' } },
  async (values, [target]) => {
    if (!target) throw usageError('which page?');
    const result = await checkPage(webUrl(target), {
      rendered: values.rendered,
      browser: !values['no-browser'],
      as: values.url && webUrl(values.url),
    });
    if (values.json) console.log(JSON.stringify(result, null, 2));
    else {
      say(
        `${result.url}\n${result.checked.slice(0, 16).replace('T', ' ')} UTC, status ${result.status || 'none'}${result.bytes ? `, ${Math.ceil(result.bytes / 1000)} KB HTML, ${result.words} words` : ''}`,
      );
      for (const hop of result.hops) say(`  ${hop}`);
      if (result.unread) say(`\nNOT CHECKED: this answer is ${result.unread}. It says nothing about the page.`);
      else printReport(result.findings);
    }
    if (result.unread) return 2;
    return result.findings.some((f) => f.state === 'fail') ? 1 : 0;
  },
);

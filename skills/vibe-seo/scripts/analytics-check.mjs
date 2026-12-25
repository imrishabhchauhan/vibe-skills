#!/usr/bin/env node
// Reads reports of Google Analytics 4: can the numbers be trusted, which visits bring results, and do they fit to Search Console?
import net from 'node:net';
import { isPrivate, printReport, readText, report, runMain, safeText, usageError } from './lib.mjs';
import {
  days,
  groupBy,
  groupOf,
  joinFiles,
  MEDIUM,
  num,
  pageKey,
  percent,
  plus,
  range,
  readAnalytics,
  share,
  siteOf,
  total,
} from './lib-tables.mjs';
import { openLists, printFacts } from './queries-check.mjs';
import { findSteps } from './traffic-check.mjs';

const USAGE = `Usage: node analytics-check.mjs <report> [more reports] [options]
  <report>           CSV of the Analytics screen, or JSON of its API or of a connector
  --search <file>    the list by page, or by date, of Search Console for the same days (may be given several times)
  --dims <a,b>       what "keys" of Search Console rows mean, for example page
  --json             print JSON

Four reports tell the most (dimensions x metrics, names of the API):
  hostName, sessionSource, sessionMedium, sessionDefaultChannelGroup  x  sessions, engagedSessions, keyEvents, sessionKeyEventRate
  landingPage, hostName, sessionSource, sessionMedium                 x  sessions, engagedSessions, keyEvents, sessionKeyEventRate
  eventName                                                           x  eventCount, keyEvents
  date, hostName, sessionSource, sessionMedium                        x  sessions, screenPageViews
Exit code: 0 read, 2 could not tell.`;

const SUMS = ['sessions', 'engaged', 'keyEvents', 'converted', 'events', 'views', 'revenue'];
const add = (rows) => Object.fromEntries(SUMS.map((k) => [k, total(rows, k)]));
const byMost = (map, key) => [...map].map(([name, rows]) => ({ name, rows, ...add(rows) })).sort((a, b) => b[key] - a[key]);
const visits = (x) => `${num(x.sessions)} visit${x.sessions === 1 ? '' : 's'}`;
const keys = (n) => `${num(n)} key event${n === 1 ? '' : 's'}`;
const for100 = (rate) => `${(100 * rate).toFixed(1)} for 100 visits`;
const bare = (host) => host.toLowerCase().replace(/^www\./, '');
/** The one with the largest sum. */
const largest = (rows, keyOf, count) =>
  [...groupBy(rows, keyOf)].map(([name, list]) => ({ name, n: total(list, count) })).sort((a, b) => b.n - a.n)[0]?.name;
/** The rows of one site: that of Search Console when it is known, otherwise the one with the most visits. */
function ofOneSite(file, rows, searchHost) {
  if (!file.has.includes('hostName')) return { rows, on: '' };
  const hostsOf = (x) => bare(x.hostName);
  const host = rows.some((x) => hostsOf(x) === searchHost) ? searchHost : largest(rows, hostsOf, 'sessions');
  return { rows: rows.filter((x) => hostsOf(x) === host), on: ` on ${host}` };
}

// ---------- what a name stands for ----------

const AI =
  /^((www\.)?(chat\.)?(chatgpt|openai|perplexity|claude|deepseek|grok|copilot|gemini|poe)(\.(com|ai|google\.com|microsoft\.com))?|(www\.)?meta\.ai|chat\.mistral\.ai|you\.com)$/i;
const HOSTED = /\.(vercel\.app|netlify\.app|pages\.dev|workers\.dev|ngrok[\w.-]*|herokuapp\.com|onrender\.com)$/i;
const isIp = (host) => net.isIP(host.replace(/:\d+$/, '')) > 0;
const isLocal = (host) => /^localhost$|\.(local|test|localhost)$|:\d+$/i.test(host) || (isIp(host) && isPrivate(host));
/** "staging.example.com" and "shop-dev.example.com", but not "test.de" and "dev.to": those words are names there. */
const isTest = (host) =>
  isLocal(host) ||
  HOSTED.test(host) ||
  host
    .slice(0, -siteOf(host).length)
    .split('.')
    .some((label) => /^(staging|stage|dev|test|preview|uat|beta)(-|\d|$)|-(staging|stage|dev|test|preview|uat|beta)$/i.test(label));
/** Pages of other companies in the middle of a sign-in or a payment: the visitor comes back, and the sale is credited to them. */
const BETWEEN =
  /(^|\.)(stripe\.com|paypal\.com|razorpay\.com|payu\.(in|com)|cashfree\.com|phonepe\.com|paytm\.(com|in)|ccavenue\.com|klarna\.com|adyen\.com|mollie\.com|afterpay\.com|squareup\.com|accounts\.google\.com|appleid\.apple\.com|login\.microsoftonline\.com|login\.live\.com|auth0\.com|okta\.com)$/i;
/** Google also knows a source: with these names a link gets its channel without any medium. The full list is long, so this is a part. */
const SOURCE =
  /^(www\.|m\.|l\.|lm\.|web\.)?(facebook|fb|instagram|linkedin|lnkd|twitter|x|t|youtube|youtu|whatsapp|pinterest|reddit|tiktok|quora|threads|telegram|snapchat|tumblr|vimeo|e[-_ ]?mail|sms)(\.(com|in|co|net|org|be|it))?$/i;
const NONE = /^\((not set|none|data not available|other|direct)\)$|^$/i;
const FAMILY = {
  ig: 'instagram',
  insta: 'instagram',
  fb: 'facebook',
  meta: 'facebook',
  yt: 'youtube',
  wa: 'whatsapp',
  li: 'linkedin',
  gmb: 'google business',
  gbp: 'google business',
  twitter: 'x',
};
const familyOf = (source) => {
  const first =
    source
      .toLowerCase()
      .split(/[\s._/-]+/)
      .find((w) => !['www', 'm', 'l', 'lm', 'web', 'the'].includes(w)) ?? '';
  return FAMILY[first] ?? first;
};

// ---------- the checks ----------

/** One property can hold several sites, a test copy, and the time before a move. */
function hosts(file, r, facts, searchHost) {
  const rows = file.rows.filter((x) => !NONE.test(x.hostName));
  const list = byMost(
    groupBy(rows, (x) => bare(x.hostName)),
    'sessions',
  );
  const sum = total(list, 'sessions');
  // A small site can live for good at an address of its host, such as name.vercel.app.
  const test = list.filter((x) => isLocal(x.name) || (isTest(x.name) && x.sessions < sum / 2));
  const ip = list.filter((x) => isIp(x.name) && !isLocal(x.name));
  const translated = list.filter((x) => /\.translate\.goog$/.test(x.name));
  const real = list.filter((x) => ![...test, ...ip, ...translated].includes(x));
  const large = real.filter((x) => x.sessions >= sum * 0.02);
  if (test.length)
    r.look(
      'visits of a test copy are counted',
      'take them out with a filter for internal visits, or stop the tag there',
      test.map((x) => `${x.name}: ${visits(x)}`),
    );
  if (ip.length)
    r.look(
      'the site opens under the bare address of its server',
      'a second copy of the site. Let the server answer only for its name',
      ip.map((x) => `${x.name}: ${visits(x)}`),
    );
  if (translated.length)
    r.info(
      'read through Google Translate',
      'people who want another language',
      translated.map((x) => `${x.name}: ${visits(x)}`),
    );
  if (large.length > 1) {
    const when = (x) => {
      const dates = file.has.includes('date') ? x.rows.map((y) => y.date).sort() : [];
      return dates.length ? `, ${dates[0]} to ${dates.at(-1)}` : '';
    };
    r.look(
      'one property, several host names',
      `add a filter for hostName before you compare anything${searchHost ? `. Only ${searchHost} is compared with Search Console here` : ' with Search Console: it knows one site at a time'}`,
      large.map((x) => `${x.name}: ${visits(x)}${when(x)}`),
    );
  }
  facts['host names'] = real.slice(0, 5).map((x) => `${x.name}: ${visits(x)}`);
  return new Set(real.map((x) => x.name));
}

function sources(file, own, r, facts) {
  const rows = file.rows.map((x) => ({
    ...x,
    tagged: !/^(organic|referral|ai-assistant|\(none\))$/i.test(x.medium) && !NONE.test(x.source),
  }));
  const all = add(rows);
  const line = (x) => `${x.name}: ${visits(x)}`;
  const named = (list) =>
    byMost(
      groupBy(list, (x) => safeText(`${x.source} / ${x.medium}`)),
      'sessions',
    ).map(line);

  const self = rows.filter((x) => own.has(bare(x.source)) && x.medium === 'referral');
  if (self.length)
    r.look(
      'the site sends visits to itself',
      'a visit broke in two: a page without the tag, another cookie domain, or a move without the old name in "unwanted referrals"',
      named(self),
    );
  const between = rows.filter((x) => BETWEEN.test(x.source) && x.medium === 'referral');
  if (between.length)
    r.look(
      'a payment or sign-in page gets the credit',
      'name it under "List unwanted referrals" in the settings of the data stream, then the real source stays',
      named(between),
    );
  // "preview.mailerlite.com" is a page of another company.
  const mine = new Set([...own].filter(Boolean).map(siteOf));
  const test = rows.filter((x) => isLocal(x.source) || (isTest(x.source) && mine.has(siteOf(bare(x.source)))));
  if (test.length) r.look('visits that come from a test copy', 'your own work, not visitors', named(test));

  // What an AI service writes into its links is not for the owner to repair.
  const channel = file.has.includes('channel');
  const lost = rows.filter(
    (x) =>
      x.tagged &&
      !x.source.startsWith('(') &&
      !AI.test(x.source) &&
      (channel ? /^unassigned$/i.test(x.channel) : !MEDIUM.test(x.medium) && !SOURCE.test(x.source)),
  );
  if (lost.length)
    r.look(
      'your own links without a medium that Analytics knows',
      `they end in "Unassigned"${channel ? '' : ', by the rules of Google (sessionDefaultChannelGroup in the report would prove it)'}. Write utm_medium as email, social, sms, referral, cpc, affiliate, display, audio, or video. A printed code needs one of these words too`,
      named(lost),
    );
  const names = [
    ...groupBy(
      rows.filter((x) => x.tagged),
      (x) => familyOf(x.source),
    ),
  ].filter(([, list]) => new Set(list.map((x) => `${x.source} / ${x.medium}`)).size > 1);
  if (names.length)
    r.info(
      'one place, several names',
      'keep one list of names for links, in small letters',
      names.map(([name, list]) => `${name}: ${named(list).join(', ')}`),
    );
  const unknown = add(rows.filter((x) => /^\(not set\)$/i.test(x.source)));
  if (unknown.sessions > all.sessions * 0.02)
    r.look(
      'visits without any source',
      `${num(unknown.sessions)} of ${num(all.sessions)}: the tag starts too late on some pages, or events arrive from a server`,
    );

  const kinds = {
    'Google, not paid': (x) => x.source === 'google' && x.medium === 'organic',
    'other search engines': (x) =>
      x.source !== 'google' &&
      (x.medium === 'organic' || /(^|\.)(yahoo|bing|duckduckgo|ecosia|yandex|search\.brave)\./.test(x.source)) &&
      !AI.test(x.source),
    'AI assistants': (x) => AI.test(x.source),
    'no source (typed, apps, mails)': (x) => x.source === '(direct)',
  };
  const seen = new Set();
  const table = Object.entries(kinds).map(([name, test]) => {
    const list = rows.filter((x) => !seen.has(x) && test(x));
    for (const x of list) seen.add(x);
    return { name, list, ...add(list) };
  });
  table.push({ name: 'all others', ...add(rows.filter((x) => !seen.has(x))) });
  // One visitor can cause twenty key events. Only the share of visits with a result can be judged against chance.
  const sure = file.counts.includes('converted');
  const rate = (x) => range(Math.min(x.converted, x.sessions), x.sessions);
  const results = file.counts.includes('keyEvents');
  const success = (x) => {
    const [low, high] = rate(x);
    return [
      results ? `, ${keys(x.keyEvents)}${sure ? '' : ` (${for100(x.keyEvents / x.sessions)})`}` : '',
      sure ? `, ${num(x.converted)} visits with one (true rate between ${share(low)} and ${share(high)})` : '',
    ].join('');
  };
  facts['visits by source'] = table
    .filter((x) => x.sessions)
    .map((x) => {
      const active = file.counts.includes('engaged') ? `, ${share(x.engaged / x.sessions)} engaged` : '';
      return `${x.name}: ${num(x.sessions)}${active}${success(x)}`;
    });
  if (results && !sure)
    r.open(
      'which source brings more results',
      'key events are no visits: one visitor can cause twenty. Ask for sessionKeyEventRate as well, the share of visits with a result',
    );

  const [google, , ai, direct] = table;
  if (ai.sessions) {
    const channels = groupBy(ai.list, (x) => x.channel ?? x.medium);
    r.info(
      'visits from AI assistants',
      `${num(ai.sessions)} by source${channels.size > 1 ? `, spread over ${channels.size} channels, so the channel "AI Assistant" alone is too small` : ''}. Visits without a referrer cannot be seen, and answers of Google itself count as Google`,
      byMost(
        groupBy(ai.list, (x) => x.source),
        'sessions',
      ).map((x) => `${line(x)}${results ? `, ${keys(x.keyEvents)}` : ''}`),
    );
    if (sure && google.sessions && rate(ai)[0] > rate(google)[1])
      r.info(
        'visits from AI assistants bring more results',
        `at least ${share(rate(ai)[0])} against at most ${share(rate(google)[1])} for Google, more than chance. It counts the key events as they are marked now`,
      );
  }
  if (direct.sessions > all.sessions * 0.25 && file.counts.includes('engaged')) {
    const others = { sessions: all.sessions - direct.sessions, engaged: all.engaged - direct.engaged };
    if (direct.engaged / direct.sessions < 0.6 * (others.engaged / others.sessions))
      r.look(
        'many visits without a source leave at once',
        `${num(direct.sessions)} visits (${share(direct.sessions / all.sessions)}), ${share(direct.engaged / direct.sessions)} engaged against ${share(others.engaged / others.sessions)} for the others. Often robots, link previews or untagged links in apps. Look at country, device and landing page before you count them as people`,
      );
  }
}

/** A click or an opened form is a step. A result is what the owner would pay for. */
const STEP = /click|scroll|view|start|open|visit|engagement|step|select|download|impression|^video_/i;
/** At the start of a word: "ebook_view" is no booking, and "unsubscribe" no result. */
const RESULT = {
  test: (name) =>
    /(^|[^a-z])(purchase|generate_lead|submit|sign_?up|register|enrol|book(?!mark)|order|contact|complete|subscribe|call|whatsapp|qualify_lead|close_convert)|submit(ted)?$/i.test(
      name.replace(/([a-z])([A-Z])/g, '$1_$2'),
    ),
};
function eventsOf(file, r, facts) {
  const list = byMost(
    groupBy(file.rows, (x) => x.eventName),
    'events',
  );
  const key = list.filter((x) => x.keyEvents);
  const sum = total(key, 'keyEvents');
  const get = (name) => list.find((x) => x.name === name)?.events ?? 0;
  if (file.counts.includes('keyEvents')) {
    facts['key events'] = key.length
      ? key.sort((a, b) => b.keyEvents - a.keyEvents).map((x) => `${x.name}: ${num(x.keyEvents)}`)
      : 'none is marked';
    const steps = key.filter((x) => STEP.test(x.name) && !RESULT.test(x.name));
    if (steps.length)
      r.look(
        'steps are counted as results',
        `${share(total(steps, 'keyEvents') / sum)} of all key events are clicks or views. Every rate of success is too high with them. Take the mark away in Admin, Key events`,
        steps.map((x) => `${x.name}: ${num(x.keyEvents)}`),
      );
    const unmarked = list.filter((x) => RESULT.test(x.name) && !STEP.test(x.name) && !x.keyEvents);
    if (unmarked.length)
      r.look(
        'these look like results and are not marked',
        'if they are what a visit is for, mark them as key events',
        unmarked.map((x) => `${x.name}: ${num(x.events)}`),
      );
    const part = key.filter((x) => x.keyEvents < x.events * 0.95);
    if (part.length)
      r.info(
        'fewer key events than events',
        'the mark is younger than the days of this report (it never works for the time before), or it counts once for each visit',
        part.map((x) => `${x.name}: ${num(x.keyEvents)} of ${num(x.events)}`),
      );
  }
  if (get('begin_checkout') + get('add_payment_info') && !get('purchase'))
    r.look(
      'a checkout, but never a purchase',
      `${num(get('begin_checkout'))} times begin_checkout and no event "purchase": the sale is not measured, or it happens in another property`,
    );
  const results = list.filter((x) => RESULT.test(x.name) && !STEP.test(x.name) && x.events >= 5);
  if (results.length > 1)
    r.info(
      'several names for a result',
      'ask which one is the true number, and compare it with the orders or requests that really came in',
      results.map((x) => `${x.name}: ${num(x.events)}`),
    );
}

const median = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)] ?? 0;

function time(file, searchHost, r, facts) {
  const { rows, on } = ofOneSite(file, file.rows, searchHost);
  const list = byMost(
    groupBy(rows, (x) => x.date),
    'sessions',
  ).sort((a, b) => a.name.localeCompare(b.name));
  if (list.length < 2) return;
  const [from, to] = [list[0].name, list.at(-1).name];
  facts['days'] = `${from} to ${to}${on}`;
  const have = new Set(list.map((x) => x.name));
  const holes = Array.from({ length: days(from, to) }, (_, i) => plus(from, i)).filter((d) => !have.has(d));
  if (holes.length && total(list, 'sessions') / list.length >= 20)
    r.look('days without a single visit', 'on a site of this size that is a missing tag, not missing people', [
      holes.slice(0, 8).join(', '),
    ]);
  if (file.counts.includes('sessions')) {
    const { change } = findSteps(list.map((x) => ({ date: x.name, clicks: x.sessions })));
    if (change)
      r.look(
        'the number of visits changed for good',
        `${change.date}: ${num(change.before)} a day before, ${num(change.after)} after. Ask first what was released that day: tag, consent banner, redirect. Then compare with the clicks of Search Console`,
      );
  }
  if (file.counts.includes('views') && file.counts.includes('sessions')) {
    const ratio = list.filter((x) => x.sessions >= 10).map((x) => ({ date: x.name, value: x.views / x.sessions }));
    const jump = ratio
      .map((x, i) => ({
        date: x.date,
        a: median(ratio.slice(i - 7, i).map((y) => y.value)),
        b: median(ratio.slice(i, i + 7).map((y) => y.value)),
        i,
      }))
      .filter((x) => x.i >= 7 && x.i + 7 <= ratio.length && x.b >= 1.7 * x.a)
      .sort((x, y) => y.b / y.a - x.b / x.a)[0];
    if (jump)
      r.look(
        'page views may be counted twice',
        `since about ${jump.date} there are ${jump.b.toFixed(1)} page views for a visit, before ${jump.a.toFixed(1)}. Look for a second tag on the page`,
      );
  }
}

function landing(file, r) {
  // An empty name is a visit without a page. It is not the home page. "(other)" holds the rare pages of a long list.
  const nameOf = (page) => (/^(\(not set\))?$/i.test(page) ? '(not set)' : NONE.test(page) ? page : safeText(pageKey(page).path));
  const list = byMost(
    groupBy(file.rows, (x) => nameOf(x.landingPage)),
    'sessions',
  );
  const all = add(file.rows);
  const unset = list.filter((x) => x.name.startsWith('('));
  const without = unset.find((x) => x.name === '(not set)')?.sessions ?? 0;
  if (without > all.sessions * 0.05)
    r.look(
      'visits without a landing page',
      `${num(without)} of ${num(all.sessions)}: a visit began without a page view, often a tab that woke up after 30 minutes or an event of a server`,
    );
  const count = file.counts.includes('converted') ? 'converted' : 'keyEvents';
  if (!all[count]) return;
  const usual = all[count] / all.sessions;
  // Page by page, ten visits here and there say nothing. All articles together do.
  const kinds = [
    ...groupBy(
      list.filter((x) => !unset.includes(x)),
      (x) => groupOf(x.name),
    ),
  ].map(([name, rows]) => ({ name, rows, ...add(rows) }));
  if (kinds.some((k) => k.rows.length > 1) && kinds.length > 1)
    r.info(
      'visits and results by kind of page',
      'a kind with many visits and no result needs a next step for its reader, not more pages of that kind',
      kinds
        .sort((a, b) => b.sessions - a.sessions)
        .slice(0, 8)
        .map((k) => `${k.name}: ${visits(k)}, ${count === 'converted' ? `${num(k[count])} with a result` : keys(k[count])}`),
    );
  const silent = list.filter((x) => !x[count] && !unset.includes(x) && x.sessions * usual >= 5);
  if (silent.length)
    r.look(
      'many visits, never a result',
      `the site gets ${count === 'converted' ? `a result from ${share(usual)} of its visits` : `${for100(usual).replace(' for', ' key events for')}`}, so nothing at all is hardly chance here. The page may answer another question, lead nowhere, or its button is not measured`,
      silent.slice(0, 10).map((x) => `${x.name}: ${visits(x)}`),
    );
  r.info(
    'pages where the results begin',
    'the credit goes to the first page of the visit',
    list
      .filter((x) => x[count])
      .sort((a, b) => b[count] - a[count])
      .slice(0, 8)
      .map((x) => `${x.name}: ${count === 'converted' ? `${num(x[count])} of` : `${keys(x[count])} in`} ${visits(x)}`),
  );
}

// ---------- against Search Console ----------

const fromGoogle = (file) => {
  if (file.has.includes('source'))
    return { rows: file.rows.filter((x) => x.source === 'google' && x.medium === 'organic'), name: 'google / organic' };
  if (file.has.includes('channel'))
    return { rows: file.rows.filter((x) => /^organic search$/i.test(x.channel)), name: 'Organic Search, with other search engines' };
  return { rows: file.rows, name: 'all sources, because the report does not name them' };
};

function joinPages(file, search, host, r, facts) {
  const google = fromGoogle(file);
  const mine = google.rows.filter((x) => !file.has.includes('hostName') || !host || bare(x.hostName) === host);
  const pages = new Map();
  const at = (path) => pages.get(path) ?? pages.set(path, { path, clicks: 0, sessions: 0 }).get(path);
  for (const x of search.rows) {
    const key = pageKey(x.page);
    if (key.host === host) at(key.path).clicks += x.clicks;
  }
  for (const x of mine) if (!NONE.test(x.landingPage)) at(pageKey(x.landingPage).path).sessions += x.sessions;
  const list = [...pages.values()];
  const [clicks, sessions] = [total(list, 'clicks'), total(list, 'sessions')];
  facts['Google clicks and visits'] =
    `${num(sessions)} visits (${google.name}) for ${num(clicks)} clicks${host ? ` on ${host}` : ''}, ${(sessions / (clicks || 1)).toFixed(2)} for each click`;
  if (!clicks || !sessions) return r.open('page by page', 'nothing fits together. Check host name, days and the filter of both reports');
  const usual = sessions / clicks;
  r.info(
    'visits and clicks are never equal',
    'Google names no normal difference. Compare this number only with itself over time, and page with page',
  );
  const low = list.filter((x) => x.clicks * usual >= 10 && x.sessions < 0.4 * x.clicks * usual).sort((a, b) => b.clicks - a.clicks);
  const high = list
    .filter((x) => x.sessions >= 20 && x.sessions > 2.5 * Math.max(x.clicks, 1) * usual)
    .sort((a, b) => b.sessions - a.sessions);
  const line = (x) => `${safeText(x.path)}: ${num(x.clicks)} clicks, ${num(x.sessions)} visits`;
  if (low.length)
    r.look(
      'clicks arrive, visits do not',
      'the tag is missing there, the page redirects, or it is slow and people leave before it loads',
      low.map(line),
    );
  else r.pass('no page loses its visits');
  if (high.length)
    r.look(
      'more visits than clicks can bring',
      'another address of the same page in Search Console, a second host name, other days, or people who come back later: Analytics credits them to Google again',
      high.slice(0, 10).map(line),
    );
}

/** A property of Search Console can hold one host name or a whole domain. Its list by date does not say which, its list by page does. */
function joinDays(file, search, listed, r) {
  const { rows } = fromGoogle(file);
  const nameOf = (x) => bare(x.hostName);
  const judge = (names) => {
    const own = report();
    const others = rows.filter((x) => !names.includes(nameOf(x)) && names.some((n) => siteOf(n) === siteOf(nameOf(x))));
    daysTogether(file, search, { rows: rows.filter((x) => names.includes(nameOf(x))), others, on: ` on ${names.join(', ')}` }, own);
    return own.items;
  };
  if (!file.has.includes('hostName')) return daysTogether(file, search, { rows, others: [], on: '' }, r);
  const known = byMost(groupBy(rows, nameOf), 'sessions');
  const named = known.map((x) => x.name).filter((x) => listed.has(x));
  if (named.length) return r.items.push(...judge(named));
  if (listed.size)
    return r.open(
      'visits for each click over time',
      `no visit from Google under a host name of the list by page (${[...listed].slice(0, 3).join(', ')})`,
    );
  const large = known.filter((x) => x.sessions >= 0.05 * total(known, 'sessions')).slice(0, 5);
  const told = (items) => items.map((x) => (x.state === 'look' ? x.rule : 'nothing to see')).join(', ');
  const sites = [...groupBy(large, (x) => siteOf(x.name))].filter(([, list]) => list.length > 1);
  const results = [
    ...large.map((x) => [`${x.name} alone`, judge([x.name])]),
    ...sites.map(([site]) => [`all names of ${site}`, judge(known.map((x) => x.name).filter((x) => siteOf(x) === site))]),
  ];
  if (new Set(results.map(([, items]) => told(items))).size < 2) return r.items.push(...(results[0]?.[1] ?? []));
  r.open(
    'visits for each click over time',
    'the list by date does not say which host names it holds, and they give different results. Add the list by page with --search',
    results.map(([name, items]) => `${name}: ${told(items)}`),
  );
}

function daysTogether(file, search, { rows, others, on }, r) {
  const visitsOn = new Map([...groupBy(rows, (x) => x.date)].map(([d, list]) => [d, total(list, 'sessions')]));
  const clicksOn = new Map([...groupBy(search.rows, (x) => x.date)].map(([d, list]) => [d, total(list, 'clicks')]));
  // A day without a row in Analytics is a day without a visit, from the first to the last day of its report.
  const dates = file.rows.map((x) => x.date).reduce(([a, b], d) => [d < a ? d : a, d > b ? d : b], ['9', '0']);
  const all = [...clicksOn]
    .filter(([d, clicks]) => d >= dates[0] && clicks)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, clicks]) => ({ date, clicks, value: (visitsOn.get(date) ?? 0) / clicks }));
  const both = all.filter((x) => x.date <= dates[1]);
  const later = all.filter((x) => x.date > dates[1]);
  // One day more in Search Console is another time zone, or a report asked for a little earlier.
  const stopped = later.length >= 3 && total(later, 'clicks') >= 20;
  if (stopped)
    r.look(
      'clicks go on, visits end',
      `Search Console has ${num(total(later, 'clicks') / later.length)} clicks a day after ${dates[1]}, up to ${later.at(-1).date}, and Analytics not one visit. The tag stopped, or its report was asked for fewer days: check that first`,
    );
  // On a small site a day without a visit can be chance. Seven that were to be expected are not.
  const measured = both.filter((x) => x.value);
  const usual = measured.length ? measured.reduce((sum, x) => sum + x.value * x.clicks, 0) / total(measured, 'clicks') : 1;
  const runs = both.reduce(
    (list, x) => {
      if (x.value) return [...list, []];
      list.at(-1).push(x);
      return list;
    },
    [[]],
  );
  const empty = runs.filter((run) => total(run, 'clicks') * usual >= 7).flat();
  const without = new Set(empty.map((x) => x.date));
  const elsewhere = [...new Set(others.filter((x) => without.has(x.date) && x.sessions).map((x) => bare(x.hostName)))]
    .slice(0, 3)
    .join(', ');
  if (empty.length)
    r.look(
      'days with clicks and no visit',
      `${num(empty.length)} days${on}. ${elsewhere ? `On those days Analytics has visits only under ${elsewhere}. Either the tag died here, or these pages moved to that name` : 'On those days the tag did not run, or the consent banner held it back'}`,
      empty.slice(0, 10).map((x) => `${x.date}: ${num(x.clicks)} clicks`),
    );
  if (both.length < 21 || median(both.map((x) => x.clicks)) < 20)
    return r.open('visits for each click over time', 'needs three weeks with 20 clicks or more a day');
  const value = (list) => median(list.map((x) => x.value));
  let found = null;
  for (let i = 14; i + 7 <= both.length && !found; i++) {
    const [a, b] = [value(both.slice(Math.max(0, i - 56), i)), value(both.slice(i, i + 7))];
    // It must last until the end of the file, so that one strange week is no alarm.
    if ((b < 0.75 * a || b > 1.25 * a) && (value(both.slice(i)) < 0.75 * a || value(both.slice(i)) > 1.25 * a))
      found = { date: both[i].date, a, b, i };
  }
  if (!found) return stopped || empty.length ? undefined : r.pass('visits for each click stay the same');
  const [then, now] = [both.slice(Math.max(0, found.i - 14), found.i), both.slice(found.i, found.i + 14)].map(
    (x) => total(x, 'clicks') / x.length,
  );
  r.look(
    'the measuring changed, not only the traffic',
    `from about ${found.date} on, ${found.b.toFixed(2)} visits for each click${on}, before ${found.a.toFixed(2)}. Clicks a day: ${num(then)} before, ${num(now)} after (${percent(now, then)}). Search did not cause this part: look at the tag, the consent banner, redirects and host names of that day`,
  );
}

export function readReports(files, search = []) {
  const r = report();
  const facts = {};
  for (const f of files) {
    for (const note of [...f.notes, f.doubt].filter(Boolean)) r.look('the report', note);
    if (f.cut)
      r.look(
        f.cut === 'perhaps' ? 'the report may be cut' : 'the report is cut',
        `it ends after ${num(f.read)} rows${f.cut === 'perhaps' ? ', where many tools stop' : f.all > f.read ? ` of ${num(f.all)}` : ''}. Ask for more rows, or for fewer dimensions`,
      );
  }
  /** The smallest report that has these dimensions and this metric. */
  const best = (metric, ...dims) =>
    files.filter((f) => f.counts.includes(metric) && dims.every((d) => f.has.includes(d))).sort((a, b) => a.has.length - b.has.length)[0];
  const need = (file, rule, what) => file ?? void r.open(rule, what);

  const pages = search.find((f) => f.has.includes('page'));
  const searchHost = pages && largest(pages.rows, (x) => pageKey(x.page).host, 'clicks');
  const host = need(
    best('sessions', 'hostName', 'date') ?? best('sessions', 'hostName'),
    'host names',
    'no report has hostName. A property can hold several sites, and then every comparison is wrong',
  );
  const own = host ? hosts(host, r, facts, searchHost) : new Set([searchHost].filter(Boolean));
  const source = need(
    best('sessions', 'source', 'medium', 'channel') ?? best('sessions', 'source', 'medium'),
    'where visits come from',
    'needs sessionSource and sessionMedium',
  );
  if (source) sources(source, own, r, facts);
  const event = need(best('events', 'eventName'), 'what counts as a result', 'needs eventName with eventCount and keyEvents');
  if (event) eventsOf(event, r, facts);
  const day = need(best('sessions', 'date'), 'changes over time', 'needs date with sessions');
  if (day) time(day, searchHost, r, facts);
  const first = need(best('sessions', 'landingPage'), 'landing pages', 'needs landingPage');
  if (first) landing(first, r);

  if (search.length) {
    const byPage = best('sessions', 'landingPage', 'source', 'medium') ?? best('sessions', 'landingPage', 'channel') ?? first;
    if (pages && byPage) joinPages(byPage, pages, searchHost, r, facts);
    const dated = search.find((f) => f.has.includes('date'));
    const byDay = best('sessions', 'date', 'source', 'medium') ?? best('sessions', 'date', 'channel') ?? day;
    const listed = new Set((pages?.rows ?? []).map((x) => pageKey(x.page).host));
    if (dated && byDay) joinDays(byDay, dated, listed, r);
  } else r.open('against Search Console', 'give its list by page or by date with --search');
  return { facts, findings: r.items };
}

await runMain(
  import.meta.url,
  USAGE,
  { search: { type: 'string', multiple: true }, dims: { type: 'string' }, json: { type: 'boolean' } },
  (values, names) => {
    if (!names.length) throw usageError('which report?');
    const read = names.map((name) => {
      const file = readAnalytics(readText(name));
      if (!file)
        throw new Error(
          `${name} is no report of Analytics: it needs a dimension such as hostName or landingPage, and a metric such as sessions`,
        );
      return file;
    });
    const files = joinFiles(read.filter((f) => f.rows.length));
    if (!files.length) throw new Error('the reports have no rows. Check the days and the property');
    const { facts, findings } = readReports(files, values.search ? openLists(values.search, values.dims) : []);
    if (values.json) console.log(JSON.stringify({ facts, findings }, null, 2));
    else {
      printFacts(facts);
      printReport(findings, { evidence: 10 });
    }
  },
  { most: Infinity },
);

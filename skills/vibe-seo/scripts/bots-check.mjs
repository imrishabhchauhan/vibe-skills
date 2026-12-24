#!/usr/bin/env node
// Which search engines, AI searches and AI trainers may read a page: by robots.txt, and as far as the outside can show, by the firewall.
import {
  address,
  blockedBy,
  countWords,
  follow,
  groupFor,
  isHtml,
  loadRobots,
  mayFetch,
  parseRobots,
  printReport,
  readHtml,
  readText,
  report,
  runMain,
  safeUrl,
  say,
  textOf,
  trustStart,
  usageError,
  USER_AGENT,
  webUrl,
} from './lib.mjs';

const USAGE = `Usage: node bots-check.mjs <url> [options]
  --repo <file>     the robots.txt of the project: shows what a CDN or host changed in the live one
  --file <file>     judge this robots.txt instead of the live one, before a release
  --no-firewall     do not ask for the page with the names of the bots
  --json            print JSON

The firewall part sends a few requests with the names of real bots from this computer. A site that checks the address of a bot
refuses them rightly, so a refusal is never a proven fault.
Exit code: 0 no proven fault, 1 at least one, 2 could not tell.`;

/** `names`: the group a bot looks for first, then the ones it falls back to before "*". Sources: docs/sources/facts.md */
const BOTS = [
  { bot: 'Googlebot', job: 'search', lost: 'Google Search, AI Overviews and AI Mode' },
  { bot: 'Bingbot', job: 'search', lost: 'Bing and Copilot' },
  { bot: 'OAI-SearchBot', job: 'search', lost: 'answers of ChatGPT search' },
  { bot: 'Claude-SearchBot', job: 'search', lost: 'search answers of Claude' },
  { bot: 'PerplexityBot', job: 'search', lost: 'Perplexity' },
  { bot: 'Applebot', names: ['Applebot', 'Googlebot'], job: 'search', lost: 'Siri, Spotlight and Safari' },
  { bot: 'DuckAssistBot', job: 'search', lost: 'AI answers of DuckDuckGo' },
  { bot: 'meta-webindexer', job: 'search', lost: 'sources in Meta AI' },
  { bot: 'Amzn-SearchBot', job: 'search', lost: 'answers of Alexa' },
  { bot: 'ChatGPT-User', job: 'user', lost: 'a person who asks ChatGPT to open the page (may ignore robots.txt)' },
  { bot: 'Claude-User', job: 'user', lost: 'a person who asks Claude to open the page' },
  { bot: 'Perplexity-User', job: 'user', lost: 'a person who asks Perplexity to open the page (usually ignores robots.txt)' },
  { bot: 'GPTBot', job: 'training', lost: 'training of OpenAI' },
  { bot: 'ClaudeBot', job: 'training', lost: 'training of Anthropic' },
  { bot: 'Google-Extended', job: 'training', lost: 'training of Gemini. Not AI Overviews' },
  { bot: 'Applebot-Extended', job: 'training', lost: 'training of Apple' },
  { bot: 'meta-externalagent', job: 'training', lost: 'training of Meta' },
  { bot: 'Amazonbot', job: 'training', lost: 'models of Amazon' },
  { bot: 'CCBot', job: 'training', lost: 'Common Crawl, a source of many models' },
];
/** The shared name for "do not train". Bots do not take it from "*", so it needs its own group. */
const NO_TRAINING = '__usage_ai-training';

const AGENTS = {
  Googlebot:
    'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Googlebot/2.1; +http://www.google.com/bot.html) Chrome/149.0.0.0 Safari/537.36',
  Bingbot:
    'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm) Chrome/149.0.0.0 Safari/537.36',
  'OAI-SearchBot': 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; OAI-SearchBot/1.0; +https://openai.com/searchbot)',
  'Claude-SearchBot':
    'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Claude-SearchBot/1.0; +claude-searchbot@anthropic.com)',
  PerplexityBot: 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)',
};
const VISITOR = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Safari/537.36';

const lines = (text) =>
  new Set(
    text
      .split(/\r?\n/)
      .map((l) => l.replace(/#.*/, '').trim().toLowerCase())
      .filter(Boolean),
  );

export async function checkBots(asked, { repo, file, firewall = true } = {}) {
  const r = report();
  await trustStart(asked);
  // The page is where the redirects end. A bot must be able to read the first address too, or it never gets there.
  const page = file ? null : await follow(asked);
  const target = page && !page.error && !blockedBy(page) ? address(page.url) : asked;
  if (target !== asked) r.info('redirect', 'everything here is about the page where it ends', `${safeUrl(asked)} -> ${safeUrl(target)}`);
  const { origin } = new URL(target);
  const door = target !== asked ? (await loadRobots(new URL(asked).origin)).robots : null;
  const live = file
    ? { state: 'rules', robots: parseRobots(readText(file)), text: readText(file), answer: { hops: [], body: Buffer.from(readText(file)) } }
    : await loadRobots(origin);
  const { state, robots, text, why } = live;
  if (state === 'unknown') r.open('robots.txt', why);
  if (state === 'down') r.fail('robots.txt is down', `${why}. Google stops reading the site after 12 hours of that at the latest`);
  if (state === 'html') r.look('robots.txt is a web page', 'the address gives HTML, so no rule counts');
  if (state === 'none') r.info('no robots.txt', why);

  const table = BOTS.map((b) => {
    const names = b.names ?? [b.bot];
    const first = door && mayFetch(door, names, asked);
    const verdict = first && !first.allowed ? first : mayFetch(robots, names, target);
    return {
      bot: b.bot,
      job: b.job,
      lost: b.lost,
      allowed: state === 'unknown' ? null : state === 'down' ? false : verdict.allowed,
      group: groupFor(robots, [...names, '*'])?.name ?? null,
      line: verdict.rule?.line,
    };
  });
  const shut = (job) => table.filter((t) => t.job === job && t.allowed === false);
  if (state === 'rules') {
    const search = shut('search');
    if (search.some((t) => t.bot === 'Googlebot'))
      r.fail('Google is shut out of this page', 'by robots.txt', `line ${search.find((t) => t.bot === 'Googlebot').line}`);
    const rest = search.filter((t) => t.bot !== 'Googlebot');
    if (rest.length)
      r.look(
        'search bots shut out',
        'right only if the owner does not want to be found there',
        rest.map((t) => `${t.bot}, line ${t.line}: ${t.lost}`),
      );
    if (!search.length) r.pass('all search bots may read it');

    // A group with the name of a bot replaces "*" for that bot, it does not add to it.
    const star = groupFor(robots, ['*'])?.rules.filter((x) => !x.allow) ?? [];
    const loose = BOTS.map(({ bot }) => [bot, groupFor(robots, [bot])]).filter(
      ([, g]) => g && star.length && !g.rules.some((x) => !x.allow),
    );
    if (loose.length)
      r.look(
        'own group opens everything',
        `the rules under "*" no longer count for ${loose.map(([b]) => b).join(', ')}`,
        star.map((x) => `now open to them: ${x.path}`),
      );

    const never = shut('training');
    const token = groupFor(robots, [NO_TRAINING]);
    if (never.length || token) {
      r.info(
        'training',
        `not allowed for: ${[...never.map((t) => t.bot), ...(token?.rules.some((x) => !x.allow) ? [`all who honor ${NO_TRAINING}`] : [])].join(', ')}`,
      );
      if (never.some((t) => t.bot === 'Google-Extended'))
        r.info(
          'Google-Extended',
          'it stops training of Gemini only. AI Overviews and AI Mode have their own switch: Search Console, Settings, Search generative AI',
        );
    }
    const dead = robots.other.filter((o) => ['noindex', 'nofollow', 'host', 'clean-param'].includes(o.key));
    if (dead.length)
      r.look(
        'lines that Google ignores',
        'noindex belongs in a meta tag or an HTTP header',
        dead.map((o) => `line ${o.line}: ${o.text}`),
      );
    const slow = robots.other.filter((o) => o.key === 'crawl-delay');
    if (slow.length)
      r.info(
        'Crawl-delay',
        'Google and Apple ignore it, Bing and Anthropic follow it',
        slow.map((o) => `line ${o.line}: ${o.text}`),
      );
    const strange = robots.other.filter((o) => !o.key);
    if (strange.length)
      r.look(
        'lines that are no rule',
        'a rule needs a name, a colon and a value',
        strange.map((o) => `line ${o.line}: ${o.text.slice(0, 80)}`),
      );
    if (Buffer.byteLength(text) > 512_000) r.fail('robots.txt is too long', 'Google reads the first 500 KB');
    if (live.answer.hops.length > 5) r.fail('robots.txt redirects too often', 'after five redirects it counts as missing');
    if (/BEGIN Cloudflare/i.test(text))
      r.info('Cloudflare writes into this file', 'the part "Cloudflare Managed" is set in its dashboard, not in the project');
  }
  if (repo) {
    const [a, b] = [lines(readText(repo)), lines(text)];
    const added = [...b].filter((l) => !a.has(l));
    const lost = [...a].filter((l) => !b.has(l));
    if (added.length || lost.length)
      r.look('live file differs from the project', 'a CDN, a host or an old release changes it', [
        ...added.map((l) => `only live: ${l}`),
        ...lost.map((l) => `only in the project: ${l}`),
      ]);
    else r.pass('live file is the one of the project');
  }

  if (firewall && !file) {
    const [visitor, ...bots] = await Promise.all([VISITOR, ...Object.values(AGENTS)].map((agent) => follow(target, { agent })));
    const wordsOf = (a) => (a.status === 200 && isHtml(a) ? countWords(readHtml(textOf(a)).text) : 0);
    const normal = wordsOf(visitor);
    if (visitor.error || visitor.status !== 200 || blockedBy(visitor))
      r.open('firewall', `a normal visit from here fails too: ${visitor.error ?? blockedBy(visitor) ?? visitor.status}`);
    else {
      const refused = [];
      for (const [i, bot] of Object.keys(AGENTS).entries()) {
        const a = bots[i];
        const less = !a.error && a.status === 200 && normal > 40 && wordsOf(a) < normal / 2;
        if (a.error || a.status !== 200 || less)
          refused.push(`${bot}: ${less ? `${wordsOf(a)} words, a visitor gets ${normal}` : (a.error ?? a.status)}`);
      }
      if (refused.length)
        r.look(
          'answers bots differently',
          'from this computer the names are false, so a careful firewall is right to refuse. Look at the bot settings of the CDN or host, or search its log for real visits',
          refused,
        );
      else r.pass('no firewall rule against the names of search bots');
    }
  } else r.open('firewall', file ? 'only the file was judged' : 'was left out');
  return { url: safeUrl(target), state, table, findings: r.items, agent: USER_AGENT };
}

await runMain(
  import.meta.url,
  USAGE,
  { repo: { type: 'string' }, file: { type: 'string' }, 'no-firewall': { type: 'boolean' }, json: { type: 'boolean' } },
  async (values, [target]) => {
    if (!target) throw usageError('which page?');
    const result = await checkBots(webUrl(target), { repo: values.repo, file: values.file, firewall: !values['no-firewall'] });
    if (values.json) console.log(JSON.stringify(result, null, 2));
    else {
      say(`${result.url}\n`);
      const says = ({ allowed, group, line }) =>
        allowed === null
          ? '?'
          : `${allowed ? 'yes' : 'no'}${group ? ` (${line ? `line ${line}` : 'no rule fits'}, group ${group === '*' ? '*' : 'of its own'})` : ''}`;
      const width = Math.max(...result.table.map((t) => says(t).length)) + 2;
      for (const [job, title] of [
        ['search', 'Finds pages for search and answers'],
        ['user', 'Opens a page because a person asked'],
        ['training', 'Collects texts for training'],
      ]) {
        say(title);
        for (const t of result.table.filter((x) => x.job === job)) say(`  ${t.bot.padEnd(20)}${says(t).padEnd(width)}${t.lost}`);
      }
      printReport(result.findings);
    }
    if (result.state === 'unknown') return 2;
    return result.findings.some((f) => f.state === 'fail') ? 1 : 0;
  },
);

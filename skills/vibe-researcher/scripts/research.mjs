#!/usr/bin/env node
// Two jobs of research that are slow and easy to get wrong by hand:
//   node research.mjs open URL ...        opens a link on a free route, with its comments, and names the call for what is missing
//   node research.mjs read FILE ...       turns saved results (JSON of any provider) into short lines, counts them, finds repeats
// For open:  --pages N    pages of comments (without it: 3 in both orders on X, 2 in the App Store, 10 of a forum: the first and the newest)
// For read:  --shown N    the number of comments the site shows
//            --sort likes|comments|views|date
//            --outliers   posts at three times the normal of their own author
// For both:  --max N      characters of each text
// Exit code: 0 all read, 1 something is missing or needs a look, 2 could not read.
import { readFileSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const READER = 'https://r.jina.ai/';
const TIMEOUT = 30_000;
/** The search of X finds the replies of a young post only: 6 of 16 after four days, 4 of 25 after nine. */
const FRESH_X_POST = 5 * 86_400_000;
const WALL =
  /blocked by network security|log ?in or sign up for x|join the conversation\s+\[?continue with phone|just a moment\.\.\.|verify you are human|enable javascript and cookies|warning: target url returned error|access denied/i;

/** Pages that answer "200 OK" with a login or a block notice instead of the content. */
export const isWall = (text) => text.trim().length < 80 || WALL.test(text.slice(0, 3_000));

const decode = (html) =>
  String(html ?? '')
    // A forum quote repeats an earlier post: its author and first words are enough.
    .replace(
      /<blockquote[^>]*data-quote="([^"]*)"[\s\S]*?bbCodeBlock-expandContent[^>]*>([\s\S]*?)<\/div>[\s\S]*?<\/blockquote>/g,
      (_, name, quote) => {
        const words = quote
          .replace(/<[^>]+>/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();
        return `[to ${name}: ${words.length > 80 ? `${words.slice(0, 80)}...` : words}]\n`;
      },
    )
    .replace(/<(?:p|br|li|\/li|\/p|div|\/div|pre|blockquote|h\d)\b[^>]*>/gi, '\n')
    .replace(/<a [^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, (_, url, text) => (text.startsWith('http') ? url : `${text} (${url})`))
    .replace(/<[^>]+>/g, '')
    .replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

async function get(url, { json = false, headers = {} } = {}) {
  const answer = await fetch(url, {
    headers: { 'user-agent': 'Mozilla/5.0 (compatible; research script)', ...headers },
    signal: AbortSignal.timeout(TIMEOUT),
  });
  if (!answer.ok) throw new Error(`${new URL(url).host} answered ${answer.status}`);
  return json ? answer.json() : answer.text();
}

const call = (provider, capability, options) => JSON.stringify({ provider, capability, options });
const comment = (author, text, extra = {}) => ({ author, text, ...extra });

/** Replies of an X post, best first, then newest first: each order hides some that the other one shows. */
export async function xReplies(id, pages = 3, load = get) {
  const found = new Map();
  let failed;
  for (const order of ['likes', 'recency']) {
    let cursor;
    for (let page = 0; page < pages; page++) {
      const before = found.size;
      const next = cursor ? `&cursor=${encodeURIComponent(cursor)}` : '';
      const answer = await load(`https://api.fxtwitter.com/2/conversation/${id}?ranking_mode=${order}${next}`, { json: true }).catch(
        (e) => {
          failed = e.message;
        },
      );
      for (const r of answer?.replies ?? []) if (!found.has(r.id)) found.set(r.id, r);
      const bottom = answer?.cursor?.bottom;
      // In the second order a page can hold only known replies, and the next one new ones.
      if (!bottom || bottom === cursor || (order === 'likes' && found.size === before)) break;
      cursor = bottom;
    }
  }
  const comments = [...found.values()].map((r) =>
    comment(r.author?.screen_name, [r.text, ...(r.media?.all ?? []).map((m) => `[${m.type}: ${m.url}]`)].filter(Boolean).join(' '), {
      date: r.created_at,
      likes: r.likes,
      comments: r.replies || undefined,
      level: !r.replying_to || r.replying_to.status === id ? 0 : 1,
    }),
  );
  return { comments, failed };
}

// One entry for each site. Each returns { title, meta, text, comments, shown, next }.
// next: how to get what the free route does not give, with the price measured in December 2026.
const SITES = [
  {
    name: 'X',
    match: (u) => /^(?:www\.|mobile\.)?(?:x|twitter)\.com$/.test(u.host) && /\/status\/(\d+)/.exec(u.pathname)?.[1],
    async open(id, _, { pages }) {
      const [{ tweet }, { comments, failed }] = await Promise.all([
        get(`https://api.fxtwitter.com/i/status/${id}`, { json: true }),
        xReplies(id, pages),
      ]);
      const missing = comments.length < tweet.replies;
      const article = tweet.article?.content?.blocks?.map((b) => b.text).join('\n\n');
      const media = (tweet.media?.all ?? []).map((m) => `${m.type}: ${m.url}`);
      return {
        title: tweet.article?.title,
        meta: {
          author: `@${tweet.author.screen_name}`,
          followers: tweet.author.followers,
          date: tweet.created_at,
          likes: tweet.likes,
          replies: tweet.replies,
          reposts: tweet.retweets,
          quotes: tweet.quotes,
          bookmarks: tweet.bookmarks,
          views: tweet.views,
        },
        text: [tweet.text, article, ...media, tweet.quote && `Quotes @${tweet.quote.author.screen_name}: ${tweet.quote.text}`]
          .filter(Boolean)
          .join('\n\n'),
        comments,
        shown: tweet.replies,
        next: [
          failed &&
            `The free replies stopped (${failed}). Paid, 5 credits for up to 40: ${call('anyapi', 'twitter/replies', { url: tweet.url })}`,
          missing && !failed && comments.length >= 20 && `More replies, free: the same command with --pages ${(pages ?? 3) * 3}`,
          missing && !failed && 'Answers to one reply, free: open the link of that reply',
          missing &&
            Date.now() - Date.parse(tweet.created_at) < FRESH_X_POST &&
            `Still missing some that matter, and the post is fresh, so this finds answers deeper down, 5 credits: ${call('anyapi', 'twitter/search', { query: `conversation_id:${id}`, queryType: 'Latest' })}`,
          tweet.quotes > 0 &&
            `Quote posts (${tweet.quotes}), 5 credits for each page: ${call('anyapi', 'twitter/search', { query: `quoted_tweet_id:${id}`, queryType: 'Latest' })}`,
        ],
      };
    },
  },
  {
    name: 'Bluesky',
    match: (u) => u.host === 'bsky.app' && /^\/profile\/([^/]+)\/post\/(\w+)/.exec(u.pathname)?.slice(1),
    async open([who, key]) {
      const api = 'https://public.api.bsky.app/xrpc/';
      const did = who.startsWith('did:')
        ? who
        : (await get(`${api}com.atproto.identity.resolveHandle?handle=${encodeURIComponent(who)}`, { json: true })).did;
      const uri = encodeURIComponent(`at://${did}/app.bsky.feed.post/${key}`);
      const { thread } = await get(`${api}app.bsky.feed.getPostThread?depth=100&parentHeight=0&uri=${uri}`, { json: true });
      const { post } = thread;
      const comments = [];
      const words = (p) =>
        [p.record?.text, p.embed?.external?.uri, ...(p.embed?.images ?? []).map((i) => `[picture: ${i.fullsize}]`)]
          .filter(Boolean)
          .join(' ');
      const walk = (list, level) => {
        for (const { post: p, replies } of list) {
          if (!p?.record) continue;
          comments.push(comment(p.author.handle, words(p), { date: p.record.createdAt, likes: p.likeCount, level }));
          walk(replies ?? [], level + 1);
        }
      };
      walk(thread.replies ?? [], 0);
      // The site counts direct replies only.
      const direct = comments.filter((c) => !c.level).length;
      return {
        meta: {
          author: `@${post.author.handle}`,
          date: post.record.createdAt,
          likes: post.likeCount,
          replies: post.replyCount,
          reposts: post.repostCount,
          quotes: post.quoteCount,
        },
        text: words(post),
        comments,
        shown: comments.length + Math.max(0, post.replyCount - direct),
        next: [post.quoteCount > 0 && `Quote posts, free: ${api}app.bsky.feed.getQuotes?limit=100&uri=${uri}`],
      };
    },
  },
  {
    name: 'App Store',
    match: (u) => u.host === 'apps.apple.com' && /^\/(?:([a-z]{2})\/)?app\/(?:[^/]+\/)?id(\d+)/.exec(u.pathname)?.slice(1),
    async open([country = 'us', id], _, { pages = 2 }) {
      const { results } = await get(`https://itunes.apple.com/lookup?id=${id}&country=${country}`, { json: true });
      const [app] = results;
      if (!app) throw new Error(`no app with this number in the store of ${country}`);
      const comments = [];
      for (let page = 1; page <= Math.min(pages, 10); page++) {
        const { feed } = await get(`https://itunes.apple.com/${country}/rss/customerreviews/page=${page}/id=${id}/sortBy=mostRecent/json`, {
          json: true,
        });
        // One review alone comes as an object, not as a list.
        const list = [feed?.entry ?? []].flat().filter((e) => e['im:rating']);
        for (const e of list)
          comments.push(
            comment(
              e.author?.name?.label,
              `${e['im:rating'].label} of 5, version ${e['im:version']?.label}: ${e.title?.label} | ${e.content?.label}`,
              {
                date: e.updated?.label,
              },
            ),
          );
        if (list.length < 50) break;
      }
      return {
        title: app.trackName,
        meta: {
          maker: app.sellerName,
          price: app.formattedPrice,
          rating: app.averageUserRating?.toFixed(2),
          ratings: app.userRatingCount,
          version: app.version,
          updated: app.currentVersionReleaseDate,
          store: country,
        },
        text: app.releaseNotes ? `Newest version: ${app.releaseNotes}` : '',
        comments,
        shown: null,
        next: [
          `${comments.length} newest written reviews of this one country. Another country, free: the same link with /gb/, /in/ or /de/. More, free: --pages 10 (500 at most)`,
        ],
      };
    },
  },
  {
    name: 'Hacker News',
    match: (u) => u.host === 'news.ycombinator.com' && u.searchParams.get('id'),
    async open(id) {
      const item = await get(`https://hn.algolia.com/api/v1/items/${id}`, { json: true });
      const comments = [];
      const walk = (list, level) => {
        for (const c of list) {
          if (c.text) comments.push(comment(c.author, decode(c.text), { date: c.created_at, level }));
          walk(c.children ?? [], level + 1);
        }
      };
      walk(item.children ?? [], 0);
      return {
        title: item.title,
        meta: { author: item.author, date: item.created_at, points: item.points, link: item.url },
        text: decode(item.text),
        comments,
        shown: comments.length,
      };
    },
  },
  {
    name: 'GitHub',
    match: (u) => u.host === 'github.com' && /^\/([\w.-]+\/[\w.-]+?)(?:\.git)?(?:\/(?:issues|pull)\/(\d+))?\/?$/.exec(u.pathname)?.slice(1),
    async open([repo, number]) {
      const token = process.env.GITHUB_TOKEN;
      const options = { json: true, headers: token ? { authorization: `Bearer ${token}` } : {} };
      const api = `https://api.github.com/repos/${repo}`;
      if (!number) {
        const r = await get(api, options);
        const readme = await get(`${api}/readme`, options).catch(() => null);
        return {
          title: r.full_name,
          meta: {
            stars: r.stargazers_count,
            created: r.created_at,
            'last push': r.pushed_at,
            license: r.license?.spdx_id ?? 'none',
            archived: r.archived,
            'open issues and pull requests': r.open_issues_count,
          },
          text: [r.description, readme && Buffer.from(readme.content, 'base64').toString('utf8')].filter(Boolean).join('\n\n'),
          comments: [],
          shown: 0,
          next: [
            `What users complain about, free: ${api}/issues?state=all&sort=comments&direction=desc and https://api.github.com/search/issues?q=repo:${repo}+sort:reactions-desc`,
          ],
        };
      }
      const issue = await get(`${api}/issues/${number}`, options);
      const comments = [];
      for (let page = 1; comments.length < issue.comments && page <= 10; page++) {
        const list = await get(`${api}/issues/${number}/comments?per_page=100&page=${page}`, options);
        if (!list.length) break;
        for (const c of list) comments.push(comment(c.user?.login, c.body, { date: c.created_at, likes: c.reactions?.['+1'] }));
      }
      return {
        title: issue.title,
        meta: { author: issue.user?.login, date: issue.created_at, state: issue.state, reactions: issue.reactions?.total_count },
        text: issue.body ?? '',
        comments,
        shown: issue.comments,
        next: [issue.pull_request && `Comments on lines of code are apart, free: ${api}/pulls/${number}/comments`],
      };
    },
  },
  {
    name: 'Stack Exchange',
    match: (u) => {
      const id = /^\/(?:questions|q)\/(\d+)/.exec(u.pathname)?.[1];
      const site = /^(stackoverflow|superuser|serverfault|askubuntu)\.com$|^([\w-]+)\.stackexchange\.com$/.exec(u.host);
      return id && site && { id, site: site[1] ?? site[2] };
    },
    async open({ id, site }) {
      const api = (path) =>
        get(`https://api.stackexchange.com/2.3/${path}?site=${site}&filter=withbody&pagesize=100&order=desc&sort=votes`, { json: true });
      const [{ items: found }, { items: answers }] = await Promise.all([api(`questions/${id}`), api(`questions/${id}/answers`)]);
      const [q] = found;
      if (!q) throw new Error('no question with this number');
      const ids = [q.question_id, ...answers.map((a) => a.answer_id)].slice(0, 100).join(';');
      const { items: notes, has_more: more } = await api(`posts/${ids}/comments`);
      const line = (kind) => (p) =>
        comment(p.owner?.display_name, `${kind}${p.is_accepted ? ' (accepted)' : ''}: ${decode(p.body)}`, {
          likes: p.score,
          date: p.creation_date,
          level: kind === 'Comment' ? 1 : 0,
        });
      return {
        title: decode(q.title),
        meta: { author: q.owner?.display_name, date: isoDate(q.creation_date), score: q.score, views: q.view_count },
        text: decode(q.body),
        comments: [...answers.map(line('Answer')), ...notes.map(line('Comment'))],
        shown: q.answer_count + notes.length + (more ? 1 : 0),
      };
    },
  },
  {
    name: 'Reddit',
    match: (u) => /(?:^|\.)reddit\.com$/.test(u.host) && /\/comments\/(\w+)/.exec(u.pathname)?.[1],
    async open(id, url) {
      const next = [
        `All comments with points, 1 credit for each page, follow the cursor: ${call('scrapecreators', 'reddit/post-comments', { url: url.href })}`,
      ];
      const feed = await get(`https://www.reddit.com/comments/${id}/.rss?limit=100`).catch(() => null);
      if (!feed) return { missing: 'Reddit blocks free reading from this address', next };
      const entries = [...feed.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(([, e]) => ({
        author: /<name>(.*?)<\/name>/.exec(e)?.[1],
        date: /<updated>(.*?)<\/updated>/.exec(e)?.[1],
        text: decode(decode(/<content[^>]*>([\s\S]*?)<\/content>/.exec(e)?.[1])),
      }));
      const [post, ...comments] = entries;
      return {
        title: decode(/<entry>[\s\S]*?<title>(.*?)<\/title>/.exec(feed)?.[1]),
        meta: { author: post?.author, date: post?.date },
        text: post?.text ?? '',
        comments,
        shown: null,
        next,
      };
    },
  },
  {
    name: 'LinkedIn',
    match: (u) => /(?:^|\.)linkedin\.com$/.test(u.host) && /^\/(?:posts|feed\/update)\//.test(u.pathname),
    async open(_, url) {
      const post = url.href.split('?')[0];
      return {
        missing: 'LinkedIn has no clean free route',
        next: [
          `The post and its number of comments, 1 credit: ${call('scrapecreators', 'linkedin/post', { url: post })}`,
          `Comments with answers, 2 credits for each page of 50: ${call('harvestapi', 'linkedin/post-comments', { post })}`,
        ],
      };
    },
  },
  {
    name: 'YouTube',
    match: (u) => {
      if (u.host === 'youtu.be') return u.pathname.slice(1);
      return /(?:^|\.)youtube\.com$/.test(u.host) && (u.searchParams.get('v') ?? /^\/(?:shorts|live)\/([\w-]+)/.exec(u.pathname)?.[1]);
    },
    async open(id) {
      const url = `https://www.youtube.com/watch?v=${id}`;
      const v = await get(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`, { json: true });
      return {
        title: v.title,
        meta: { author: v.author_name },
        text: '',
        missing: 'only the title and the channel are free here',
        next: [
          `What is said, free: yt-dlp --skip-download --write-subs --write-auto-subs --sub-langs en ${url} (answer 429 means wait, not "no subtitles")`,
          `Comments, 1 credit for each page of 20 (an answer to a comment costs one more call): ${call('scrapecreators', 'youtube/video-comments', { url, order: 'top' })}`,
        ],
      };
    },
  },
  {
    name: 'Forum',
    match: (u) => /^\/(?:t|threads)\/[^/]+\.\d+/.exec(u.pathname)?.[0],
    async open(path, url, { pages: limit = 10 }) {
      const base = `${url.origin}${path}/`;
      // The reader's short form leaves out posts without a word about it. The full page has all of them.
      const read = (page) => get(READER + base + (page > 1 ? `page-${page}` : ''), { headers: { 'x-respond-with': 'html' } });
      const start = await read(1);
      const posts = forumPosts(start);
      if (!posts.length) return { missing: 'the forum shows no posts here', next: [`Firecrawl scrape, 1 credit: ${base}`] };
      // Only links of this thread count: the page also links to other threads and their pages.
      const links = start.split(`${path}/page-`).slice(1);
      const last = Math.max(1, ...links.map((rest) => parseInt(rest, 10) || 1));
      // The first page has the question, the last pages have what is true today.
      const wanted = Array.from({ length: last - 1 }, (_, n) => last - n).slice(0, limit - 1);
      const failed = [];
      for (let at = 0; at < wanted.length; at += 3)
        await Promise.all(
          wanted.slice(at, at + 3).map(async (page) => {
            const found = forumPosts(await read(page).catch(() => ''));
            if (found.length) posts.push(...found);
            else failed.push(page);
          }),
        );
      posts.sort((a, b) => a.number - b.number);
      const left = last - 1 - wanted.length;
      return {
        title: decode(/<title>([\s\S]*?)<\/title>/.exec(start)?.[1]),
        meta: { pages: `${1 + wanted.length - failed.length} of ${last} read` },
        comments: posts,
        shown: Math.max(...posts.map((p) => p.number)),
        next: [
          left > 0 && `${left} pages in the middle are not read, free: the same command with --pages ${last}`,
          failed.length && `Pages that failed: ${failed.join(', ')}. Wait a minute, or Firecrawl scrape, 1 credit each: ${base}page-N`,
        ],
      };
    },
  },
];

/** Posts of a XenForo page (XDA and many others). */
export function forumPosts(html) {
  return html
    .split(/<article class="message /)
    .slice(1)
    .map((part) => ({
      author: decode(/data-author="([^"]*)"/.exec(part)?.[1]),
      date: /datetime="([^"]+)"/.exec(part)?.[1],
      number: Number(/>\s*#([\d,]+)\s*</.exec(part)?.[1].replace(/,/g, '')) || 0,
      text: decode(/<div class="bbWrapper">([\s\S]*?)<div class="js-selectToQuoteEnd/.exec(part)?.[1]),
    }))
    .filter((p) => p.author)
    .map((p) => ({ ...p, text: `#${p.number} ${p.text}` }));
}

export async function open(link, options) {
  const url = new URL(link);
  if (!/^https?:$/.test(url.protocol)) throw new Error('only http and https links');
  if (url.username || /^(?:localhost|127\.|10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.|\[)|\.(?:local|internal)$/.test(url.hostname))
    throw new Error('a private address: the free routes send the link to other services, so open this one yourself');
  for (const site of SITES) {
    const key = site.match(url);
    if (key) return { site: site.name, ...(await site.open(key, url, options)) };
  }
  const page = await get(READER + url.href);
  if (isWall(page))
    return {
      site: url.host,
      missing: 'the page answers with a login or block notice, not with its content',
      next: [
        `Firecrawl scrape, 1 credit: ${url.href}`,
        `An older copy: https://archive.org/wayback/available?url=${encodeURIComponent(url.href)}`,
      ],
    };
  return { site: url.host, text: page, comments: [], shown: null };
}

// ---- read: saved results of any provider ----

const first = (o, keys) => {
  for (const key of keys) {
    const value = key.split('.').reduce((at, k) => at?.[k], o);
    if (value !== undefined && value !== null && value !== '') return value;
  }
};
const KEYS = {
  id: ['id', 'rest_id', 'name_id'],
  text: ['note_tweet.note_tweet_results.result.text', 'legacy.full_text', 'full_text', 'text', 'commentary', 'content', 'body', 'selftext', 'comment', 'description'],
  title: ['title', 'headline'],
  author: ['authorUsername', 'authorHandle', 'core.user_results.result.legacy.screen_name', 'core.user_results.result.core.screen_name', 'author.screen_name', 'author.username', 'author.name', 'actor.name', 'channel.handle', 'channel.title', 'pinner.username', 'user.login', 'owner.display_name', 'author'],
  // A relative date comes first: some tools compute an exact time from "2 weeks ago", and that time is not real.
  date: ['publishedTimeText', 'postedAt.date', 'createdUtc', 'created_utc', 'legacy.created_at', 'createdAt', 'created_at', 'datePublished', 'publishedTime', 'creation_date'],
  likes: ['likeCount', 'legacy.favorite_count', 'engagement.likes', 'score', 'ups', 'likes'],
  comments: ['replyCount', 'legacy.reply_count', 'commentCount', 'num_comments', 'engagement.comments', 'engagement.replies', 'replies'],
  views: ['viewCount', 'views.count', 'viewCountInt', 'views'],
  url: ['url', 'linkedinUrl', 'permalink'],
}; // prettier-ignore
/** Parts of a record that hold other things with a text and an id, such as the author's own profile. */
const NOT_A_RECORD =
  /^(?:author|actor|user|owner|channel|pinner|board|media|images?|reactions|commentaryAttributes|entities|extended_entities|core|legacy|note_tweet|card|quotedPost|quoted_status_result|retweetedPost|source|query|feedbackTool|nextStep|tools|agent_hints)$/;

export function isoDate(value) {
  if (value === undefined) return;
  if (/ago|edited|yesterday/i.test(value)) return String(value);
  const n = Number(value);
  const date = new Date(Number.isFinite(n) ? (n > 1e11 ? n : n * 1000) : value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toISOString().slice(0, 10);
}

export function record(o) {
  const pick = Object.fromEntries(Object.entries(KEYS).map(([name, keys]) => [name, first(o, keys)]));
  const known = ['id', 'author', 'url'].filter((k) => pick[k] !== undefined).length;
  const hasText = typeof pick.text === 'string' || typeof pick.title === 'string';
  // A comment whose text is null is usually a picture. It is counted, or the total would never fit.
  const empty = !hasText && pick.author !== undefined && ['body', 'text', 'commentary', 'content'].some((k) => k in o);
  if ((!hasText && !empty) || !known || (!empty && pick.author === undefined && pick.url === undefined)) return null;
  const status = /(?:x|twitter)\.com\/(\w+(?:\/web)?)\/status\/(\d+)/.exec(pick.url);
  const number = (v) => (v !== undefined && v !== null && !Array.isArray(v) && Number.isFinite(Number(v)) ? Number(v) : undefined);
  return {
    ...pick,
    text: typeof pick.text === 'string' ? decode(pick.text) : '',
    title: typeof pick.title === 'string' ? decode(pick.title) : undefined,
    author: typeof pick.author === 'string' ? pick.author : status?.[1],
    // Two tools give the same reply, one with a number and one with a link only.
    id: pick.id ?? status?.[2],
    isPost: o.conversationId !== undefined && o.conversationId === o.id,
    date: isoDate(pick.date),
    likes: number(pick.likes),
    comments: number(pick.comments),
    views: number(pick.views),
    byAuthor: first(o, ['actor.author', 'author.isCreator', 'is_submitter']) === true,
    empty,
  };
}

export function collect(value, level = 0, found = []) {
  if (typeof value === 'string' && /^\s*[[{]/.test(value)) {
    try {
      return collect(JSON.parse(value), level, found);
    } catch {
      return found;
    }
  }
  if (Array.isArray(value)) for (const item of value) collect(item, level, found);
  else if (value && typeof value === 'object') {
    // A tool answer wrapped as { type: "text", text: "{json}" }
    if (value.type === 'text' && typeof value.text === 'string') return collect(value.text, level, found);
    const r = record(value);
    if (r) found.push({ ...r, level });
    for (const [key, inner] of Object.entries(value))
      if (inner && typeof inner === 'object' && !NOT_A_RECORD.test(key)) collect(inner, r ? level + 1 : level, found);
  }
  return found;
}

export function unique(records) {
  const seen = new Map();
  for (const r of records) {
    const key = r.id !== undefined ? `id ${r.id}` : r.text || r.title ? `${r.author} ${r.text || r.title}` : `${seen.size}`;
    if (!seen.has(key)) seen.set(key, r);
  }
  return [...seen.values()];
}

/** The same short answer from three or more people: they ask for a gift, they do not discuss. */
export function giftWords(records) {
  const people = new Map();
  for (const { text, author } of records) {
    const word = text
      .toLowerCase()
      .replace(/[^\p{L}\p{N} ]/gu, '')
      .trim();
    if (word && word.split(/\s+/).length <= 3) people.set(word, (people.get(word) ?? new Set()).add(author));
  }
  return [...people].filter(([, names]) => names.size >= 3).map(([word, names]) => ({ word, people: names.size }));
}

const median = (numbers) => {
  const s = [...numbers].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};

/** Posts with three times the median of the same author, by comments and by likes. Needs five posts of the author. */
export function outliers(records) {
  const byAuthor = Map.groupBy(
    records.filter((r) => r.author),
    (r) => r.author,
  );
  const rows = [];
  const small = [];
  for (const [author, posts] of byAuthor) {
    if (posts.length < 5) {
      small.push(author);
      continue;
    }
    const normal = Object.fromEntries(['comments', 'likes'].map((k) => [k, median(posts.map((p) => p[k] ?? 0))]));
    for (const p of posts)
      for (const k of ['comments', 'likes'])
        if (normal[k] > 0 && p[k] >= 3 * normal[k]) {
          rows.push({ ...p, by: k, times: p[k] / normal[k], normal: normal[k] });
          break;
        }
  }
  return { rows: rows.sort((a, b) => b.times - a.times), small };
}

const short = (text, max) => {
  const line = text.replace(/\s+/g, ' ').trim();
  return line.length > max ? `${line.slice(0, max)}... [${line.length - max} more characters]` : line;
};
export function line(r, max) {
  const numbers = ['likes', 'comments', 'views', 'points'].filter((k) => r[k] !== undefined).map((k) => `${r[k]} ${k}`);
  const head = [r.author ?? 'unknown', r.byAuthor && 'the author of the post', r.date && isoDate(r.date), ...numbers]
    .filter(Boolean)
    .join(', ');
  const words = [r.title, r.text].filter(Boolean).join(' | ') || '[no text, probably a picture: open it if it matters]';
  return `${'  '.repeat(Math.min(r.level ?? 0, 6))}- (${head}) ${short(words, max)}`;
}

function coverage(read, shown) {
  if (shown === null || shown === undefined) return 'Coverage: the site gives no total here. Say how many you read.';
  if (read >= shown) return `Coverage: ${read} of ${shown} read.`;
  return `Coverage: ${read} of ${shown} read, ${shown - read} missing (next page, hidden as spam, deleted, or an answer deeper down).`;
}

function options(args) {
  const out = { max: 1_500, files: [] };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--outliers') out.outliers = true;
    else if (['--shown', '--sort', '--max', '--pages'].includes(a)) {
      const value = args[++i];
      if (value === undefined || (a !== '--sort' && !/^\d+$/.test(value))) throw new Error(`${a} needs a number`);
      if (a === '--sort' && !['likes', 'comments', 'views', 'date'].includes(value))
        throw new Error('--sort takes likes, comments, views or date');
      out[a.slice(2)] = a === '--sort' ? value : Number(value);
    } else if (a.startsWith('--')) throw new Error(`unknown option ${a}`);
    else out.files.push(a);
  }
  return out;
}

async function main([command, ...args]) {
  const o = options(args);
  if (!['open', 'read'].includes(command) || !o.files.length) {
    console.error('Use: research.mjs open URL ...   or   research.mjs read FILE ... [--shown N] [--sort likes] [--outliers] [--max N]');
    return 2;
  }
  let code = 0;
  if (command === 'open') {
    const results = await Promise.allSettled(o.files.map((link) => open(link, o)));
    results.forEach((result, i) => {
      console.log(`${i ? '\n' : ''}=== ${o.files[i]}`);
      if (result.status === 'rejected') {
        console.log(`COULD NOT READ: ${result.reason.message}`);
        code = 2;
        return;
      }
      const { site, title, meta = {}, text = '', comments = [], shown, missing, next = [] } = result.value;
      const facts = Object.entries(meta).filter(([, v]) => v !== undefined && v !== null);
      console.log([site, title, ...facts.map(([k, v]) => `${k} ${v}`)].filter(Boolean).join(' | '));
      if (text) console.log(`\n${text}`);
      if (comments.length) console.log(`\nComments:\n${comments.map((c) => line(c, o.max)).join('\n')}`);
      if (missing) console.log(`\nMISSING: ${missing}`);
      if (comments.length || shown) console.log(`\n${coverage(comments.length, shown)}`);
      const steps = next.filter(Boolean);
      if (steps.length) console.log(`Next:\n${steps.map((s) => `- ${s}`).join('\n')}`);
      if (!code && (missing || comments.length < (shown ?? 0))) code = 1;
    });
    return code;
  }
  let records = [];
  for (const file of o.files) {
    let data;
    try {
      data = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
    } catch (error) {
      console.error(`COULD NOT READ ${file}: ${error.message}`);
      return 2;
    }
    records.push(...collect(data));
  }
  const before = records.length;
  // A search for a conversation also returns the post itself, which is no comment.
  records = unique(o.shown === undefined ? records : records.filter((r) => !r.isPost));
  if (!records.length) {
    console.log('No posts or comments found in this file. Look at it yourself: this is not "nobody wrote anything".');
    return 2;
  }
  if (o.outliers) {
    const { rows, small } = outliers(records);
    for (const r of rows)
      console.log(
        `${r.times.toFixed(1)} times the normal ${r.normal} ${r.by} of ${r.author}\n${line({ ...r, level: 0 }, o.max)}\n  ${r.url ?? ''}`,
      );
    console.log(
      `${rows.length} posts stand out of ${records.length}.${small.length ? ` Too few posts to judge (under 5): ${small.length} authors.` : ''}`,
    );
    return 0;
  }
  if (o.sort) {
    const value = (r) => (o.sort === 'date' ? Date.parse(r.date) || 0 : (r[o.sort] ?? 0));
    records = records.sort((a, b) => value(b) - value(a)).map((r) => ({ ...r, level: 0 }));
  }
  console.log(records.map((r) => line(r, o.max)).join('\n'));
  const empty = records.filter((r) => r.empty).length;
  const gifts = giftWords(records);
  console.log(
    `\n${records.length} records${before > records.length ? `, ${before - records.length} doubles left out` : ''}${empty ? `, ${empty} without text` : ''}.`,
  );
  for (const g of gifts)
    console.log(`"${g.word}" from ${g.people} people: a word to get something, not an opinion. Leave these out of any count of interest.`);
  if (o.shown !== undefined) {
    console.log(coverage(records.length, o.shown));
    if (records.length < o.shown) code = 1;
  }
  return code;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url))
  process.exitCode = await main(process.argv.slice(2)).catch((error) => {
    console.error(error.message);
    return 2;
  });

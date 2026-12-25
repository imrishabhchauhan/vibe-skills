---
name: indexing
owns: [page missing from Google, noindex, robots.txt, canonical choice, status codes for bots, sitemap, text that needs JavaScript, crawl budget, removal from Google, typical waiting times]
open_when: "a page or a whole site is not in Google, Google shows the wrong address, or you touch robots.txt, noindex, canonical, sitemap, status codes, or pages that JavaScript draws"
not_here: {code of a framework or host: frameworks, Next.js code: nextjs, bots of AI services: ai-search, filters and page 2: structure, redirects after a move: moves}
---
# Reading and indexing

## Decide
**Not in Google?** Go down and stop at the first yes. Run `page-check` on the page first.

1. **Closed door:** password page, log-in, firewall challenge, 5xx, robots.txt that answers 5xx or 429.
2. **Told to stay out:** noindex in the HTML, in the HTTP header, or added by a script.
3. **Another address was named:** canonical or redirect to a different page.
4. **Nothing to read:** the text comes only after JavaScript, or not at all. A page can look complete in the browser and send a fifth of its text, with menu and footer in place: count with `page-check`.
5. **Nobody leads there:** no `<a href>` and no sitemap.
6. **All fine from outside:** ask for Search Console, URL Inspection. "Discovered, not indexed": Google knows it and has not come. "Crawled, not indexed": it came and did not keep it. Google gives no reason and calls it no fault by itself. If steps 1 to 5 are clean, it is mostly the page, not a tag: compare with what ranks (`content`), link to it from strong pages.

**Which tool keeps a page out?**

| Wish | Use | Not |
|---|---|---|
| Never show it in Search | noindex, and let bots read it | robots.txt: the address can still show up, without a text |
| Do not waste visits on endless addresses | robots.txt | noindex: each must be read to see it |
| One of several copies | canonical, or 301 if nobody needs the copy | robots.txt or noindex on the copy |
| Private | log-in | any of these |
| Out within a day | Removals in Search Console (hides about six months), plus 404, 410 or noindex | waiting |

## Traps
- **A page that is blocked in robots.txt and says noindex can stay in Google:** nobody can read the noindex. Open it first, block it later if at all.
- **JavaScript cannot take back a noindex.** Google may stop at the first HTML. It must not change the canonical either: same value in both, or leave it out of the first HTML. Pages that do not answer 200 may not be drawn at all (Google, December 2025).
- robots meta counts in the `<body>` too, canonical only in the `<head>`. One `<img>`, `<div>` or text in the `<head>` ends it early, and everything after it is body.
- **Google reads the first 2 MB of an HTML file,** unpacked, not 15 MB (February 2026). Pictures as base64 and page data inside the HTML push the text and markup out.
- The strictest rule wins when several robots rules meet, also between header and HTML. `unavailable_after` with a date in the past takes a page out like noindex.
- robots.txt: a group with the name of a bot **replaces** the group `*` for it. 4xx (not 429) means all is open. 5xx or 429 stops Google for 12 hours, then it uses its last copy, and without one it stays away. After about 30 days it reads a site that answers normally as if it had no robots.txt, with the closed parts too. `noindex:` and `crawl-delay:` do nothing at Google.
- 404 and 410 are the same for Google. 401 and 403 are no way to slow it down. 200 with "not found" on it is a fault: Google calls it soft 404.
- The live test in Search Console shows if a page could be read, not which canonical Google will choose. Google chooses itself; redirect and canonical are strong hints, the sitemap a weak one.
- **Page indexing lists at most 1,000 example addresses, not all of them,** and the live test has a daily limit for each property. Keep it for pages that earn. "Not indexed" in the tens of thousands can be filter addresses that nobody misses: read the examples and look at the sitemap pages alone before you raise an alarm.
- There is no duplicate penalty. One of the copies is shown, the others are not.
- Google's Indexing API is only for job offers and live videos. IndexNow does not reach Google; it reaches Bing, Yandex, Naver, Seznam, Yep and Amazon.
- `priority` and `changefreq` are ignored. `lastmod` counts only when it is true: the date of the text, not of the build. With a time it needs a time zone.
- "Crawl budget" is a subject from about a million pages, or ten thousand that change daily. Below that look at quality and links.

## Defaults
- Sitemap: only addresses that answer 200, may be indexed and name themselves as canonical. Up to 50,000 addresses or 50 MB for each file, one index file above them, no index inside an index. Named in robots.txt and sent in Search Console.
- robots.txt for a normal site. A path closes everything that begins with it: `/search` would close `/search-tips` too.
```
User-agent: *
Disallow: /cart/
Disallow: /search?

Sitemap: https://www.example.com/sitemap.xml
```
- Text, title, canonical, robots and links stand in the first HTML. Google draws pages later; most AI services and link previews never do (`ai-search`).
- Canonical: full address, its own on each page that should be found. It must answer 200 and not redirect.

**How long?** From slides of Google staff (October 2026, reported by the press): a new address is found in about a day, or in weeks. Known pages are read again about every 30 days. A noindex or removal shows in 1 to 3 weeks, a new canonical in 1 to 3 weeks, a title in days. Tell it as a report, not as a promise. "Request indexing" helps for a few pages.

## Prove
- `curl -sI <url>` shows 200 and no `x-robots-tag: noindex`; `page-check` shows the canonical and the words without JavaScript.
- A wrong address beside a real one answers 404, **for each kind of page** (`/products/no-such-thing`, `/blog/no-such-thing`): one template can be right and the next wrong. Fail: 200, or a redirect to the start page.
- After the release: URL Inspection, "Test live URL", for one page of each kind. The index itself follows later: say when to look again.

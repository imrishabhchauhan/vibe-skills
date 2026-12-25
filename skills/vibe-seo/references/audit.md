---
name: audit
owns: [order of a full check, rank of findings, form of the report, report for a client, checks before a launch, checks at every release]
open_when: "the user wants an audit, a health check or a score of a site or page, a report for a client, a check before a launch, or checks at every release"
not_here: {one page that is not in Google: indexing, lost traffic: traffic, change of domain or addresses: moves}
---
# Full check

## Decide
**What can you see?** Say it in the report, because it limits what you may claim.

| You have | You can tell | You cannot |
|---|---|---|
| Only the address | What the server sends, to people and to bots | What is in the index, ranks and clicks |
| Search Console, or a file from it | Google's record, clicks, which pages earn | Why a visitor did not buy |
| The repository | The cause and the fix | If the live site is the same version |
| WordPress, Shopify or another builder, no code | The cause, and the screen and setting for the fix | If they have saved it, until you look again |

**Order.** `S` is the `scripts` folder of this skill. Steps 1 to 3 run at the same time.
1. `node S/site-crawl.mjs <url> --save before.json`. Set `--max` above the number of addresses in the sitemap, up to about 2,000. Larger: read it in parts and say which.
2. `node S/page-check.mjs <url>` for **each page that earns** and each one that the crawl lists under "parts drawn only in the browser", then for one of every other kind. Two pages of the same kind can load their text in different ways.
3. `node S/bots-check.mjs <url>`.
4. With access: `node S/traffic-check.mjs <export>` (`traffic`).
5. Read the page that should earn as the person who searches: open the results for its main query and compare (`content`). This is where most sites really lose, and no script sees it.
6. Follow each `FAIL` to its cause in the code or the settings. 240 pages of one template are one finding.

## Traps
- **Do not report what costs nothing:** length of titles and descriptions, number of words, number or order of headings, a missing description, a short page that answers its question, missing FAQ markup, missing `llms.txt`, text-to-code ratio, keyword density, a domain score, "toxic" links. Google says of most of them that they do not matter. If somebody else's tool lists them, say so in one sentence.
- A short page is not thin. Thin means: the visitor leaves without what the title promised.
- noindex on a cart, a canonical on a sort address, a closed test host: right. Ask what the page is for before you call it a fault, and look for a comment in the code.
- A crawl that stopped early proves only what it read. "No page links here" needs a complete crawl.
- Your script gets 403 and Google does not have to: a firewall knows the real bot by its address.
- Try to prove yourself wrong before you write a finding down: open the page, ask again, look for the second place where the same thing is set.
- The score of a tool is not Google's. If the user needs a number, give the count of pages that can be found out of those that should be.

## Defaults
**Rank by what it costs the owner:**

| Level | Means |
|---|---|
| 1 | Pages that should earn cannot be found, or will soon disappear. Today |
| 2 | An important page, or many pages, are weaker than they need to be. This month |
| 3 | Tidying. All together in one line at the end, or left out |

**One finding:**
```
### 1. All 40 guides are kept out of Google (level 1, seen)
Seen: /guides/orchids and 39 others send <meta name="robots" content="noindex">.
Cost: they brought 2,810 of 4,400 clicks a month.
Cause: templates/guide.mjs line 4 tests item.state, the data has item.status. Since the release of 25 November.
Fix: one word in that line.
Check: node S/page-check.mjs <url of a guide> says "no noindex"; then ask for a new visit in Search Console.
```
The report starts with one sentence that answers the question, then the findings, then **what is fine** in one line, then **not checked** with the reason. Fix only what the user asked to have fixed.

**For a client** without technical words: what it costs, what will be done, by whom, until when. "Live", "can be found" and "is in the index" are three different claims.

**Before a launch,** in this order: password page and noindex off (also as HTTP header) · robots.txt open · canonical, sitemap and share pictures name the final host · one host answers, the others redirect · every old address leads to its new page (`moves`) · a wrong address answers 404 · the test host is closed by a log-in or noindex · Search Console and Bing Webmaster Tools are set up, sitemap sent.

**At every release:** keep one crawl of the good state, then `node S/site-crawl.mjs <address> --compare before.json`. Exit code 1 stops the release. Preview hosts often add their own noindex: run it against the local build, or against production right after the release. A test host is read as if it were the live one; if its name does not show that, add `--as https://www.example.com`.

## Prove
- Each finding has an address, what was seen there, and a command that shows it again. Take the first and the last one and repeat them by hand. Fail: another result.
- Take one thing you called fine and look at it once more on another page of the same kind.
- The report names what was not checked. Fail: an audit from the outside that says "not indexed" or "all pages are indexed".

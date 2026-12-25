---
name: metrics
owns: [Search Console reports, clicks and impressions, position, click rate, hidden queries, brand and other queries, cut lists, GA4 reports, channels and sources, key events, Search Console against Analytics, Bing Webmaster Tools, Search Console set-up and API]
open_when: "the user shows or asks for numbers from Search Console, Google Analytics or Bing: queries, pages, click rate, position, channels, sources, key events, or two tools that disagree"
not_here: {why traffic fell and proof of work: traffic, how often AI answers name you: ai-answers, visits from print: offline, error lists of Page indexing: indexing}
---
# Reading the numbers right

## Decide
**First ask which question the number must answer.** Then take the numbers from the source that can know it.

| Question | Source | It cannot know |
|---|---|---|
| Are we shown and clicked in Google? | Search Console | What people did after the click; which person it was; cities |
| What did visitors from search do? | GA4: session source `google`, medium `organic` | Who refused cookies; the query |
| Which pages bring orders? | Both, joined by **page**. Never by query | The money of one query |
| Bing and Copilot | Bing Webmaster Tools, 24 months | Clicks from AI answers: it shows citations only, of Copilot, Bing's summaries and partners together. "Average cited pages" is a mean for one day: never add days up |

**Have the files? Run the scripts, do not work it out in your head:**
- `node S/queries-check.mjs <queries> <pages> [--before <older files>]`: rates by place from your own site, brand apart, where a better place would pay, which pages compete.
- `node S/analytics-check.mjs <reports> [--search <Search Console file>]`: is the GA4 set-up right, and visits for each click.

A connector for Search Console or Analytics among your tools is better than a file: save its answer as JSON.

## Traps
**Search Console**
- **A list is sorted by clicks and cut** (1,000 rows on the screen, often 20 or 500 from a connector). What is missing are mostly rows without clicks, so a rate from it is usually too good. On one real site the cut list said 0.95%, the full list 0.09%. Take totals, or page through with `startRow`; hidden queries stay hidden.
- **The chart counts by site, the table of pages counts by page.** Your pages at places 2 and 8 of one result: in the chart one impression at place 2 (only the best place counts), in the table two. Both are right. Report the chart.
- **Queries never add up to the total.** Rare ones are hidden, about half of all clicks on average (Ahrefs, 888,000 sites, 2025), and vanish as soon as you filter by query. So report **brand, other, unknown** as three parts. Never "the rest is non-brand".
- The filter "Branded" is a guess by Google's AI, only for bigger sites, and was changed on 5 December 2026. Compare over that day with a word filter of your own.
- **Position is an average of the times you were seen.** It gets worse when you win new queries at place 40. All links of one AI answer have the position of the whole answer, so place 1 with hardly a click is often an AI answer: open the results page. Position 0 in a downloaded file means no data.
- Addresses with `#` in the table of pages are links to a part of a page. No duplicates. Add their clicks, not their impressions.
- Searches with a picture (Lens) are a type of their own since September 2026 and have no queries.
- A page can have thousands of impressions for a name that is not yours, for example a list of colleges. People who type a name want that site. A low rate is normal there, a better title does not help. Such names also fill a filter for long searches, which does not show what people ask ChatGPT.

**Google Analytics 4**
- **Session source is the last source that was not direct,** up to 90 days back. Somebody who found you by Google and types the address three weeks later is `google / organic` again. One reason for more sessions than clicks.
- "Organic Search" holds Bing and others too, and visits from AI Overviews and AI Mode. "AI Assistant" exists since 13 May 2026; before, the same visits stood in Referral. Compare by source name over that day. A visit without a referrer, as from many apps, stands in Direct or under the source before it.
- **The GA4 report "Generative AI"** (since 10 December 2026): clicks from Google's AI answers by page, never joined with sessions or key events: it cannot say which pages sell.
- **A key event is what somebody marked.** A click on a button as key event makes every rate look good. Orders and sent forms are results, `cta_click`, `begin_checkout` and `form_start` are steps. One visitor can cause twenty key events: the share of visits with a result is `sessionKeyEventRate`. Fewer key events than events means that the mark is younger than the report, or counts once per session.
- The channel comes from source, medium and campaign together. Behind "Unassigned" stands mostly a `utm_medium` that Google does not know.
- No utm marks on links **inside** your site: the order is then credited to your own button, not to Google.
- One property can hold several host names, a test copy and `localhost`. Split by host name before you compare with Search Console.
- Data kept for 2 months concerns only Explorations and funnels. Set 14.
- There is no normal gap between clicks and sessions. Watch your own ratio for 8 weeks. Clicks as before and sessions a quarter lower: look first at the tag, the consent banner and redirects. Leave the texts.

**Small numbers.** Two counts from periods of the same length differ by more than chance if the difference is larger than about 2 x √(a + b), better 3: of 20 comparisons one passes the first by luck. From 40 to 28: 12 against 16.5, nobody can tell. A rate of 1 in 60 can be anything between 0.3% and 9%.

## Defaults
**Which page deserves work?** Not the one with the lowest rate. Take impressions of queries at places 4 to 20 that are not somebody else's name, times the rate that your own pages of this kind reach at places 1 to 3, minus the clicks of today. Give it as a range. Then look at the results page before you write.

**A page with few clicks at a good place:** what stands there (AI answer, ads, map, shops)? What did people want? Only then the title (`page`).

**Set up once:** Search Console as a **Domain** (`example.com`), proven by a DNS record: it counts http, https and all subdomains. A **URL prefix** counts only what begins like that: zero visitors is often the wrong prefix. Numbers begin a few days later, nothing from before. Bing Webmaster Tools takes over from Search Console. GA4: link Search Console, mark only results as key events, exclude payment pages from referrals, let a filter for your own visits run as a test first (what an active one drops never comes back), BigQuery export for later.

**API of Search Console:** up to 25,000 rows a call (1,000 if you say nothing) and 50,000 for each day of data, 16 months back. `dimensions: ["date","page"]` for drops, `["query","page"]` for work on pages. `scope: "generativeAi"` for AI answers, data from 18 May 2026. BigQuery: mean position = `SUM(sum_position)/SUM(impressions) + 1` in the table by address, `sum_top_position` in the one by site.

## Prove
- Each number in the answer has its source, days, host name and filter beside it.
- Totals come from totals, not from adding a list.
- Every "rose" or "fell" passed the test for small numbers or says "nobody can tell yet".

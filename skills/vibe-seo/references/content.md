---
name: content
owns: [what people search, choice of topics, brief for a writer, article for search, update of old articles, text made with AI, deletion of weak pages, two pages for one query]
open_when: "the user wants an article, topics, keywords, a content plan or a brief for search, wants to update or delete old texts, asks about AI texts, or two pages compete for one query"
not_here: {title and description: page, city pages and pages made from data: structure, being named by AI services: ai-answers}
---
# Content that is searched for

## Decide
**Does this page deserve to exist?** All three, or it is not written:
1. Somebody searches it, or asks it before they buy. Proof: a query in Search Console, a suggestion of the search box, a question to support or sales. An invented search volume is no proof; say "not measured".
2. A page of this kind can win. Open the results: if only shops, tools or official offices stand there, an article will not. Small sites, forums and old texts in the top ten are a chance.
3. You have something that the others lack: own numbers, tests, prices, pictures, cases, a tool, or experience with a name. If not, ask the owner for it. Without it the text is copy number eleven.

**More articles?** First put visits and results (orders, enquiries) side by side for each kind of page: `node S/analytics-check.mjs <report by landing page>`. Many visits and no result: those pages need a next step that fits their reader, or other subjects. More of the same brings more of the same.

**New page or old page?** Search the site first. If a page already answers it, make that one better.

**Two pages for one query** are no fault by themselves. Act when both do the same job **and** both stand low, swap places, or the wrong one wins. Then: move what is good into the stronger one, 301, change the links. Two separate exports (queries, pages) cannot show it: in Search Console filter on the query, then open the tab Pages, or get both in one table (`traffic`).

**Delete weak pages?** Last. Improve first, join second. Delete what nobody reads, nobody links and nobody needs, and never as an answer to an update of Google. Pages can serve people without any visit from search: ask.

## Traps
- **There is no best number of words,** no keyword density, no "E-E-A-T score". Google says so itself. A question that needs 80 words gets 80.
- AI text is allowed. Many pages without anything new are not, by hand, by AI or by translation: Google calls it scaled content abuse. One site with 22,000 such pages fell from 130 visits a day to zero; its owners never learned the exact reason (own report, 2025).
- AI writes false facts in a sure voice, also in titles, markup and alternative texts. Each number, name, law, price and quote gets a source or goes out.
- A new date without new content is a warning sign for Google. Change it when the content changed, and show it.
- "Best X" lists with your own product on place one: several software sites that lived from them fell in early 2026 (one analyst, not confirmed by Google). Say who writes, test for real, or do not write it.
- Tools show search volume, not visits: about two of three searches in a browser end without a click (US, 2026; studies count differently).
- Pages for each question that an AI might ask ("fan-out") are the same scaled content in new clothes.
- Do not copy the headings of the first three results. That makes the same page once more.

## Defaults
**Find topics without paid tools:** queries at positions 5 to 20 in Search Console · suggestions and related questions of the search box · questions from support, sales and reviews · what customers call the thing · Google Trends for the season. Sort by: how near to what the site lives from, not by volume.

**Brief, about ten lines.** Hand it to the skill `vibe-copywriting` if it is installed, or write from it:
```
Query and what the person wants to have done afterwards:
Stands there now, and what is missing in it:
Our own thing (number, case, picture, tool) and its source:
Answer in two sentences (goes to the top):
Questions that must be answered, in the order the reader has them:
Facts to check, with source:
Links: to which of our pages, from which of our pages:
Next step for the reader:
Not in it:
Title, address, author, who approves:
```
**The article:** answer first, then the reasons. Each heading says something. Tables for comparisons, steps for instructions. Examples from real life. Name of a real author with what they know, if it matters who says it. Health, money, law: a professional reads it before it goes out.

**Before it is public:** facts checked · links open · no gap marks or placeholder addresses left · two or three old pages link to it · in the sitemap.

**Update an old article:** look at queries and clicks of the last 3 months; what changed in the world, what is wrong, what do people search that it does not answer? Change that, keep the address, note the day. Judge after 4 to 8 weeks.

## Prove
- Take the query, read only your first screen: is it answered? Fail: an introduction about how important the subject is.
- Name the one thing in the text that the top five do not have. Fail: you cannot.
- Every claim has a source that you opened. Search the text for `TODO`, `ADD-`, `[link]`, `example.com`, `lorem`.
- Each link in the text answers 200.

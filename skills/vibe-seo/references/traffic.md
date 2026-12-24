---
name: traffic
owns: [traffic drop, updates of Google, manual action, Search Console reports, missing and wrong data, forecast, goals and numbers for SEO, SEO test, Search Console set-up and API]
open_when: "clicks, impressions, ranks or visits from search fell or rose, the user suspects an update or penalty, or wants a report, a forecast, a goal or proof that SEO work helped"
not_here: {visits from AI services: ai-search, a drop right after a move: moves, one page missing from Google: indexing}
---
# Numbers, drops and proof

## Decide
**Traffic fell.** Do not start with the text. Go down and stop when the evidence fits. `node S/traffic-check.mjs <export with date and page>` does steps 1 to 5.

1. **Is it real?** Clicks in Search Console are the measure. Only the analytics tool fell: consent banner, tag, or channel changed. Only impressions, position or CTR changed: see the first trap.
2. **Compared with what?** Same weekdays, 28 days against 28 days, and against last year for the season.
3. **On which day?** The day decides more than any theory. Write it next to the releases of the site, days before it included.
4. **Which part?** One folder, one country, one device, brand or other queries. One part fell and the rest did not: look for a release, noindex, robots.txt, canonical, redirects there (`indexing`).
5. **Did an update of Google run then?** Only then it is a candidate, and it hits the whole site or a subject, seldom one template overnight.
6. **Same positions, same impressions, fewer clicks:** the results page changed (AI answer, ads, map, shops). Open it.
7. **Fewer impressions at the same positions:** fewer people search. Google Trends, last year.
8. **Search Console, Manual actions and Security issues:** both must be empty.

**Did our work help?** Only a comparison can tell: some pages changed, similar ones not, same weeks. Below about 1,000 visits a day from search it stays "likely" at best. Say so.

## Traps
- **Google's impressions, CTR and positions from 13 May 2025 to 27 April 2026 are wrong** (a fault in the counting; clicks are right). Comparisons with that time show a fall that never was. More such days: FAQ results ended on 7 May 2026, the report on generative AI counted too little from 9 to 11 November, and since 5 December fewer queries count as brand. Google keeps the list under "Data anomalies in Search Console".
- The start in Google's status list can be the day of the announcement. The December 2026 core update was announced on 24 November and ran from 2 to 18 December.
- Judge a core update a full week after its end, against the week before its start. From place 2 to 4: do nothing. Do not delete pages in the days after. Recovery takes days to months. Since 24 November 2026 Search Console takes feedback on a named update; it changes nothing for a single site.
- Updates of 2026: core 27 March to 8 April, 21 May to 2 June, 10 to 24 November, 2 to 18 December · spam 24 March, 24 June, 18 August, 24 September to 8 October, 8 December · Discover 5 to 27 February (only English readers in the USA). The next core update was announced for January 2027. Newer ones: `status.search.google.com`.
- An algorithm is no penalty. A manual action stands in Search Console and can be appealed there. A normal loss of rank has no note and no appeal.
- Queries and pages in two files cannot be joined. The table of queries is never complete: rare ones are left out, so the sum is lower than the total.
- The last two to three days are not finished. Days are those of California.
- Average position over many queries says nothing: new queries at place 60 make it "worse" while clicks grow. "Visibility" of tools is a guess.
- More impressions without clicks can be a page that shows for the wrong queries.

## Defaults
**The answer to a drop:** what fell, by how much, since which day, in which part · the cause with its evidence, or the two that are left and what would decide · the smallest fix · when to look again.

**A monthly report on one page:** requests, orders or calls from search · clicks, brand and other queries apart · the five pages that earn, against last month and last year · what was changed and what it did · what comes next. No list of 200 ranks.

**Forecast:** impressions of the query times the click rate that **your own site** has at that place (Search Console, without brand, since May 2026), low, middle and high. Then subtract what an AI answer takes: with one, clicks fell by about 40% in an experiment (US, 2026). Tables from the internet do not hold: in one, place 1 fell from 46% to 15% between February and May 2026. Never promise the place.

**A goal** is something that pays: "20 trial lessons a month from search by June". Not "place 1" or "DR 40".

**No Search Console yet, or it shows almost nothing?** Add the site as a **Domain** (`example.com`): it counts http, https, www and all subdomains, and is proven only by a DNS record. A **URL prefix** (`https://www.example.com/`) counts exactly what begins like that; a file, a tag in the page, Analytics or Tag Manager prove it. Zero visitors is often the wrong prefix: look at the name of the property first. Numbers begin a few days after it was added, nothing from before. No access: an owner adds you under Settings, "Users and permissions".

**The data:** export with date **and** page, or by API: up to 25,000 rows for each call and 50,000 for each day, 16 months back, `dimensions: ["date","page"]`. Do you have a connector for Search Console among your tools? Use it instead of asking for a file: save its answer as JSON, then `traffic-check rows.json --dims date,page`. Ask for query and page together if you want to know which page shows for what. Reading is free. BigQuery export keeps data for longer: switch it on early.

## Prove
- The cause explains the day, the part and the size. Fail: "it was the update" when only one folder fell.
- Try to refute it: a page that should have fallen too and did not?
- After the fix: the same command, the same weekdays, two to four weeks later. Write the date down now.

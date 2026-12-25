---
name: sales-page
owns: [section texts of a page, order of doubts, price words, plan texts, answers to questions, words around a form, search title and description]
open_when: "a landing page, website page, price section, product description, questions and answers, or the title and description for search"
not_here: {first screen: hero, articles for search readers: articles, limits of paid ads: ads}
---
# Sales page

Layout, forms and section design belong to `vibe-ui`. This file decides the sentences.

## Decide
1. **One reader and one action, or many readers?** A landing page is one talk. A website page helps several people find their part.
2. **Which doubts stop them, in their order?** Usual order: what is it, is it for me, what do I get, how does it work, who says so, what does it cost, what if it goes wrong. A section that answers no doubt goes.
3. **What do they use today?** That is the real competitor, often paper or doing nothing.

## Traps
- **The shared point on every plan.** "Free delivery" on three cards says that the plans differ there. Say shared points once for all plans, and let each card hold only what it adds.
- **A plan line that fits every life.** "For people who love good coffee" helps nobody choose. Name the case ("Two cups a day for one person"), or write no line when the facts already say it. Say what a plan has, not what it lacks.
- **Prices that nobody can compare.** Four offers with one or two facts each, and every one gets its own card, a slogan and a button: the reader scrolls and forgets. Use one table: name, price with period, what you get. Cards are for two or three plans with several points each.
- **The free way in stands last.** A free trial, a sample or a free visit removes the biggest fear, so it stands above the prices.
- **An allowance far from its price.** "€3 a kilo, for anything over the included amount" has to be read twice. Write "€3 a kilo. The first 10 kilos each month are free in the Family plan."
- **Honest limits stay in.** "We do not repair phones from before 2018" wins more trust than silence. Then say what you do instead.
- **Four questions, two already answered above.** Questions are for doubts that the page has not removed.

## Defaults
- One section: one idea, one heading, one or two short sentences, at most one button.
- The headings alone, read from top to bottom, tell the offer.
- Price: what is included, the amount with its period and tax, then the button, then what happens after paying.
- Compare plans in the same order of points, the real difference first. Say which plan most people take only if it is true.
- Around a form: the title is the promise ("Get a price for your own roof"), under the button stands what happens next and when. Promise only what the team really does.
- Search title and description: the skill `vibe-seo` says what they must hold, if it is installed. Without it: search words first in the title, a fact that decides in the description. The title starts with the full name that people type, not with your internal code or short form: "Bachelor of Business Administration (BBA)", not "BBA-24". Google has no fixed limit and cuts by width: about 60 and 155 characters are seen in full, and what decides stands before that.
- Pages at the reading level of grade 5 to 7 converted at 11.1% in one large report, more than twice the rate of pages in professional language. That is a link, not a proof, and still a good reason for short words.

## Prove
- Read only the headings and the prices. The offer is clear and nothing is said twice.
- For each plan, finish the sentence "Take this one if ..." from its text alone.
- Every number has its noun, its period and a source.
- `node scripts/copy-check.mjs FILE --channel meta-title` (or `meta-description`) for the search lines.

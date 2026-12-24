---
name: landing
owns: [marketing page plan, hero, section order, proof, product pictures, pricing blocks, FAQ, lead forms, page metadata, social images]
open_when: "a public page must sell, explain or collect sign-ups, or needs a title, description, share image or search settings"
not_here: {choosing the look: taste, type sizes: type, entrance motion: motion, scroll scenes and coded demos: product-motion, field rules: forms, small interface text: words, upgrade screens in the product: flows}
---
# Landing
## Decide
1. Settle these before layout. Take them from the product, reviews, support questions and sales notes. Ask for what is missing; do not invent it.
   - What is sold, to whom, and who pays if that is a different person
   - The one action this page exists for
   - What the visitor uses today, and why they would switch
   - The three doubts that stop them
   - Proof you may show, with its source
2. Write the full copy as plain text first. If it does not sell as text, layout will not save it. With the skill `vibe-copywriting` installed, it decides every sentence of the page and this file the order, the pictures and the form; the part "Copy" below is for work without it.
3. Order sections by the visitor's questions: what is it, is it for me, does it work, how, who says so, what does it cost, what if it fails, act. Skip a question that has no real answer yet.
4. Choose what the hero shows. Hide the headline: can a stranger name the product category from the picture alone? If not, show the product doing its main job.
5. Give each section one job and one shape: big picture, before and after, steps, quote, table, numbers. Do not use the same shape twice in a row. After two or three dense sections comes a quiet one.

## Traps
### Copy
- The usual generated headline fits any company: "The all-in-one platform for modern teams", "X, reimagined". Swap in a competitor's name. If it is still true, rewrite it with the object, the person and the result.
- A visitor buys the result and doubts the claim. Follow each claim with its evidence in the same section, not in a proof strip far below.
- "Get started" hides what happens next. Name the result and the cost: "Create your first invoice", then "Free for 5 clients. No card."
- Two equal buttons split the choice. One filled action, repeated with the same words down the page; the second is a text link.

### Proof
- Do not make up logos, quotes, ratings, user counts, awards or "as seen in". A labeled gap ("quote needed: finance lead, 50+ seats") is honest; a fake one is a legal risk. Tell the user which gaps remain.
- Say how you know a number: period, sample, source. "Saves 6 hours a week" with no basis reads as decoration.
- A quote needs a full name, role and company, and one specific fact. Cut praise with no fact in it.
- No customers yet? Show the product, the maker, the method, a public changelog or a guarantee.

### Pictures
- A mock product with gray bars, "Lorem" or "John Doe, $12,345" says the product does not exist. Use real screens with believable data: uneven numbers, varied names, one row that needs attention.
- A full app screenshot shrunk to a third is unreadable. Crop to the one part the section is about, at a size where its text can be read, or rebuild that part in HTML.
- On a phone, show a phone crop or a single panel, not the desktop image scaled down.
- Personal or customer data in screenshots is public once shipped. Check every name, email, URL bar and browser tab.

### Loading
- Do not fade the hero in from `opacity: 0` or lazy-load its image. An element at zero opacity does not count for Largest Contentful Paint, and with scripts off it never appears.
- Content that waits for a scroll trigger is blank in full-page screenshots, print and reader modes. Start visible; hide only once the script is ready to reveal.

### Search and sharing
- Title, description, `og:title` and visible `h1` describe the same thing. Canonical and `og:url` are the same absolute URL. A page points to itself, a duplicate or a version with tracking parameters to the main one, and none to the home page.
- Share image URLs must be absolute and public. A `localhost` or preview origin in `og:image` works for you and for nobody else.
- `noindex` works only if the crawler may fetch the page. Blocking the same URL in `robots.txt` hides the `noindex`, and the URL can still be listed. Previews need `noindex` or a log-in; production must not inherit it.
- `hreflang` needs every version to list itself and all others with full URLs. Without the return link it is ignored.
- Google stopped showing FAQ rich results in May 2026. Write an FAQ for readers, not for markup.
- Ratings about your own company on your own site are not eligible for stars, also through a widget. Structured data must match what is visible on the page.
- No special file or markup is needed for Google's AI answers. Clear, crawlable text is what counts.

### Pricing and forms
- If plans differ only by one quantity, do not repeat the same card three times: one plan with a short price table, or a slider or stepper when any amount can be bought.
- Show the billing period beside the price: "$12 per seat a month, billed yearly". State tax, seat minimum, and what happens at the end of a trial.
- If the price is "Contact us", still give a starting price or a typical range when the business allows it.
- A demo or waitlist form that has no endpoint, or opens `mailto:`, loses leads. Build success, error and duplicate states, and keep the typed text on failure. Test without sending to real people.

## Defaults
- Headline 3 to 8 words, subline up to 2 lines, one action, one line that removes risk. All visible at 1440 by 900 and 390 by 844 with part of the next section showing.
- Section gap: 128 to 200px on desktop, 64 to 96px on phones. Text and its picture sit closer than two sections do.
- At most one "centered heading over three cards" section per page.
- Up to three plans, at most one highlighted, the same feature order in each, real differences first.
- FAQ: 4 to 7 real objections, answered with a number or a condition in the first sentence.
- Navigation: up to 5 links and the main action. On a single-offer campaign page, the logo and the action only.
- Share image: 1200 by 630, one product picture and up to 6 words, readable at 300px wide, with alt text.

## Prove
- Five-second test: show the first screen, hide it, then answer: what is it, for whom, what do I do next? A wrong answer fails.
- Read only the headings, top to bottom. Fail: they do not tell the offer, or could belong to another product.
- List every number, logo, name and quote with its source. Fail: a row with no source.
- Fetch the deployed page's HTML without scripts: `curl -s URL | grep -iE '<title|description|canonical|og:|robots'`. Fail: missing, doubled, relative, wrong origin, or `noindex` on production. Open the `og:image` URL in a private window; it must return 200 and an image type.
- Disable scripts and take a full-page screenshot. Fail: blank hero or empty sections.
- Submit the form empty, wrong, twice, and with the endpoint failing. Fail: no message, two leads, or lost text.

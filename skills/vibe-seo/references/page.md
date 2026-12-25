---
name: page
owns: [title, description for the results page, headings, picture search, video search, Discover, favicon, site name, share preview, texts of links]
open_when: "you write or review the title, description, headings, pictures, video, favicon, site name or share preview of one page, or a page has impressions and few clicks"
not_here: {what the page must answer: content, stars and other markup: markup, links between pages: structure, the title in code: nextjs}
---
# One page

## Decide
**Few clicks for many impressions?** Look before you write a new title.
1. Open the results for the query, in the country of the visitors. An AI answer, ads, a map or shops above you take the clicks: another title changes little.
2. Position 8 has few clicks with any title. Compare with the site's own pages at the same position, not with a table from the internet.
3. Is the query about something else than the page? Then the page gets no clicks because it is not meant. Leave it.
4. Only then the title.

**Change many titles at once?** Test first. In controlled tests of an agency (SearchPilot) changes that "always work" lost visits: a price in the title 15% less, numbers taken out of list titles 16% less, "best deals" 4.6% less in one country and 9% more in another. Change half of the pages of one kind, leave the other half, compare the two after four weeks.

## Traps
- **There is no limit of 60 or 160 characters.** Google cuts by the width of the screen. A long title is no fault; the part that decides must stand first.
- Google writes many titles itself, from the title, the main heading, link texts and `og:title`. If it shows another one, those disagree, or the title is stuffed, empty or the same everywhere.
- The description is no ranking signal. None is better than the same one everywhere; write it for pages that earn.
- One `h1` or three, in order or not: Google does not care. Headings are for readers and screen readers (`vibe-ui`).
- A picture as CSS background is not found. `<picture>` and `srcset` need an `<img src>`. A picture keeps its address: a new name on each release makes Google fetch and judge it again.
- A video shows up as a video only from a page whose main subject it is. The same video inside an article gets at most a small badge, with or without markup. Its thumbnail needs an address that stays.
- **SVG is not on Google's list for favicons.** Offer PNG or ICO beside it: square, larger than 48 pixels, one for each host name, open for Googlebot-Image. The change takes days to weeks.
- Text from another language in the title is replaced or ignored: title and page share language and script.
- **A year in a title** is a promise about the text. Change it only after the text was checked for that year. A template may write it only where the text stays true by itself, such as a list from live data. `site-crawl` lists the typed years. The year of a law, a report or an edition stays.
- **Only initials or a code** ("BBA", "HX-200"), often from a field of the database: the full name comes first, unless people type the short form. `site-crawl` counts them by kind of page.

## Defaults
**Title:** what the visitor searches, then what makes this page different, then the brand if there is room. True, one per page, in their words. If there is a `.vibe-copywriting/VOICE.md` in the project or the home folder, its spelling and forbidden words count here too.
```
Oak dining tables made to measure | Halden        good: thing, difference, name
Tables, Oak Tables, Buy Oak Table Online Cheap    bad: words for a machine
Home                                              bad: says nothing
```
**Description:** the answer or the offer in one or two sentences, with a fact that decides: price from, place, time, what is included.

**Main heading:** says the same thing as the title, may be shorter.

**First screen:** the answer, price, tool or next step that the title promised. Details after it.

**Pictures:** real ones that show the thing; file name and alternative text say what is on them; width and height set. For Discover: 1200 pixels wide or more, 16:9, and `max-image-preview:large`.

**Links** in the text are real links and name their target: "prices for repairs", not "click here".

**Site name in Google:** `WebSite` markup with `name` and `url` on the start page of the host. A subfolder cannot have its own.

**Share preview:** `og:title`, `og:image` (full address, 1200 x 630), `og:url`. It is for messengers and social networks and does not change the rank, but Google may take the title or the picture of a result from it. Most of them run no JavaScript.

## Prove
- Read title and first screen aloud to somebody who does not know the page: can they say what they get? Fail: they guess.
- `page-check` finds one title, no template title, the text in the HTML.
- A new title that promises something: the page has it. Fail: "price list" without prices.
- After the release: compare clicks of the changed pages with similar unchanged ones over the same weeks, not with last month.

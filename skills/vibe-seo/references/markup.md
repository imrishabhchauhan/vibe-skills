---
name: markup
owns: [structured data, JSON-LD, stars in results, rich results that ended, product markup, events and jobs, breadcrumbs in results]
open_when: "you add, check or are asked for schema, JSON-LD, rich results, stars, FAQ, product, event, job, course, video or breadcrumb markup"
not_here: {JSON-LD in Next.js code: nextjs, reviews of a shop or office in Maps: local, video page itself: page}
---
# Structured data

## Decide
**Will it show anything in Google?** For that only the first group is worth work. Checked on Google's own list, December 2026.

| | Types |
|---|---|
| Shows something | Product, review of a thing that is not you, recipe, event (at a place), job posting, video, breadcrumb (only on computers), article (date, picture, author), organization and `WebSite` (logo, site name), local business, forum and question pages (where visitors answer, not your own FAQ), course **list**, software app, vacation rental (only with Hotel Center), profile page |
| **Shows nothing any more** | FAQ (since 7 May 2026, for everybody), how-to (2023), search box (2024), course info, special announcement, learning video, vehicle listing, estimated salary (2025), practice problems (January 2026). Fact checks are being phased out |

Old markup of the second group does no harm: leave it, or take it out when you touch the page. Never sell its removal as a gain.

**Is it for AI answers?** No proof. 1,885 pages that got markup were not cited measurably more often than 4,000 that did not (Ahrefs, 2026). Google says that its AI answers need no special markup.

## Traps
- **Stars for yourself do not show.** A business or organization that marks up reviews about itself, also from a Google or Trustpilot box, gets no stars. Products, recipes, books, films, events, course lists and apps can have them, with reviews that visitors can read there. An article or a guide cannot.
- Markup may only say what the visitor sees on the same page: price, stars, availability, date. The other way round is a breach that can cost all rich results of the site (not the normal rank).
- One wrong comma, and the whole block is gone. Text from the database with `</script>` in it ends the block and is a security hole: write `<` as `\u003c`.
- A page of products (list) has no `Product` for each entry with stars. Mark up the single product pages.
- `priceValidUntil` or `validThrough` in the past can hide the offer or the job. A filled job goes out at once: it can bring a manual action.
- Online-only events and pure webinars get no event result.
- Valid is not shown: Google never promises it.
- Two plugins, or theme plus app, can make two products with two prices.
- Prices that JavaScript puts into the markup can be read late or not at all by Google's shopping bot: put them in the first HTML.

## Defaults
**What Google asks for** (needed fields, then the ones that are worth it):

| Type | Needed | Worth it |
|---|---|---|
| Product, with a buy button | `name`, `image`, `offers` with `price` above 0 and `priceCurrency` | `availability`, `brand`, `gtin`, shipping, returns, `aggregateRating` with `reviewCount` |
| Product, no sale | `name` and one of `review`, `aggregateRating`, `offers` | |
| Event | `name`, `startDate` (a time with its offset, such as `+05:30`), `location` with `address` | `eventStatus`, `offers`, `image` |
| Job posting | `title`, `description`, `datePosted`, `hiringOrganization`, `jobLocation` with the country (fully from home: `jobLocationType` and `applicantLocationRequirements`); `validThrough` if it ends | `baseSalary`, `employmentType` |
| Video | `name`, `thumbnailUrl`, `uploadDate` | `description`, `duration`, `contentUrl` |
| Local business | `name`, `address` | `openingHoursSpecification`, `telephone`, `geo` |
| Course list | at least three courses: `name`, `description` on each page, `ItemList` on the overview; English pages only | `provider` |
| Software app | `name`, `offers` with `price` (0 if free), and a rating or review | |

```html
<script type="application/ld+json">
{"@context":"https://schema.org","@type":"Product","name":"Oak table Alva","image":"https://www.example.com/alva.jpg",
 "offers":{"@type":"Offer","price":"890.00","priceCurrency":"EUR","availability":"https://schema.org/InStock","url":"https://www.example.com/tables/alva"}}
</script>
```
Take every value from the same place as the visible text, in the template, not by hand. 

**A product is in Google, but not among the free shopping results.** That is another list, and markup alone is seldom enough. In Merchant Center: is "Free listings" on? What stands under Products, "Needs attention", for this product? Refused there does not mean out of the index. Then compare price and availability in three places: page, markup, product data. They must be the same. Shipping costs are needed in many countries, also in India, the USA and most of the EU. Even then Google promises no place.

## Prove
- `node scripts/page-check.mjs <url>`: it parses, has the needed fields, and the price is on the page.
- Google's Rich Results Test on one page of each kind, for what counts today.
- Change the price in the source and look: text and markup change together. Fail: only one of them.

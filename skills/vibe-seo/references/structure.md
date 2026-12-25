---
name: structure
owns: [internal links, menu, pages without links, page 2 of a list, filters and sorting, shop categories, sold out and deleted products, product variants, pages made from data, city and service pages, subdomain or folder, form of addresses]
open_when: "you plan or change menus, links between pages, lists, filters, page 2, shop categories, sold-out or deleted products, or many pages from one template or data set"
not_here: {redirects for a whole move: moves, one missing page in Google: indexing, opening hours and reviews: local, product markup: markup}
---
# Structure, lists and many pages

## Decide
**A product is gone. What happens to its address?**

| Case | Do |
|---|---|
| Sold out, comes back | Keep the page, 200, say when, show similar ones, `availability` in the markup |
| Gone for good, a real successor or variant exists | 301 to exactly that page |
| Gone for good, nothing like it | 410 or 404 with links to the category. Not the start page: Google treats that like a missing page |
| Gone, but people still look for it (manual, spare parts, reviews) | Keep it as a page that helps, without a buy button |

Take it out of the sitemap, the lists and the links in texts at the same time. Look at clicks and links from other sites first: a redirect is worth it where there are some.

**Filter pages:** is the combination searched for ("red running shoes")?
- **Yes:** a real page with a clean address, own title, a sentence of help, links to it. A handful, not all.
- **No:** close `/*?*color=` in robots.txt, or let the filter work without a new address. Canonical and nofollow are weaker for this. Two filter orders never make two open addresses, and an empty combination answers 404.
- **A filter link is an open door.** Ten filters make millions of addresses, and robots.txt stops only bots that obey it. The others walk through them under the names of browsers, and you pay for each page. `node S/log-check.mjs <log>` shows it: hundreds of addresses asked for once, and their part of the data. Take the cause away: links only to the few real pages, all other filters work in the browser on one fixed file. A block in the firewall helps until then.

**Many pages from data (cities, comparisons, templates)?** One question decides: would this page help somebody if there were no search engines, and does it hold data that the others lack? Yes: start with the best 20 to 50, look after some weeks if they are kept and visited, then go on. No: one good page for all. At thousands of pages: sitemaps made from the data (50,000 addresses for each file, one file for each kind of page, so that Search Console shows which kind is left out), pages without own data closed, hubs that link to each page.

## Traps
- **Page 2 of a list is not a copy of page 1.** Each page names itself as canonical, has a real link, and may share the title. Canonical to page 1 hides the products behind it. `rel=prev/next` does nothing at Google. "Load more" and endless scrolling need links to `?page=2`: Google does not click.
- City pages with the same text and another name are doorway pages, against the rules of Google. A page earns its city with things that are only true there: address, prices, team, pictures, jobs done, how to get there. No city block in the footer.
- A page without links is not proven by a crawl that stopped, by a menu that JavaScript draws, or by a list from a tool. Before you delete or link: who needs it?
- Menus count as links. More links are not better: a link from a text on the same subject says more than the fiftieth in the footer.
- Subdomain or folder, keyword in the address, number of folders: hardly any effect. Never rename addresses only for this.
- A search page of the site open for Google makes endless addresses: close it (`/search?`).
- Tags with one article each are empty lists. Fewer, or noindex.
- Other people's coupons or articles on your good domain: can bring a manual action. For people who search from the European Economic Area it can be ranked as a site of its own instead (August 2026). Another folder does not help.

## Defaults
- Pages that earn are one or two clicks from the start page, and the texts that bring visitors link to them where the reader needs it.
- Breadcrumb links on deep pages. Lists with real `<a href>` and names of the things.
- Addresses: short, small letters, hyphens, words of the visitor, no dates and numbers that change. Then never change them, for twenty years: no year, no `.php`, no ID of a tool that may be replaced. A page that is new each year keeps its address.
- Variants (size, color): one address with the choice as parameter and the canonical without it, unless a variant is searched by itself.
- Category page: products first, short help for the choice, links to subcategories. No wall of text under the footer.
- New section: write down the job of each page in one line. Two with the same line become one.

## Prove
- `node scripts/site-crawl.mjs <url>`: "no link found", "page 2 names page 1", "one page at two addresses", "many addresses of one page" and "many pages, one canonical" are empty, or explained.
- `--alike` for pages from a template: read the pairs that it shows. Fail: without the name of the city nobody could tell which is which.
- Ask for a nonsense filter (`?color=nothing`) and for page 999: 404, or closed in robots.txt.
- After deleting: each old address gives 301 to its own successor, or 404 or 410; no menu, list or sitemap still names it.

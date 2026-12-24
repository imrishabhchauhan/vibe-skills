---
name: platforms
owns: [WordPress, Shopify, Wix, Squarespace, Webflow, Framer, Ghost, settings without code]
open_when: "the site runs on WordPress, Shopify, Wix, Squarespace, Webflow, Framer or Ghost, and somebody must change a setting, a theme or a plugin there"
not_here: {products that are sold out: structure, markup for products: markup, moving to another platform: moves}
---
# Builders and content systems

## Decide
**Which one is it?** `/wp-content/` WordPress · `powered-by: Shopify` · `data-wf-site` Webflow · `x-wix-request-id` Wix · `static1.squarespace.com` · `framerusercontent.com` · generator `Ghost`. Two signs, then name it.

**Without access to the admin** give the user: the screen, the setting, the value, and what they see when it worked. One change at a time, the one that opens the site first. Then check again yourself.

**A second SEO plugin or app?** No. Find out which one writes the tags now (search the HTML for its name) and set it there. Two often write two canonicals and two sets of markup.

## Traps
**WordPress**
- Settings, Reading, "Discourage search engines" puts noindex into every page **and switches the sitemap off.** robots.txt does not show it. This is the first thing to look at after a launch.
- The sitemap is `/wp-sitemap.xml`, with a plugin mostly `/sitemap_index.xml`. The built-in one lists author pages too.
- Look at the archives: tags, authors, dates, attachments of older installations (before 6.4), templates of a page builder. Keep those that somebody would search for, noindex for the others.
- A cache plugin or CDN keeps the old noindex and old redirects: empty it after the change.

**Shopify**
- Private store: every address goes to `/password`, nothing else can be judged. Online Store, Private, choose Public, Update. (More under Preferences, Store access. On older screens it is called Password protection.)
- `/products/`, `/collections/`, `/pages/` and `/blogs/` are fixed.
- `product.url | within: collection` makes a second address for each product. Link to `product.url`, keep `canonical_url`.
- Markets writes hreflang by itself: do not add your own.
- `robots.txt.liquid` replaces the file: loop over `robots.default_groups` and add to it.
- `/agents.md` and `/llms.txt` are often there without an app: open them before you install one.
- Changing a product address: tick the redirect in the same form, or add it under Content, Menus, URL redirects.

**Webflow, Wix, Squarespace, Framer, Ghost**
- Webflow: set the global canonical address, and publish to the own domain only. Turning off indexing of `*.webflow.io` needs a paid plan. A page that robots.txt blocks stays in the sitemap until its own switch is off.
- Wix: canonical, robots.txt and the parts `/product-page/` and `/post/` can be changed.
- Squarespace: robots.txt cannot be edited. The box against AI bots also sends away some that bring visitors (DuckAssistBot, YouBot). A redirect works only when the old page is deleted, switched off or has a new address.
- Framer: behind your own proxy the canonical can name `.framer.website` until you set one. Own robots.txt only with the Pro or Enterprise plan.
- Ghost: canonical, sitemap and markup are built in. Tag pages are open: write a text for them or close them.

## Defaults
**The first ten minutes on any builder:** the final domain is connected and the main one · password and "hide from search" off · title and description of the start page and of the pages that earn · one main menu with real links to them · unused example pages, example products and empty tags deleted · old addresses redirected · sitemap sent to Search Console · no second plugin for the same job.

What a builder does well already (sitemap, canonical, compressed pictures) is left alone.

## Prove
- `node scripts/page-check.mjs <live address>` after each saved change, from outside and not logged in. Editors see another page than visitors.
- One canonical, one title, and no two product blocks that contradict each other. Fail: two prices, from the theme and an app.
- `/wp-sitemap.xml`, `/sitemap_index.xml` or `/sitemap.xml` opens, and it or one of the files that it names holds the page that you changed.

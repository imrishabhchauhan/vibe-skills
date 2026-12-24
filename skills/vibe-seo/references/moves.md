---
name: moves
owns: [change of domain, renamed addresses, redesign, change of platform, redirects, list of old addresses, joining two sites, closing a site]
open_when: "addresses are renamed or deleted, a site gets a new domain, design, framework or platform, two sites are joined, or traffic fell right after such a change"
not_here: {status and redirect code in Next.js: nextjs, single products that are gone: structure, checks before a new site opens: audit}
---
# Moves and new addresses

## Decide
**Must the addresses change at all?** Same address, new design: no risk to the links. A nicer word in the path is no reason. Rename when the old one is wrong for people, or the system forces it.

**What does each old address become?**

| Old page | Do |
|---|---|
| Lives on | 301 or 308 to its new address, one step |
| Joined with another | 301 to that one, and its content is really there |
| Gone, nothing like it | 404 or 410 |
| Unknown | Look at it. Never "all others to the start page": Google treats that as a missing page |

**One thing at a time.** Domain, platform, design and texts in one night: afterwards nobody can say what broke. Move first with the same texts, then change them.

**What to promise?** That nothing is lost on purpose. Most pages of a small or medium site move within weeks, the whole site often needs one to three months, some much longer. Of 1,052 domain moves that had already gone badly, half needed over 300 days to recover (Salt, 2026). Do it outside the season.

## Traps
- "All old addresses give 301 and end at 200" is not enough. **Where do they end?** Products that land on the start page pass that test and are lost.
- Rename a folder, and these still name the old one: menu, links in texts and in the database, canonical, hreflang, sitemap, markup, `og:url`, newsletters, ads, the Business Profile, tests, `robots.txt`.
- 302 and 307 say "for now". `redirect()` in many frameworks sends one of them.
- Chains: old to middle to new. Update the first rule. Google follows ten, people wait for each.
- Rules are read from top to bottom: a wide one above eats the exact one below. Slash at the end, capital letters, `?` parts and `www` are other addresses.
- The test host goes live with its noindex, its password or its canonical.
- Pictures, PDF files and feeds have addresses too.
- robots.txt must not close the old addresses: nobody could see the redirect.
- Old address lists from the sitemap alone miss what matters. The union of five lists is right: sitemap, crawl, Search Console pages of 16 months, pages with links from outside, server log.
- Switching the old domain off after some weeks: keep the redirects for a year at least, better for good, and keep the domain.
- A new framework often changes titles, headings, texts behind tabs and markup without anybody asking for it. Compare before and after.

## Defaults
**Renaming one folder** (`/courses` to `/programs`): rule with the rest of the path (`/courses/:path*` to `/programs/:path*`, permanent) · all links and lists in code and data · canonical, sitemap, markup · test for one deep page. Tell the user what lies outside the code: ads, newsletters, profiles.

**A whole move:**
1. **Before:** list of old addresses with clicks and links; one crawl of the old site, `--save before.json`; a table `old,new`, first by rule, the 50 with the most clicks by hand; check the past of the new domain (manual actions).
2. **On the test host:** `node scripts/site-crawl.mjs --redirects list.csv --at https://test.example.com`, then a crawl of the test site.
3. **On the day:** redirects on, noindex and password off, sitemap new; read `robots.txt`; run both checks on the live host; in Search Console the new property. For another domain or subdomain also "Change of address", sent for each old form (`www` too), after the redirects work, from an account that owns both. Not for http to https, `www` or a folder.
4. **After:** old and new sitemap both stay in Search Console for some weeks: there you see one fall and the other rise; look at 404 in the log each day for two weeks; compare clicks by folder each week; ask the sites whose links bring the most visits to write the new address (`node S/link-check.mjs pages.txt --to "new.com, old.com"` finds them).

**The way back:** the old site stays ready to switch on for some weeks. Say before the move what makes you go back.

**Joining two sites:** the stronger page takes in what the weaker has, then 301. **Closing one:** 301 to the page that helps its visitors, or an honest 410.

## Prove
- `site-crawl --redirects list.csv` on the live hosts, without `--at`, so that the host counts too: each old address arrives at the page that the table names. Fail: any at the start page without a reason.
- `site-crawl <new site> --compare before.json`: no new noindex, no lost text, titles that you wanted.
- `grep -rn "/courses" src content public` finds only the redirect rule and what is meant for history.
- Two weeks later: clicks of the 50 best pages, old and new address together.

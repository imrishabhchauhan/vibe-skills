---
name: links
owns: [links from other sites, link building, bought links, bad links and disavow, guest posts, press work, offer of an agency, digital partners, mentions without a link]
open_when: "the user wants links, backlinks, domain authority, guest posts, press or mentions, was offered links or SEO by an agency, or fears toxic links"
not_here: {links between own pages: structure, reviews and directories for a shop: local, coupons of others on your site: structure}
---
# Names and links on other sites

## Decide
**Does this site need links now?** Often not first. Pages that cannot be found, or answer worse than the others, gain little from links. If the pages are good and stand at place 8 to 20 behind sites that are better known: yes.

**Is this link allowed?** One question: would it stand there without money, goods or a favor in return?

| Link | Do |
|---|---|
| Somebody names you because it helps their readers | Enjoy it |
| Money, free product, discount, partner fee | `rel="sponsored"` (or `nofollow`). Count on visitors, not on rank |
| From users in comments and forums | `rel="ugc"` |
| "Do-follow guest posts", packages, networks, link swaps in series | No. Against the rules, and what an update took away does not come back |

**A tool shows 300 toxic links?** Normally: do nothing. Google ignores most of them. A disavow file is only for many bought or made-up links that have brought a manual action (Search Console, Manual actions), or are likely to. Then: have them removed first, then `domain:example.com` lines. It works only for a property with a full address, not for a domain property.

## Traps
- Domain Authority, Domain Rating and spam scores are numbers of tool makers. Google does not use them. A goal of "DR 50" buys the wrong thing.
- Links weigh less than sellers say: over a million searches the connection with the rank was weak (0.26 for the number of linking sites, Ahrefs 2025).
- The same words in all links look bought. Real links have the name, the address, "here", a sentence.
- An expired domain, bought for its old links and filled with your topics: spam by name since 2024.
- Press texts spread with chosen link words, a footer link in every customer project, a badge with a link that customers must use: link schemes, unless `nofollow` or `sponsored`.
- Buying mentions in lists and forums for AI answers is the same trade in new words, and Google warns of it.
- Asking for links to a page that only sells rarely works. People link to something they can use.

## Defaults
**What earns links, for a small team, the easiest first:**
1. **Who already knows you:** suppliers, customers with a reference page, clubs, schools, partners, places where you spoke. Ask one person, name the page and the reason.
2. **Named without a link:** search for the name in quotation marks without your own site, write a short thank-you with the address.
3. **Old links that end at 404:** redirect them (`moves`). The cheapest gain of all.
4. **Something of your own:** numbers that only you have, a free tool, a table that everybody in the trade needs, a good photograph. Then tell the ten people who write about it.
5. **Local press and trade press:** a story with a person and a number, not an advertisement.

Expect that most messages get no answer. Write each one by hand. Send only what the user has approved.

**Message:**
```
Subject: Your list of repair cafes in Leeds

Hello Priya, your list has helped me twice. The one in Hyde Park has moved, the new address is ...
We keep opening hours of all 14 of them on one page, checked each month: <address>.
If it is useful for your readers, feel free to link it. Sam, Fixwell Leeds
```
**An offer of an agency.** Good signs: they ask what you earn with, want to see Search Console, name what they will not do. Bad signs: guaranteed place or DR, a fixed number of links a month, no names of the sites before you pay, "secret" methods, reports with ranks only. Ask: "Show me three sites where you placed links last month." Then open them: real readers, or casino and loans beside each other?

**Count** visits, requests and named pages that came from it. The number of links is no result.

## Prove
- Each planned link passes the question of the table. Fail: "but everybody does it".
- `rel="sponsored"` stands on every paid link on your own site: search the HTML for the names of the partners.
- No link from outside ends at 404, in the list that you have: Search Console (Links, a sample) or the server log. Check it with `site-crawl --redirects list.csv`.

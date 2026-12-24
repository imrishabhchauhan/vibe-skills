---
name: links
owns: [links from other sites, link building, bought links, bad links and disavow, guest posts, press work, journalists' questions, outreach mails and their law, communities, offer of an agency, mentions without a link]
open_when: "the user wants links, backlinks, domain authority, guest posts or press, writes to other sites, posts in communities, was offered links or SEO by an agency, or fears toxic links"
not_here: {which places fit this business: places, links between own pages: structure, reviews: local, coupons of others on your site: structure}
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

**A tool shows 300 toxic links?** Normally: do nothing. Google ignores most of them. A disavow file is only for many bought or made-up links that have brought a manual action (Search Console, Manual actions), or are likely to. Then: have them removed first, then `domain:example.com` lines. A new file replaces the old one: download that first and add to it. It works only for a property with a full address, not for a domain property.

## Traps
- Domain Authority, Domain Rating and spam scores are numbers of tool makers. Google does not use them. A goal of "DR 50" buys the wrong thing.
- Links weigh less than sellers say: over a million searches the connection with the rank was weak (0.26 for the number of linking sites, Ahrefs 2025).
- The same words in all links look bought. Real links have the name, the address, "here", a sentence.
- An expired domain, bought for its old links and filled with your topics: spam by name since 2024.
- Press texts spread with chosen link words, a footer link in every customer project, a badge with a link that customers must use: link schemes, unless `nofollow` or `sponsored`.
- **No script may ask Google** which linking pages are indexed: automated queries are against its rules. `link-check` looks at the pages themselves: alive, noindex, link still there, `rel`, bad neighbors.
- **Cold mails have a law.** EU: to a new person only with consent before, for firms each country decides. UK: companies yes, with your name and a way out; sole traders count as persons. USA: allowed, also between firms, with true sender and subject, postal address, and a way out that works within 10 working days. Few personal letters are better than 2,000 mails, everywhere.
- Asking for links to a page that only sells rarely works. People link to something they can use.

## Defaults
**What earns links, for a small team, the easiest first:**
1. **Who already knows you:** suppliers, customers with a reference page, clubs, schools, partners, places where you spoke. Ask one person, name the page and the reason.
2. **Named without a link:** search for the name in quotation marks without your own site, write a short thank-you with the address.
3. **Old links that end at 404:** redirect them to the page that took over, or bring it back (`moves`). The cheapest gain of all.
4. **Something of your own:** numbers that only you have, a free tool, a table that everybody in the trade needs, a good photograph. Then tell the ten people who write about it.
5. **Local press and trade press:** a story with a person and a number, not an advertisement.
6. **Journalists who ask:** HARO is back since 2025 and free, as are Source of Sources and SourceBottle; Qwoted and Featured have a small free plan. Answer in the first hours, as the expert in person, with one fact that only you know. No texts from a machine.

**Communities** (Reddit, Quora, Hacker News, Stack Overflow, groups): read the house rules · answer fully without the link · "I work at X" in the first lines · link only if it saves the reader work · no second account, no asked votes. Most links there are `nofollow` or `ugc`: it is for people. Hacker News takes no texts written by AI, and "Show HN" only things that people can try.

Expect that most messages get no answer. Write each one by hand. Send only what the user has approved.

**Message:**
```
Subject: Your list of repair cafes in Leeds

Hello Priya, your list has helped me twice. The one in Hyde Park has moved, the new address is ...
We keep opening hours of all 14 of them on one page, checked each month: <address>.
If it is useful for your readers, feel free to link it. Sam, Fixwell Leeds
```
**An offer of an agency.** Good signs: they ask what you earn with, want to see Search Console, name what they will not do. Bad signs: guaranteed place or DR, a fixed number of links a month, no names of the sites before you pay, "secret" methods, reports with ranks only. Ask for the whole list of last month, let `node S/link-check.mjs list.txt --to <their customer>` read it, and open ten of them by hand, chosen by you: real readers, or casino and loans beside each other?

**Count** visits, requests and named pages that came from it. The number of links is no result.

## Prove
- Each planned link passes the question of the table. Fail: "but everybody does it".
- `rel="sponsored"` stands on every paid link on your own site: search the HTML for the names of the partners.
- No link from outside ends at 404: export Search Console, Links (a sample), then `link-check list.csv --to <your domain>`.

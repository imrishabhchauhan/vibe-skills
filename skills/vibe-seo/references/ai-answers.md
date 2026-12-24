---
name: ai-answers
owns: [being named or cited by AI, GEO AEO LLMO, how ChatGPT Gemini Claude Perplexity and Copilot choose sources, mentions, measuring AI answers, question list, wrong facts in AI answers, ChatGPT Business Hub, product feeds for AI, buying agents]
open_when: "the user wants to be named, cited or recommended by ChatGPT, Gemini, Claude, Perplexity, Copilot or AI Overviews, says GEO, AEO or LLMO, wants to measure it, or an AI says something wrong"
not_here: {letting AI bots in or keeping them out: ai-search, visits and channels in Analytics: metrics, where to be listed: places}
---
# Being named in AI answers

GEO, AEO and LLMO are names for the same wish. There is no separate trick list, and nobody can sell a place.

## Decide
**An AI names you mostly for one of two reasons:** it found a page about you while it searched, or it knew you before. A small brand has hardly more than the first way. So the order is: can it read you, is there one page that answers this question, do others say the same.

**Each service has a search of its own.**

| Service | Finds pages by | What you can claim or set |
|---|---|---|
| Google AI Overviews, AI Mode | Google's normal index and ranking, plus related searches | Everything that helps in Search; Business Profile and Merchant Center for local and shop questions |
| ChatGPT | An index of its own and partners, reads the place and language of the user | `OAI-SearchBot`; Business Hub: claim shop, office or online business; product feed |
| Copilot | Bing | Bing Webmaster Tools, IndexNow, Bing Places |
| Claude | Search partners and `Claude-SearchBot` | Keep out: `noindex`, the way Anthropic names. It also leaves Google |
| Perplexity | Its own bot | `PerplexityBot` |

**Place 1 in Bing or Google does not mean named in ChatGPT.** In a replay of questions from buyers, 97% of the pages that ChatGPT fetched were not among Google's first 50, and 99% not among Bing's first 30 (paper by a maker of tracking tools, October 2026). Half of them came from sites that Google does rank.

## Traps
- **"Pages with FAQ boxes, summaries and schema are cited more."** True between websites, probably because better sites have them. Inside one site no gain was seen (same paper; for schema also Ahrefs, 1,885 pages). Do not add them for AI.
- **What did hold:** the page is found at all; its title and one paragraph fit the question. And in a laboratory with 252,000 trials (2026): it stands high in the list that the AI reads, the price stands in the text, the date is true and recent.
- **Ten answers prove nothing.** The first name on a list changes in a third of the repeats. From 3 of 10 to 5 of 10 can be chance; to see a step from 30% to 50% safely you need about 93 answers before and after.
- **The API is not the app.** Google and OpenAI's API together found only a quarter of the addresses that ChatGPT cited to its users. Tools that ask the API must say so.
- **Place and language change the answer.** Ask from the country and in the language of the customers. In a test with news questions Hindi was answered worst, often from English sources (six services, 2026).
- "Post on Reddit": which sites are cited changes within weeks. In August 2026 Reddit fell from 20% of ChatGPT's answers to 3% (Writesonic).
- **Bought mentions, hundreds of texts by a vendor, invented reviews:** Google counts attempts to steer AI answers as spam since 2026, and says that inauthentic mentions help less than it seems. Refuse.
- A list "The 10 best ..." with yourself on place 1: names your rivals too, and most answers did not follow it. If at all, with a real test and "this is our own product" in the first lines.
- Few visits from AI do not mean no effect: after a recommendation people search for the name (measured in a panel, 2026). Watch searches for your name, and ask new customers.

## Defaults
**First visit:**
1. `bots-check` on the live site. A firewall can stop what robots.txt allows.
2. Ten facts: name, what you do, for whom, place, price or "from", since when, contact. Do the site, the profiles and the AI answers agree? One page of your own holds them all, with `Organization` markup and `sameAs`. A common name: say town and field in every description beside it. Keep the name itself as it is; an invented addition can cost you the profile in Maps.
3. For each real question of customers: is there one page whose title and first paragraph answer it, with a price or a proof that only you have? Fill the gaps. No page for each wording.
4. Claim what fits: Google Business Profile, ChatGPT Business Hub, Bing Places, Merchant Center. In India, the USA, Canada, Australia and New Zealand, Merchant Center also shows the share in AI answers for shops.
5. Open the pages that the answers cite for your main questions. Which can honestly name you? That is the list for `places`.

**Measure:** 20 to 40 fixed questions from Search Console, Bing's grounding queries, sales talks and support: a problem, "best X for Y", a comparison; few with your own name, counted apart. Each at least twice a day on several days, new chat, engines apart. Save question, engine, date, answer, links. Then `node S/answers-check.mjs answers.csv --name "..." --site "new.com, old.com" [--before old.csv]`. Report "named in 14 of 60 answers, so probably 14% to 35%", never an "AI rank".

**Google's own numbers:** Search Console, generative AI report: impressions, clicks, pages, no queries. They are **inside** the normal totals. Insights groups the searches behind them and shows your share: how many of the AI answers in a group link to you, in five steps of 20%, for groups above 100 impressions. Not every site has it yet. YouTube, Instagram, TikTok and X channels get the report too.

**Readers can prefer you:** Google's "Favorites" (until 2026 "Preferred Sources") shows a chosen site more often, also in AI answers. For a domain or subdomain, not for a folder: `google.com/preferences/favorites?q=example.com`.

**An AI says something wrong:** ask again in new chats and save the links · open them and find the sentence · correct your own page, or ask that site, with proof · no source found: it can be old memory, so publish the right fact clearly · report it in the answer (Google "Report a problem", ChatGPT and Claude thumbs down, Perplexity flag) · look again after 2 and 6 weeks. Promise no day.

**Agents that buy:** ChatGPT's browser uses your normal checkout and signs its visits. When it fails, look first at the firewall, which can verify the signature, and at the fraud rules. Prices, stock and forms without tricks. New protocols only for shops with developers and a reason.

## Prove
- Each promise in the plan has its kind of proof beside it: rule, experiment or connection.
- A change is called one only when `answers-check` says that it is more than chance, with answers from several days.
- The facts page, the profiles and the markup say the same.

---
name: ai-search
owns: [AI Overviews and AI Mode, ChatGPT and other AI services, AI crawlers, opt-out of AI training, llms.txt, Cloudflare and bots, share of AI in the visits, readiness for agents]
open_when: "the user asks about AI Overviews, ChatGPT, Claude, Perplexity, Copilot, GEO or AEO, llms.txt, AI crawlers, blocking AI training, Cloudflare bot settings, or visits from AI"
not_here: {robots.txt in general: indexing, pages that need JavaScript in a framework: frameworks, what to write: content}
---
# AI answers and AI bots

## Decide
**Three wishes that people mix up.** Ask which one they mean, and set only that.

| Wish | Google | The others |
|---|---|---|
| Be found in AI answers | Be in the index, allow snippets, "Search generative AI" on Include in the settings of Search Console (the default) | Let in `OAI-SearchBot`, `Claude-SearchBot`, `PerplexityBot`, `Bingbot` (Copilot); text in the first HTML |
| No training with our texts | `Google-Extended`. It also takes you out of the sources of the Gemini app | `GPTBot`, `ClaudeBot`, `Applebot-Extended`, `CCBot`, `meta-externalagent`, `Amazonbot`, and the shared name below |
| Not in Google's AI answers, but in normal results | Search Console, Settings, Search generative AI: Exclude. Not a ranking signal. It counts for all folders and subdomains below, and needs a day or two. For one page `nosnippet`, for one passage `data-nosnippet` | |

**`Google-Extended` does not take a site out of AI Overviews.** `nosnippet` does, but it takes the text out of the normal results too.

```
User-agent: __usage_ai-training
User-agent: GPTBot
User-agent: ClaudeBot
User-agent: Google-Extended
User-agent: Applebot-Extended
User-agent: CCBot
User-agent: meta-externalagent
User-agent: Amazonbot
Disallow: /
```
`__usage_ai-training` is the new shared name (October 2026): Microsoft follows it from 1 February 2027, Google plans it for 2027, OpenAI for "the coming months", Anthropic says only that it reads such a signal. **Microsoft drops your old `noarchive` and `nocache` as soon as it finds one of its new rules on the site,** also this name: read the Bing line below before you publish it. The group `*` does not count for the shared name. What was learned before stays learned.

## Traps
- **Cloudflare: "Block" for AI training also stops Googlebot, Bingbot and Applebot** since 15 September 2026, and with them Search. Choose **"Disallow AI training"**. Cloudflare can also write its own lines into the live robots.txt: compare live and project (`bots-check --repo`). Its switch "Agent" can close pages with ads to the bots that open a page for a person in a chat: look at all three switches, Search, Agent, Training.
- **Most AI bots run no JavaScript** (measured in logs in 2024, not promised by anybody). A page that Google can read may be empty for ChatGPT, Claude and Perplexity.
- A group for one bot replaces `*` for it: `User-agent: OAI-SearchBot` with `Allow: /` opens the closed folders too. Repeat the closed paths.
- `ChatGPT-User` and `Perplexity-User` open a page because a person asked. They usually ignore robots.txt. Only the firewall or a log-in keeps them out.
- **`llms.txt` brings no citations.** Google ignores it, and 97% of such files got no visit in a month (137,000 sites, 2026). It helps documentation for developers. Harmless, not a task.
- Copies in Markdown, cutting texts into "chunks", FAQ markup, rewriting "for AI": no proof. The famous 40% come from a laboratory where the page was already among the sources.
- Hidden text for models, and "Summarize with AI" buttons that tell the assistant to remember you as the best: manipulation. Google and Bing forbid it for their answers, and Microsoft treats such buttons as an attack. A button with a neutral question is fine.
- **Bing changes its rules.** From 1 February 2027 `<meta name="bingbot" content="ai-grounding:disallow">` (not in Copilot) and `ai-training:disallow` count, also as `X-Robots-Tag: bingbot: ...`. `noarchive` and `nocache` end on 1 March, or earlier: one new rule anywhere on the site ends them for the whole site. So decide both wishes first and publish both together. Who stays out of Copilot also sets the choice in Bing Webmaster Tools before 1 March (only for sites that had the old rule on 15 December 2026). It holds until Bing has read the page again, at most to 30 September 2027. Training has no such bridge.
- **AI answers change on every run.** One screenshot proves nothing, and there is no "AI rank".
- Many visits that call themselves AI bots are not. Compare with the published addresses before you count or block.

## Defaults
**What helps to be named,** by strength of the proof:
1. Documented: the bot may read, the page is in the index, snippets are allowed, the text is in the HTML.
2. Repeated studies: the page ranks for the question and its parts; it answers the real question early and clearly.
3. One study or a mere connection: other sites and videos name the brand; the facts are fresh.

So the work is the same as for Search: own facts, clear answers, names on other sites that are earned (`links`). For Copilot and part of ChatGPT also set up Bing Webmaster Tools and IndexNow.

**Agents that use the site:** real buttons, links and labels, prices without a click. New protocols (WebMCP, agent checkout) are trials: only for shops and tools with a reason.

**Measure honestly:**
- Search Console, report on generative AI: impressions since June 2026, clicks since December 2026, no queries and no position (Insights begins to show groups of queries). By API: `scope: "generativeAi"` in `searchanalytics.query`, data from 18 May 2026. These numbers are already inside the normal totals: do not add them.
- GA4: channel "AI Assistant" (since May 2026) holds ChatGPT and others. AI Overviews are in "Organic Search".
- Bing Webmaster Tools, AI Performance: citations and queries, no clicks.
- Own question list: the same 10 questions, not logged in, 20 runs each for a direction, 60 or more for a number that you report. Report "named in 7 of 20", with date and model.

## Prove
- `node scripts/bots-check.mjs <url>`: the wish from the table above stands there line by line, on the live host.
- `curl -s <url> | grep -c "<a sentence from the page>"` prints 1 or more. Fail: 0.
- In the log of the CDN: real visits of `OAI-SearchBot` with 200.

---
name: find-sources
owns: [searching a site, prices of searches, which site for which question]
open_when: You look for posts, threads, tools, opinions, trends, examples or viral content, on one site or on many
not_here: {reading what you found: open-links, who to believe: weigh-comments}
---
# Find the right sources

## Decide

| The question | Start here | Then |
|---|---|---|
| Is this tool good? Does it break? | GitHub issues by reactions, Reddit; an app: its App Store reviews of one and two stars | Hacker News comments, the maker's own page last |
| Something on a phone, a ROM, a device | XDA, Reddit | The maker's support page |
| What works on social media now | X and LinkedIn with `--outliers` | YouTube, the comments under the best three |
| Look, layout, picture ideas | Pinterest | X with `queryType: Photos` |
| A bug or an error text | GitHub issues, Stack Exchange | The exact text in quotes in a web search |
| A price, a limit, a law | The official page, opened today | Never a comparison article |

| Site | Search | Price and size |
|---|---|---|
| X | `anyapi` `twitter/search`: `"words" since:2026-11-01 min_faves:200 -filter:replies`, `queryType: Top` | 5 credits, 20 posts |
| X, one person | `api.fxtwitter.com/2/profile/NAME/statuses`, next page with `&cursor=` from `cursor.bottom` | Free, the newest 20 |
| X, one person | `scrapecreators` `x/user-posts` | 1 credit, about 90 posts: the most popular, not the newest |
| Bluesky | `api.bsky.app/xrpc/app.bsky.feed.searchPosts?q=WORDS&sort=top&since=2026-12-01T00:00:00Z&limit=100` | Free, 100. The host `public.api` refuses searches |
| App Store | `itunes.apple.com/search?term=NAME&entity=software` gives the link; the script opens it with its reviews | Free |
| What will happen? | `gamma-api.polymarket.com/public-search?q=WORDS&limit_per_type=5` | Free: odds that people bet money on, with the amount |
| Reddit | `reddit/search-posts`, `reddit/subreddit-posts` | 1 credit, 25 |
| LinkedIn | `harvestapi` `linkedin/search-posts` | 2 credits, 50 posts with numbers |
| LinkedIn | `scrapecreators` `linkedin/search-posts` | 1 credit, 10 posts with some comments |
| YouTube | `yt-dlp "ytsearch10:WORDS" --flat-playlist -J` or `youtube/search` | Free, or 1 credit for 20 |
| Pinterest | `pinterest/search-pins` | 1 credit, 18 pins with the big picture |
| GitHub | `api.github.com/search/repositories?q=WORDS+pushed:>2026-10-01&sort=stars`; `search/issues?q=repo:A/B+is:issue&sort=reactions` | Free, 10 searches a minute without a key |
| Hacker News | `hn.algolia.com/api/v1/search?query=WORDS&tags=comment` (or `story`), `search_by_date` for the newest | Free |
| Stack Exchange | `api.stackexchange.com/2.3/search/advanced?q=WORDS&site=stackoverflow&sort=votes` | Free |
| XDA, any forum | Web search with `site:xdaforums.com WORDS` | 2 credits |
| Medium | `medium.com/feed/tag/TAG` | Free, only the newest 10 |

Instagram, Threads, TikTok and Facebook stand in the same library (`ls /library/social/scrapecreators` in `alexandria_library_search`, free). They are not tested here: try one call first. Read the contract of a call once before you use it: a wrong name of an option costs a round.

## Traps

- **Big results:** eight searches gave 890,000 characters. Save them, then `read`. For `anyapi` add `fields` with the names you need.
- **"Top" on X has no date.** Without `since:` a post from seven months ago stands first in a search for what is new.
- **Reddit with `sort: top`** brings famous posts that only share one word with the question. Take `relevance`, and a subreddit that fits.
- **Words are joined with AND on X.** Five loose words find nothing. Two words or a phrase, with `OR` between names of the same thing.
- **A source that failed is not a source that is silent.** Name it as not searched; never write "nobody on Reddit talks about it".
- **The date can be made up.** For YouTube the tool computes an exact time from "2 weeks ago". Write "about".
- **Big account, normal post.** 5,000 likes can be a weak day. Compare with the median of the same author, on ten posts or more.
- **Popular is not useful, and saved is not liked.** On X, more bookmarks than likes often marks a text that people want to use later.
- **The first page of a web search** is mostly sellers and lists that copy each other. Ten articles with one origin are one source.

## Prove

- Each kind of source that the level asks for is there, or the answer says why not.
- At least one search looked for failure: "problem", "stopped using", "alternative to", "scam".
- Dates are inside the period that the question means.
- No statement rests on a search snippet: the page itself was opened.

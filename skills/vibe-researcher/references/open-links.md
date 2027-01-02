---
name: open-links
owns: [route for one link, comments of one post, login walls]
open_when: You read a post, thread, video or page that needs more than the script gave, or a tool answers with a login page, nothing or too little
not_here: {searching a site: find-sources, judging comments: weigh-comments}
---
# Open a link and all its comments

## Decide

Measured in December 2026 and January 2027. "Free" is what the script does by itself.

| Site | Free | Missing part |
|---|---|---|
| X | Full text, articles, pictures, all numbers, and the replies: best and newest, `--pages 9` for more | Answers below a reply: open the link of that reply, free. Quote posts: `twitter/search` with `quoted_tweet_id:ID`, 5 credits for 20 |
| Bluesky | The post and every reply | Nothing |
| App Store | Rating and the newest written reviews of one country, up to 500 | Google Play: no free route found |
| LinkedIn | Nothing clean | `linkedin/post`, 1 credit, for text and number of comments; `linkedin/post-comments` of `harvestapi`, 2 credits for 50 with their answers |
| Reddit | From a home address: refused. From a server, the feed `/comments/ID/.rss`, about one call a minute, without points | `reddit/post-comments`, 1 credit for each page |
| YouTube | Title. Subtitles with `yt-dlp` | `youtube/video-comments`, 1 credit for 20 |
| Pinterest | The page has the picture links | `pinterest/pin`, 1 credit. Pins have almost no comments |
| GitHub | Issue, pull request, all comments; repository with its text | Line comments of a pull request: `/pulls/N/comments` |
| Hacker News, Stack Exchange | Everything | Nothing. Hacker News does not publish points of comments |
| XDA, other XenForo forums | Every post of every page | Normal readers get 403 there. Paid: page scrape, 1 credit |
| Medium, news | Mostly refused | Page scrape, 1 credit. A paid article stays cut: say so |

- Picture in a post: open it and look. On X the picture is often the message, and no text route reads it.
- Video: subtitles first. No speech: take one frame each second or two and look at them.
- Links in the post and in comments: open those that carry a claim, one step deep. Two steps on god level.
- Dead or changed page: `https://archive.org/wayback/available?url=...`. Give the date of the copy.

## Traps

- **No tool gives all replies on X.** Under a small post the script reads all of them; of 163 it got 66, of 921 it got 313. The best-liked come first, so that is enough to judge. Pay only when the script says that the free way stopped, or when one missing answer decides: `conversation_id:ID` finds deeper ones under posts younger than five days. `read` takes several files together.
- **Read the quote posts too.** People who add an idea quote; people who say "great" reply. Under one article all replies were praise, and the quotes had the only new tip.
- **"200 OK" is no proof.** X, LinkedIn, Reddit and Medium send a login or block page with a good status. Look for a sentence of the post in what came back.
- **Cut text on X.** `full_text` ends early on long posts, and an article shows only a `t.co` link. The free embed service of X cuts at 280 characters. The script has the full text.
- **The LinkedIn address needs its end:** `...-activity-7537513975794712576-7j73`. Without the last four signs the tools answer 400 or 404. Never shorten or guess it; search for the post to get it.
- **The number on the page counts more than you can get:** LinkedIn counts answers to comments, X counts hidden and deleted replies. A post with 25 comments gave 18 and 7 answers, which is all of them. Count both levels before you say that some are missing.
- **Comments without text** are pictures. Name them as unread, or open them.
- **`replies.more.cursor` on Reddit** can point to a reply you have. Following it costs a credit and brings nothing.
- **A block is an answer.** After a captcha, a 403 or "slow down", take the next route in the table. Never the same site again with another account, address or browser: that gets the user's account closed.
- **Error 429 means wait.** It does not mean that there are no subtitles or no comments.
- **A forum page links to other threads.** Take the number of pages from links of this thread only.

## Prove

- The number read stands beside the number the site shows, and the difference has a reason.
- Every picture and video of the main post was looked at, or is named as not seen.
- The last page of comments was reached, or the level's limit stopped it and the answer says so.

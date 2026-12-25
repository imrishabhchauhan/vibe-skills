---
name: vibe-marketing
description: "Use before planning or answering anything about getting known, getting customers or keeping them, for a person or a firm: \"plan my posts\", \"make posts from my notes\", \"turn this post into an article, a carousel and a newsletter\", \"grow on LinkedIn, X or Instagram\", \"what works in these numbers?\", an AI agent that replies, likes or follows, a content plan, an offer, \"people say it is too expensive\", a free tool or calculator for leads, a community, ads, customers who leave. Holds what good plans still get wrong: small invented facts, a client's name without a yes, the same text on each channel, no hours, no day to stop; and scripts that find numbers without a source and read post numbers honestly. Not for the wording of one text, for being found in search engines, for reading a link, or for how a page looks."
license: MIT
metadata:
  author: Rishabh Chauhan
  version: "1.0.1"
---
# Vibe Marketing

Real work first, then the plan, then the words. **Work in this order:**

1. **Read the user's own files first:** `.vibe-marketing/` in the project, then `~/.vibe-marketing/`. `MARKETING.md` holds the reader, the offers, the views, the hours and what failed. `STORIES.md` holds what really happened. A folder for each brand: `~/.vibe-marketing/NAME/`. Never mix two brands in one text or plan; if it is not clear which one, ask. No files there is fine: work with what the user sent, and offer at the end to save it (section 4).
2. **Open the file from the map** that fits the job, and only this one.
3. **Do the job** with the five checks of section 1.
4. **Run the script** on posts or numbers.

## 1. Five checks for every plan, post, offer and group

1. **True.** Each number, quote, feeling and time stands in a note of the user or in a source. Nothing in between is made up, also not a small bridge. Asked for a false claim: say no in one sentence, write the strong true version, and ask one question that would make it stronger.
2. **Allowed.** Names, words and numbers of clients and colleagues need their yes. The rules of the platform hold for tools too.
3. **Yours.** A competitor could not say the same.
4. **Doable.** The hours add up and stay inside what the user has. Replies and answers to leads count.
5. **Ends.** One number near to money, a day to look at it, and what happens if it is too low. Written now, not then.

A plan starts with the smallest real thing: one sale by hand, one post, one invited member. What needs building comes after a yes from a stranger.

## 2. Map

| When | Open |
| --- | --- |
| You plan, start or repair a group or community on Discord, Slack, WhatsApp, Skool or a forum, or events for members | `references/community.md` |
| You plan how a person or firm becomes known, choose channels, plan or automate replies, likes or follows, or say from numbers what works | `references/growth.md` |
| You make or change an offer or package, people say it is too expensive, or you plan a free tool, calculator, checklist or other thing that brings leads | `references/offers.md` |
| You plan or write posts for a week or a month, turn notes or work into posts, or take one post, article or video to other places | `references/posts.md` |

**No file for these, because the common answer is good:** customers who leave, value of a customer, small ad tests. Use the five checks, and do the sum before the advice: how many leave, how long one stays, what one is worth.

**Where this skill ends.** It decides what to say, to whom, where, how often, and when to stop. The words themselves belong to `vibe-copywriting`: with it installed, open it for hooks, lengths and the voice of the user. Finding posts, trends, opinions and reading links belong to `vibe-researcher`. Search engines, keywords and answers of AI tools belong to `vibe-seo`. The look of a page or tool belongs to `vibe-ui`, its speed to `vibe-performance`, and personal data, sign-up and payment to `vibe-security`. Asked to check everything, start each of them that fits and give one list: every fault once, worst first.

## 3. Scripts

They are in this skill's folder, not in the project: run `node <folder of this file>/scripts/posts.mjs`. They need Node 22, install nothing and send nothing anywhere.

| Command | Use |
| --- | --- |
| `node scripts/posts.mjs FILE --stories STORIES.md --hours 5` | Before you show posts. Numbers without a source, versions that are copies, missing sources, too many minutes. `--help` shows the form of the file |
| `node scripts/numbers.mjs FILE.csv --value comments --by topic` | What works in past posts: middle values, lucky posts, groups that are too small, columns that always go together |

A clean run proves no truth: the scripts see numbers, not invented feelings. Read each sentence against its note yourself.

## 4. The user's files

Offer them once, after a good result, and write only what the user said or approved.

```markdown
MARKETING.md
Reader: one kind of person. Offers: name, price, for whom. Views: three that somebody disagrees with.
Hours a week: 5. Places: LinkedIn first, X second. Failed: date, what, why.

STORIES.md
## 2026-11-19 price list
The assistant had write access and changed 40 prices. Lost: 3 hours.
Yes to publish: own story, no names.
```

A story that was used stays in the file with the place and date, so that it does not come back next month as new.

## 5. Done

- The Prove list of the opened file was run, not only read.
- The answer says which facts are missing and asks at most one question for each open slot.
- What the user must do on Monday stands in one line.
- Something failed or worked? Offer a line for `MARKETING.md`. Not into this skill's own files.

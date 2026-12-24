---
name: posts
owns: [a week or month of posts, one idea in several places, stories from notes, which idea is worth a post, facts and permission in posts]
open_when: "you plan or write posts for a week or a month, turn notes or work into posts, or take one post, article or video to other places"
not_here: {choosing a channel and replies: growth, reading the numbers of posts: growth}
---
# Posts

A post is one thing that really happened, or one view that costs something to say.

## Decide
1. **What happened?** Take the story bank first (`STORIES.md`), then what the user sent. List the ideas in one line each: idea, its source, who would send it to a colleague. Show the list before you write more than two posts, if the user can answer.
2. **Which ideas are worth it?** Ask of each: has everybody heard it, can it be proven, could only this person say it? A true small thing with a number beats a big common truth.
3. **Is a story missing?** Ask one short question that can be answered in a voice note: "What went wrong for a client this month, and what did it cost?" Write the rest, and leave this slot open. Never fill it.

## Traps
- **Small inventions between the facts.** They come in the bridges: "he knew exactly what to build", "the room went quiet", "last year", "clients keep asking me", what somebody learned or felt. Read each sentence and point at its note. No note: cut it, or ask.
- **People in the story.** A client's name, a colleague's words, an open deal, a price that was asked: name them to the user as "needs a yes from ...", and write the version that works without the name ("an insurer", "one of the clerks").
- **The short version is the long one with less.** The second place gets another way in. LinkedIn tells the scene, X gives the one line that people argue with, a carousel shows the steps, an article explains why. If the first lines could be exchanged, write one of them again.
- **More length than facts.** Three facts carry a post, not an article. Say which facts are missing for the long form and ask for them, before you stretch.
- **All on one day.** The strongest place first. The next one some days later, with what the comments taught. X counts very similar posts on one or more accounts as spam.
- **The same text on Medium and on an own site:** the own site first, then Medium's import with the canonical link to the site.

## Defaults
- A week for one person: 3 to 5 ideas, no fact as the main point twice. One of them may be a mistake or a no.
- Below each post one line for the author, not for the reader: `Source: 19 Nov, price list · needs a yes: none · 25 min`.
- The time of the week is added up and holds the replies: about a third of the hours. Too much: fewer posts, not shorter replies.
- One name for one idea in every place (`price-list-40`), so that its versions can be compared later.
- Posts that did three times the usual number go to the next place. The rest stay where they are.
- The end of the plan: one number to look at and the day. "On Friday: did somebody from an office team write to me or ask a question?" Likes alone do not count.

## Prove
- `node scripts/posts.mjs FILE --stories STORIES.md --hours 5`: numbers that are in no source, versions with the same first line or the same sentences, posts without a source, the sum of the minutes.
- Cover the name of the author. Could a competitor post it? Then it is not worth a slot.
- Read only the first lines of the week. Five different doors, or one door five times?

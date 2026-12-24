---
name: vibe-copywriting
description: "Use before writing, rewriting, shortening or checking any text that must win, explain or tell something to a reader, even one headline, subject line or caption: web and sales pages, prices, ads, emails, WhatsApp and SMS, video scripts, posters, brochures, proposals, articles, slides, posts, bios, notices. Holds the faults that good drafts still have (facts said twice, small inventions, too long, a line any competitor could use), platform limits checked in December 2026, and a script that counts characters and finds repeats. Also use when a text should sound human, natural or less like AI, whoever wrote it, or a task needs such words and nobody mentions copy. Not for words inside a product's screens such as labels, errors and menus, for page layout or design, for code comments, commit messages or technical documentation, and not for answers in chat."
license: MIT
metadata:
  author: Rishabh Chauhan
  version: "1.3.1"
---
# Vibe Copywriting

This file is only a map. **Work in this order. It decides if the skill helps:**

1. **Read the voice file, the rules that win over this skill:** the project's agent instructions and `.vibe-copywriting/VOICE.md`, then the user's own `~/.vibe-copywriting/VOICE.md`. Look in the home folder every time; no file there is fine. The project's rules win over the user's. A voice file may name more files for one brand or channel: open only the one that fits. For a public page, `.vibe-seo/SITE.md` there or in the home folder can hold what may be claimed and what never.
2. **Write the whole draft down now, in your own way,** from the request and the voice file: into a temporary file, because the script needs one. Without file tools, as a message that starts with "Draft:". No reference file is open yet. In our blind tests, texts written with the rules in mind were flatter and no better. The same rules used to edit a finished draft won.
3. **Only after the draft exists, open `core` and the file for the channel** (section 4), also when the text is short, and edit the draft with them. A name such as `email` means `references/email.md`. Two or three files are enough.

## 1. Pick the mode from the user's words

| They ask | Do | End with |
|---|---|---|
| Write, create, "I need a ..." | **Write.** Draft, then section 2 | The finished text, then what to check |
| Rewrite, improve, "make it sound human" | **Rewrite.** Their text is the draft. Open `human` first: it says what stays word for word. A sentence that works is not touched, and a text that works comes back as it is | The text first, nothing before it. Below it only a question whose answer changes the text |
| Shorten, make it fit | **Cut.** Whole facts go, not small words. Change no other line | The text, its count, and which facts left |
| Review, check, "is this good?" | **Review.** Change nothing | Faults by harm to the reader, each with its line and a better one, then ask |
| Several channels at once | **Campaign.** One brief, then one channel at a time with its own file. Each has a new job | Each text in its real form |

A text that works stays. "I would send it as it is" is a full answer to a review.

**Where this skill ends.** Labels, buttons, errors and empty states inside a product, and the layout of any page, belong to the skill `vibe-ui`, if it is installed. On a landing page `vibe-ui` decides the order and the look, this skill the sentences. Without `vibe-ui`, write a label or an error with `core` alone: what happened, what to do now, the same verb everywhere. How fast a page loads belongs to `vibe-performance`. What people search, whether a page is worth writing for it, what its search title and description must hold, and how search engines read it belong to `vibe-seo`: take its brief, then write. What a login, reset or payment message may reveal, and who gets it, belongs to `vibe-security`. Facts, examples and opinions that must first be found come from `vibe-researcher`. Which posts to make, where and how often, the offer itself, and what the numbers say belong to `vibe-marketing`; this skill writes the words. Alternative texts are written here (`pictures`). Asked to check everything, start each of them that fits and give one list: every fault once, worst first.

## 2. How to edit the draft

1. **Keep every line that works,** with its warmth and its own idea. The files are a check list, not a style.
2. **Change a line only for a reason:** the reader is misled or slowed down, hears the same thing twice in one view, a statement has no source, a limit is broken, or a part cannot go out as it is.
3. **Check the facts, sentence by sentence:** where does the user say this? An effect ("so nothing is forgotten"), a reason, an example or an offer of help that you added goes out. Each fact of the user stands. Ask only for what changes the text and cannot be found: at most 3 questions, all at once. Without a chat, make the text complete without the missing fact, and ask below it.
4. **Run the script,** then the Prove list of the file. Fix and check again. After a rewrite or a cut, save the old text too and add `--against`: it lists what was lost and what is new.
5. **Hand over the text first,** ready to go out. Then up to three lines: what to check, what is missing. Nothing extra: no list of what you cut, no report about the script.

## 3. True and fair

- No invented number, customer, quote, rating, award, feeling or process step. Not as an example either, unless it is marked as one.
- A claim about health, money, law or results needs a source that the user can show.
- Do not write reviews by people who do not exist, or a message that hides who sends it.
- Check that a weekday fits its date, and that a date is not in the past. A text that stays for years is true next year too (`core`).
- Nothing is sent, posted or published by you without a clear yes for this text.

## 4. Map

| When | Open |
| --- | --- |
| Always, when the draft is written and before the file for the channel: the brief, the ten versions and the check that every text needs | `references/core.md` |
| A text should sound human, or it sounds generated, stiff or generic, or it is long, personal or signed by a person (article, post, bio, letter) | `references/human.md` |
| The first screen of a website, app page or event page needs its headline, subline, buttons or an idea for the scene | `references/hero.md` |
| A landing page, website page, price section, product description, questions and answers, or the title and description for search | `references/sales-page.md` |
| You write or check a Google, Meta, LinkedIn or YouTube ad, or the words on an ad picture | `references/ads.md` |
| You write an email: reminder, welcome, invoice, newsletter, sales or a personal message to one person | `references/email.md` |
| You write a WhatsApp message or template, an SMS or another short message to a customer's phone | `references/chat-messages.md` |
| People must do something right from the text: a notice, instructions, a safety or change message, a guide, or many readers use English as a second language | `references/simple-english.md` |
| You write a script for a reel, short, product film, tutorial or voice-over, or the title and thumbnail words of a video | `references/video-scripts.md` |
| Words stand on a picture: poster, banner, social picture, carousel, infographic, certificate, text that an image tool must draw, or the alternative text of a picture | `references/pictures.md` |
| A brochure, leaflet, handbook, e-book, PDF, letter or proposal | `references/print.md` |
| You write, plan or update an article, blog post, guide or help page for search or for a magazine | `references/articles.md` |
| You write slides, a pitch deck, speaker notes, or words that somebody will say: a talk, a pitch, a meeting update, an answer for a call or interview | `references/slides.md` |
| You write a post, caption, thread, bio, profile text, hashtags or an answer to a comment | `references/social.md` |

## 5. The script

It is in this skill's folder, not in the project: run `node <folder of this file>/scripts/copy-check.mjs`. It needs Node 22 and installs nothing.

| Command | Use |
|---|---|
| `node scripts/copy-check.mjs text.md` | Long sentences, machine patterns, repeated facts, leftover placeholders |
| `node scripts/copy-check.mjs text.md --channel email` | The same, and the limits of each part. `--channels` lists all names and how to mark the parts |
| `node scripts/copy-check.mjs text.md --against old.md` | Also numbers, prices, dates, links, quotes, conditions and "not" that the old text has and the new one lost, and numbers that are new |
| `node scripts/copy-check.mjs text.md --words FILE` | Also words that the user does not want, one pattern per line |

Exit code 1 means that there is something to look at, 2 that the script could not tell: that is not a pass. A hit in a quote or a product name is fine; say so. "Clear" does not mean that the text is good.

## 6. Done

- The Prove list of the channel file was run, not only read.
- Every fact has a source. Each part that is read alone is complete.
- The user can send the text as it is. A bracket stands only for a link, a phone number or a date that nobody gave you.
- **The user corrects a line?** Fix it, look for the same fault in the rest, and offer to write the rule into their `VOICE.md`. Not into this skill's own files.

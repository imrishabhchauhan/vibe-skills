---
name: vibe-copywriting
description: "Use before writing, rewriting, shortening or checking any text that must win, explain or tell something to a reader, even one headline, subject line or caption: web and sales pages, prices, ads, emails, WhatsApp and SMS, video scripts, posters, brochures, proposals, articles, slides, posts, bios, notices. Holds the faults that good drafts still have (facts said twice, small inventions, too long, a line any competitor could use), platform limits checked in December 2026, and a script that counts characters and finds repeats. Also use when a text should sound human, natural or less like AI, whoever wrote it, or a task needs such words and nobody mentions copy. Not for words inside a product's screens such as labels, errors and menus, for page layout or design, for code comments, commit messages or technical documentation, and not for answers in chat."
license: MIT
metadata:
  author: Rishabh Chauhan
  version: "1.4.2"
---
# Vibe Copywriting

**Most texts need one reading step, then the answer.** Two at most, when the script has to count.

1. **Read everything in one call:** both voice files and the file for the channel (section 4, usually one, rarely two). `SKILL` is the folder of this file:

   ```bash
   tail -n +1 .vibe-copywriting/VOICE.md ~/.vibe-copywriting/VOICE.md "SKILL/references/email.md" 2>/dev/null; true
   ```

   Without this shell, open the same files side by side in one step. **A voice file that does not show up does not exist: do not search for it again.** If there is one, it wins over this skill, except for the reader's language (section 2), and the project's wins over the user's; the project's agent instructions count too. It may name more files for one brand or channel: open only the one that fits. For a public page add `.vibe-seo/SITE.md` and `~/.vibe-seo/SITE.md` to the call: what may be claimed and what never.
2. **Draft in your own way,** from the request and the voice file, without writing it out for the user. Then edit it with section 2 and the channel file. They are a check list, not a style: in blind tests, texts written to the rules were flatter, and finished drafts edited with them won.
3. **Run the script only where section 5 says so.** Then hand over.

## 1. Pick the mode from the user's words

| They ask | Do | End with |
|---|---|---|
| Write, create, "I need a ..." | **Write** | The finished text, then what to check |
| Rewrite, improve, "make it sound human" | **Rewrite.** Their text is the draft. Read `human`: it says what stays word for word. A sentence that works is not touched, and a text that works comes back as it is | The text first, nothing before it. Below it only a question whose answer changes the text |
| Shorten, make it fit | **Cut.** Whole facts go, not small words. Change no other line | The text, its count, and which facts left |
| Review, check, "is this good?" | **Review.** Change nothing. "I would send it as it is" is a full answer | Faults by harm to the reader, each with its line and a better one, then ask |
| Several channels at once | **Campaign.** One brief, all channel files in the one call. Each text has a new job | Each text in its real form |

**Where this skill ends,** if the others are installed. `vibe-ui`: labels, errors and layout of a product. `vibe-seo`: what people search, search titles. `vibe-security`: what a login or payment message may reveal. `vibe-researcher`: facts to be found. `vibe-marketing`: the offer, the plan, what numbers say. `vibe-performance`: slow pages. Without `vibe-ui`, a label or an error says what happened and what to do now, with the same verb everywhere. Asked to check everything, start each that fits and give one list: every fault once, worst first.

## 2. Edit the draft

Keep every line that works, with its warmth. Change a line only when one of these fails:

- **The real reason.** Why people buy, come or answer often stands in the request in passing ("a quiet evening"). It belongs in the headline or the first two sentences.
- **Small inventions,** sentence by sentence: where does the user say this? These slip in: a service, area or guarantee that is usual in the trade, an effect ("so nothing is forgotten"), what happens on a first visit, how the owner felt, how fast somebody answers, what stays free. They go out, or become a question below the text.
- **A number keeps its condition** in each part that is read alone: "usually", "from", "in a trial of four weeks", "one customer". No room for both? Then the number goes.
- **The same fact twice in one view:** headline and subline, subject and preview, intro and closing box. Give it its one strongest place.
- **A part that needs another part.** Subject, picture, button and body are often read alone. The body is complete without the lines around it; the price, the date or what to do may stand in two parts.
- **Lost facts.** Each fact of the user stands, or you say below the text that it left.
- **The biggest doubt** (price, time, trust) is answered before the action. One action, and its words say what the reader gets.
- **A text that stays is true next year:** "since 2014", not "12 years"; "3,400 students by December 2026"; no new, now, currently. A year in a title goes up only when the content was checked for that year; a year that names a law, a report or an edition stays. Name below it what to check again.
- **A fault that words cannot repair** (the price, the timing, the list, a law, a platform rule): write what is true today and say in one line what has to change.
- **Length.** First drafts run 30% to 100% over. Cut repeats, then explanations, then the summary at the end.

**Hand over the text first,** ready to copy, in its real form and in the reader's language: French for guests from Quebec, whatever language the request is in, with the user's language below it to check. "English only" in a voice file speaks of the user's own market. Only a reason not to send it at all (a law, a wrong fact) stands above the text, in one or two lines. Then up to three lines: what must be checked or known before it goes out, and what is missing. Ask only for what changes the text, all at once, and make the text complete without it. A `[bracket]` stands only for a link, a phone number or a date that nobody gave you. No extras, no list of what you cut, no report about files or the script.

**The user corrects a line?** Fix it, look for the same fault in the rest, and offer to write the rule into their `VOICE.md`, not into this skill's files.

## 3. True and fair

- No invented number, customer, quote, rating, award, feeling or process step. Not as an example either, unless it is marked as one.
- A claim about health, money, law or results needs a source that the user can show.
- Do not write reviews by people who do not exist, or a message that hides who sends it.
- Check that a weekday fits its date, and that a date is not in the past.
- Nothing is sent, posted or published by you without a clear yes for this text.

## 4. Map

| When | Open |
| --- | --- |
| A headline or title has to carry the text, the user wants versions to choose from, or no other file fits | `references/core.md` |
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

**Run it** when a platform refuses or cuts at a number (ads, SMS, WhatsApp template, X, bio, search title), when a rewrite or cut had many facts, and for a text over about 300 words. **Skip it** for a short email, chat message, caption or reel, for a review, and for word patterns in other languages (it knows English only; the counts are always right).

It needs Node 22, installs nothing, and takes the draft directly, without a temporary file:

```bash
node "SKILL/scripts/copy-check.mjs" - --channel google-ad <<'E'
Headlines:
...
Descriptions:
...
E
```

In other shells give a file name instead of `-`. Run it once; a second time only if you changed a line that was over a limit.

| Option | Use |
|---|---|
| none | Long sentences, machine patterns, repeated facts, leftover placeholders |
| `--channel email` | Also the limits of each part. `--channels` lists all names and how to mark the parts |
| `--against old.md` | Also numbers, prices, dates, links, quotes, conditions and "not" that the old text has and the new one lost, and numbers that are new |
| `--words FILE` | Also words that the user does not want, one pattern per line |
| `--year 2027` | Also whether weekdays fit their dates |

Exit code 1 means that there is something to look at, 2 that the script could not tell: that is not a pass. A hit can be right, "clear" does not mean good.

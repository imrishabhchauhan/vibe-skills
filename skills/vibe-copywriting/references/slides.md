---
name: slides
owns: [slide headings, words on slides, pitch deck story, speaker notes, talks]
open_when: "you write slides, a pitch deck, a talk or speaker notes"
not_here: {proposals as a document: print, films: video-scripts}
---
# Slides

People read or listen, never both.

## Decide
1. **Do you speak, or do they read it alone?** Speaking: up to 20 words on a slide with its heading. Sent as a file: up to 45, and it works without you. Unknown: ask, or write for speaking.
2. **Write only the headings first.** Read them aloud. If they do not make the case, no design saves it.
3. **What will they ask in the room?** Look for the step in the story that does not follow: a new market on the last slide, a target without a reason, a price below the cost. Answer it on a slide or name it to the user.

## Traps
- **Two ideas on the money slide.** Price, revenue today and the cost of the part are three facts for two slides or for your voice. Keep the one that proves the heading, and give the other a slide of its own if investors decide by it. Customers, rooms and nobody lost are one idea: they stay together.
- **Numbers you calculated yourself** look like facts of the company. Show the sum (80 x €25) in the notes and tell the user. "Pays for itself" needs all costs, not only one.
- **A survey without its base.** "1 in 4 clinics" is a claim about all of them. "1 in 4 of the 52 clinics we asked" is true.
- **The last slide says "Thanks" or "Questions".** It stays on the screen the longest. Put the ask on it: how much, for what, the next step, one contact.

## Defaults
- One idea per slide. The heading is the point as a sentence, up to 10 words: "Nobody answers the phone after 17:00", not "Problem".
- Up to 4 bullets of 8 words. Often one number and its noun is enough.
- Pitch: who we are, problem with one number, today's way, our answer, proof, how we earn, market, why us, team, plan, ask. Move the strongest proof forward.
- Teaching: the result they will have, the idea, one example, they try, common mistake, next.
- Client meeting: their goal, the gap, what changes, proof, plan, next step.
- Title slide: the name and the one line that makes them listen.
- Notes, if asked for: what to say, the example, the line that leads to the next slide.

## Prove
- The headings alone make the case, in order, without a gap.
- `node scripts/copy-check.mjs FILE --channel slide` counts each slide; put `---` between slides. `--read-alone` for a deck that is sent.
- Each number is the same on every slide.
- Show one slide for 3 seconds to somebody outside the field. They can say its point.

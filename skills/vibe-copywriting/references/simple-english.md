---
name: simple-english
owns: [Simplified Technical English, instructions, notices, warnings, steps, times that cannot be misread]
open_when: "people must do something right from the text: a notice, instructions, a safety or change message, a guide, or many readers use English as a second language"
not_here: {plain words in selling text: human, long guides that sell something: articles}
---
# Simple English

Rules in the spirit of ASD-STE100, the controlled English of aircraft manuals (Issue 9, January 2025). A mechanic may not guess. Your reader may not either.

## Decide
1. **What must be different after reading?** List the actions, one line each. Everything else is short or gone.
2. **Who does not fit the normal case?** Night shift, part-time, somebody on leave, somebody without a phone. Read the facts for them: can they really do it in the hours given? If not, say so to the user. Do not write over the gap.
3. **Where is it read?** On a wall: the change and the date readable from 2 meters. In an app: the first line is the whole message.

## Traps
- **"Midnight on Friday" is two different nights.** "Next Friday" is two different days. Write the last good moment with day, date and clock time: "until Friday 6 March, 23:59".
- **"Opens only 2 minutes after"** can mean two things, and a wait inside a sentence is missed. In a sequence each action gets its number, also the waiting: "1. The program ends. 2. Wait 2 minutes. 3. Look for the green light. 4. Open the door."
- **Only the forbidden.** "Do not park at door 3" needs its partner: "Park behind the yellow line." And the other way round: a real ban is said as a ban, in its own heading.
- **Two verbs for one action** (switch off, turn off, stop). One verb in the whole notice.
- **A reason that takes three lines.** One short reason makes people follow a rule. More is not read.

## Defaults
- One instruction in one sentence. Up to 20 words for an instruction, 25 for a description. On a wall, aim for 12.
- Command, simple present, simple past or future. "The machine stops", not "will have been stopped".
- Condition first, then the action. The danger stands before the step that causes it.
- Active voice: name who does it. At most three nouns in a row.
- A word that learners may not know gets two easy ones beside it: "blinks (goes on and off)". Keep the names that people use on site.
- The one rule that protects people may stand twice: in its step and as a ban.
- Keep "the" and "a". No "and/or", no "(s)", no semicolon.
- Order: what changes and when, what you must do, where and until when, what to bring, what if something goes wrong, who to ask.
- Three facts or more become a list. A when, where and bring list may use labels.
- 24-hour time or am and pm, as the workplace writes it. Never both.

## Prove
- Give it to somebody who did not know about the change. Ask: what do you do, by when, where, with what? One wrong answer fails.
- Walk through it as the person from step 2 of Decide.
- `node scripts/copy-check.mjs FILE --channel notice` finds sentences over 20 words, "midnight" and "and/or".
- Translate it into another language and back with any tool. A sentence that changes its meaning was not clear.

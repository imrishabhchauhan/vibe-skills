---
name: email
owns: [subject lines, preview text, email length, reminder emails, email series, one-to-one emails]
open_when: "you write an email: reminder, welcome, invoice, newsletter, sales or a personal message to one person"
not_here: {WhatsApp and SMS: chat-messages, letters and offers on paper: print}
---
# Email

## Decide
1. **One job.** Who reads it, what happened, the one action. A second job is a second email.
2. **What does the reader lose or get, and when?** For a reminder this is the order: what it is about, what ends and when, what they get when they act.
3. **Can they do it from the first screen?** The button comes right after the reason to act. Side information (change the date, questions) stands below it.

## Traps
- **Subject, preview and first sentence say one thing three times:** "Renew by 9 June", "Your permit ends on 9 June", "remember to renew by Tuesday 9 June". Divide them: subject = the thing and the date, preview = the amount or what is lost, first sentence = what is open. Something nice ("a day in York") is no preview for a reminder.
- **The reader's day in the inbox shows only the start of the subject.** Put the meaning into the first 33 characters: "Parking permit: renew by 9 June", not "A friendly reminder about your permit".
- **What is open stands only in the preview.** Many people never see it. The body says by itself what is not done yet (not paid, not signed, not booked) and what happens after the date, in one full sentence, and what is free or what it costs: "The €40 for your permit is not paid yet. After 9 June the space goes to the next person on the list."
- **A rule cut to a riddle.** "After 9 June: new form." Somebody who meets the rule for the first time needs a whole sentence with who, when and what.
- **A way out without a way.** "You can change the date" needs the how. If the request does not say it, do not invent one: "Reply to cancel" can bind the client. Name the gap below the text.
- "Re:" or "Fwd:" on a message that is no reply breaks Gmail's rules for senders. "URGENT" and "Last chance" without a date hurt trust.
- **A series that repeats itself.** Each email needs a new reason: the gain, the proof, the biggest doubt, the true end. It stops when the person acts.

## Defaults
| Email | Words in the body, at most |
|---|---|
| Code, password, security | 60 |
| Reminder, date, payment | 90 |
| Welcome, result, one-to-one | 120 |
| Sales | 150 |
| Newsletter | 250, easy to scan |

- Subject up to 50 characters. Preview 40 to 90 characters with a new fact.
- Three facts or more (date, time, place, amount) stand in a small list, not in a sentence.
- One main button that names the result: "Renew my permit for €40".
- To one person: the reason you write in the first line, one question at the end, no headings and no button.
- Dates with the weekday. Check that the weekday fits the year.

## Prove
- Script, for a newsletter, a series or a template to many people: `--channel email --max-words 90`, with `Subject:`, `Preview:`, `Body:` and `Button:` lines.
- Read only subject and preview. You know what it is about and why today.
- Read it as somebody who already did it. One line tells them that they can ignore it, or the sending rule excludes them.
- Fill in the longest real name and an empty value. No raw placeholder is left.

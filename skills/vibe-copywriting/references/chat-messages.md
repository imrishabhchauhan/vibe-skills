---
name: chat-messages
owns: [WhatsApp templates, WhatsApp messages, SMS, template variables, message buttons, marketing or service message]
open_when: "you write a WhatsApp message or template, an SMS or another short message to a customer's phone"
not_here: {emails: email, instructions with several steps: simple-english, posts in channels: social}
---
# Chat messages

It arrives between messages from family. Be useful in two seconds, or be muted.

## Decide
1. **Service or marketing?** WhatsApp treats a message as marketing as soon as it holds an offer, a tip to buy more or a renewal, also inside an order update. Service templates (Meta calls them utility) hold only news about something the person already ordered or asked for. A mix is marketing.
2. **What does the notification show?** The first line after the name. That line is the news.
3. **What is the one tap?** Everything that the page behind the button explains stays on that page.

## Traps
- **A letter in a chat window.** Drafts run to 65 to 90 words with the facts inside sentences. Start with one full sentence: what happened and what to do until when. Then the facts on their own lines, a blank line between blocks. A label only where the fact is unclear without it: "Slots: open until 3 June" is harder than "Please choose a day until 3 June."
- **A template that starts or ends with a variable is refused.** So is one with two variables side by side, a gap in the numbers, or too many variables for its length. Put real words around them: "Your glasses are ready, {{1}}. We are open until 18:00." is fine, "{{1}}" as the last thing is not.
- **A relative time in a template.** "In 10 days" is wrong when it is read later. Use a variable with the date.
- **An order number as a public link** can be guessed. Tell the developer to use a random code.
- **A free broadcast to a big old list.** One list holds 256 contacts and reaches only people who saved the business number, and some countries cap free broadcasts per month. To reach the rest: paid business broadcasts in the app, where they are offered, or a marketing template on the WhatsApp Business Platform, both paid per delivered message. All of them need people who agreed; blocks and reports can cost the number. Say this in one or two lines below the text, with the first step: send to those who agreed. (WhatsApp help pages, 25 December 2026)
- **An offer without its edges.** What the discount applies to, for how long and until which day. What the request leaves open is one question below the text, not a guess in it.
- **SMS: one curly quote, emoji or long dash makes the whole message use another alphabet.** The limit falls from 160 to 70 characters, and you pay for more parts.

## Defaults
| Part of a WhatsApp template | Limit |
|---|---|
| Header | 60 characters, 1 variable |
| Body | 1,024 |
| Footer | 60, no variable |
| Button label | 40 since 2026, older guides say 25. Aim for 25, small phones cut it |
| Link buttons, phone buttons | 2 and 1 |
| Reply button outside templates | 20, up to 3 |
| List row | title 24, description 72, up to 10 rows |

- Body 30 to 60 words. One action. `*Bold*` only for labels and the word that matters.
- Emoji as a sign at a line start, 0 to 3. None for bad news or a senior person.
- SMS: the sender's name first, one short link, 160 plain characters. Longer ones are cut into parts of 153, or 67 with special letters.
- Say how to reach a person, and for marketing how to stop.
- Limits in the table checked on 24 December 2026.

## Prove
- Script, for a template or an SMS only: `--channel whatsapp-template` checks lengths and the rules for variables. `--channel sms` shows the alphabet, the parts and the letter that costs you.
- Fill in the longest real name and product. Read it on a phone screen: the action is visible without "Read more".
- Show only the first line to somebody who forgot you. They know who writes and why.

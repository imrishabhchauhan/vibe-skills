---
name: flows
owns: [sign-up, log-in, codes and email links, password reset, invites, onboarding, first run, setup checklist, permission prompts, announcements, trial and upgrade screens, cancel and delete account, rewards and streaks]
open_when: "someone joins, logs in, is invited, sets up, pays, leaves or earns rewards"
not_here: {field rules and steps: forms, assistant in the product: ai-chat, empty states: states, pricing blocks on marketing pages: landing, wording: words, dialogs: overlays}
---
# Flows
## Decide
1. Name the first moment of real value ("first invoice sent"). Every screen, field and question before it must be needed for it. The rest waits.
2. Ask for an account only when something must be saved, shared or paid for.
3. Pick one first run:

| Product | Start with |
| --- | --- |
| Value shows on example content | Templates by use case, most used first, one click to start |
| Needs the person's own data | A 3 to 5 step wizard that makes the first real object |
| Value needs a team | One person succeeds alone, then invites |
| Trained or returning people | The product, with a checklist to the side |

A multi-step tooltip tour is the last choice: people close it. Teach a feature when it is first needed.
4. Ask a personal question only if its answer changes the next screen. At most 3, each with Skip.
5. Rewards fit learning, health and habit products. Leave them out of staff tools.

## Traps
### Getting in
- Mail scanners open links before the person does, which spends a one-time link. Opening the link must only show a page; the button on it uses the token. Offer a code as well.
- With the PKCE flow, a link opened in another browser or device fails, because the secret is in the first one. Explain that on the error page and offer the code.
- A link has more ends than success: expired (say how long it lasts, send a new one), already used, withdrawn, already a member (open the workspace), logged in as someone else (switch account). Design each.
- An invite shows who invited, to which workspace and with which role before Accept, and survives sign-up in between.
- Email field: `type="email"` with `autocomplete="username"`. Passwords: `current-password` or `new-password`. Allow paste and password managers (WCAG 3.3.8), offer Show, and do not ask for the password twice.
- Password rules (NIST 800-63B-4): 15 characters if it is the only factor, 8 with a second; no forced symbols, no regular change; refuse known leaked ones. Show the rules before typing.
- One-time code: a single field, `type="text" inputmode="numeric" autocomplete="one-time-code"`, spaces accepted. Six separate boxes break paste and autofill unless one real input sits behind them. End the SMS with `@example.com #123456`.
- Log-in and reset give the same answer, in the same time, whether or not the account exists. "No account with this email" tells a stranger who has one.
- After log-in, return to the page the person wanted. Accept only paths on your own site, or it becomes an open redirect.
- Someone who refused a browser permission cannot be asked again by the page. Explain it in your own screen first, ask on a tap at the moment of need, and show the settings route after a refusal.

### Setting up
- Take the time zone from the browser (`Intl.DateTimeFormat().resolvedOptions().timeZone`). Ask for the country, then fill in currency and formats, all editable.
- A checklist item ticks when the real event happens, wherever it was done, not when its link is clicked. Leave out items this role cannot do. Do not start the bar with progress nobody made.
- Example data is labeled, goes away in one action, and stays out of reports, billing and messages to real people.
- Dismissed means dismissed on every device, so store it on the server.
- The last owner cannot leave or be removed. Say so before the attempt and offer a transfer.

### Paying and leaving
- Show the amount due today, then the next charge with its date, tax and currency. Every number changes with the period switch. "Per month" on a yearly plan also shows the yearly total.
- At a limit, let the current work finish. Name the limit, what still works and what the upgrade changes.
- Before a downgrade or trial end, say what is deleted, locked or kept, and when.
- Canceling takes no more effort than subscribing. Deleting an account names what goes, when it is final, what happens to shared work, and offers an export first.

### Rewards
- Match the streak to the real rhythm (weekly work, weekly streak). Count days in the person's time zone, allow for travel and your own outages, and give grace.
- Rank effort, near peers, by choice. Do not show children ranked by ability. Mistakes never lock learning.
- Each badge says how it was earned; a locked one says what is needed. Celebrate milestones, not taps. No guilt messages, false timers or paid chance.

## Defaults
- **Entry screens:** one column up to about 440 px, one kind of question per screen, one main action, no site navigation, a real help contact. Provider buttons first if most people use them.
- **Wizard:** the product stays visible behind it. Save every step; closing leaves a way to resume. The end shows the object that was made.
- **Checklist:** 3 to 6 items, the next one open, done ones folded. Gone when complete.
- **Announcement:** one at a time, once per person, never during a task, payment or log-in.

## Prove
- New account on a phone: count fields and screens before the first value. Name the reason for each.
- Request an email link twice (GET), then use it. Fail: it is spent.
- Open links that are expired, used, for another account, and on another device. Fail: a dead end.
- Log in with a password manager, and paste a code with a space.
- Refuse each permission. Fail: a button that does nothing.
- Start a checklist task by another route. Fail: it does not tick.
- Switch the billing period. Fail: any number stays.

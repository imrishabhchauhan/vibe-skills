---
name: words
owns: [labels, button text, action vocabulary, error text, empty text, confirmation text, status text, plurals, dates and numbers in the reader's locale, capitalization, leaked internal text]
open_when: "you write or change any text a person reads in the interface"
not_here: {marketing copy and headlines: landing, hints and placeholders and validation timing: forms, which state to show: states, truncation and wrapping: type, accessible name mechanics: accessibility}
---
# Words
## Decide
1. Find the text that exists. Search the locale files, `t(` calls, constants, CMS and API messages first. Reuse a string when the meaning is the same; do not add a second wording.
2. What is this thing called here? List the product's own nouns and verbs from its navigation, headings and docs. One thing, one noun; one action, one verb, in the menu, button, dialog title, toast and log. Usual drift: member, user and seat; sign in and log in. Remove (take out of this list) and delete (destroy) are two actions; do not swap them.
3. Does the person need the sentence? Keep it if it changes what they do or understand. If a control needs a paragraph, fix the control.
4. Is the voice given? Follow the project's file, also `.vibe-copywriting/VOICE.md` there or in the home folder: its names for things, spelling and forbidden words count on screens too, its advice on selling does not. If there is none, take the voice from the best existing screen and do not invent a personality. Errors, money and deletion are always plain.

## Traps
### Text that leaks
- Generated screens often print the work instead of the product: "Redesigned dashboard", "Clean overview of your data", "Mock data", "Based on your requirements", the name of a variant, words from the brief. Test each line: does the person use it to act or decide?
- Server and code words leak too: `PENDING_REVIEW`, "null", "Invalid payload", "record", "entity", "sync", a raw ID as the title. Map every enum to a label in one place, with a fallback for unknown values.
- Never print a raw exception. Show the cause in the person's terms and keep the code as a small copyable reference.

### Sentences built in code
- `n + " item" + (n === 1 ? "" : "s")` cannot be translated: Polish needs three forms for whole numbers, Arabic six. Use one message with plural rules (`Intl.PluralRules` or the project's ICU messages).
- Do not glue fragments around a value or a link. Use one string with placeholders, so word order can change.
- Join lists with `Intl.ListFormat`. Do not change case in code; "İ" and "ß" break.
- Use the reader's locale and time zone for dates: `03/04/2026` is two different days. Name the month, and show the zone when people in other zones share it.
- "5 minutes ago" turns into a date after about a week, and starts with "Just now", never "0 minutes ago". The exact time stays reachable: `<time datetime>` with a title, or a tap.
- Server and browser format in different zones. The text changes after load, or the day is wrong near midnight. Format in one known zone, or only in the browser with its space kept.

### Wording that misleads
- A confirmation with "Yes / No" or "OK / Cancel" makes the person reread the question. Repeat the verb and object: "Delete project". Beware "Cancel" in a dialog that cancels something: use "Keep subscription".
- A toggle's label names what is true when it is on: "Email me about replies". No "Disable…" or "Do not…" labels, and no label that flips with the state.
- "Invalid", "Something went wrong" and "Oops" give no next step. Say what failed, then what to do, with the real limit: "File is 14 MB. The limit is 10 MB."
- Do not blame the person or guess the cause. "Card declined" is a fact; "You entered a wrong card" is a guess.
- "Successfully" adds nothing. "Changes saved" is enough.
- A range label must match the data: "Last 30 days" is not "This month". A comparison names its period: "12% more than June 1 to 14".
- Currency comes from the data, its format from the locale. Do not convert or swap a symbol to match the locale.
- "Click here", "Learn more" and "View" repeated down a page are one indistinct list to a screen reader. Name the target: "View invoice 1042", at least in the accessible name.
- An icon button's name is the action, not the picture: "Delete", not "Trash".

## Defaults
| Place | Pattern | Example |
| --- | --- | --- |
| Button | Verb + object; one word when the object is obvious | "Send invoice" |
| Menu item | Same verb as the dialog; "…" only if more input follows | "Rename…" |
| Dialog title | The action and the real name | "Delete “Q3 report”?" |
| Dialog body | What is lost, how much, and if it can be undone | "12 files and their comments are deleted. You cannot undo this." |
| Progress to done | Same verb, two tenses | "Saving…" to "Saved" |
| Partial result | Done of total, then the fix | "9 of 12 files uploaded. Retry 3" |
| Empty, first use | What will be here, and one action | "Invoices you send appear here." + "New invoice" |
| Empty, filtered | Name the query, offer the way out | "No results for “aple”." + "Clear search" |
| No access | Who can change it | "Only admins can edit billing. Ask an admin." |
| Setting | Outcome in the label, unit beside the input | "Sign out after [30] minutes" |

- Sentence case for all interface text unless the product already uses title case. One rule per element type, never mixed.
- Numerals for counts, a period only on full sentences, "you" for the person, no exclamation marks.
- Order: result first, then detail. "Payment failed. Your card has expired."
- Leave room for translation: short labels can double or triple in length, long text grows about 30%.

## Prove
- List every visible string on the changed screens in one column. Fail: two verbs for one action, a line nobody acts on, or a leaked code word.
- Search the code:
  - `=== 1 ?`, `+ "s"`, `(s)` for hand-made plurals
  - `error.message`, `String(err)`, `.toString()` inside rendered text
  - `toLocaleString()` and `toLocaleDateString()` with no locale or zone, in code that also runs on the server
  - "successfully", "Oops", "Something went wrong", "Invalid", "Click here", "Lorem", "TODO", "mock"
- Render counts 0, 1, 2 and 1,000. Fail: "1 items", or "0 items" where an empty state belongs.
- Read each dialog's buttons without its body. Fail: you cannot tell what each one does.
- Switch to a long-word locale such as German, or a pseudo-locale that adds 40%. Fail: clipped or overlapping labels, or English left behind.

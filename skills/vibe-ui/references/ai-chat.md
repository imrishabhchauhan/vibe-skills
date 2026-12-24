---
name: ai-chat
owns: [chat and assistant screens, scroll position in a conversation, streaming output, message box, stop and retry, what an assistant may do by itself, steps and sources]
open_when: "a person writes with an assistant or with other people: chat, message box, streamed answer, a suggestion made by a model"
not_here: {empty and failed screens in general: states, safe area and keyboard units: mobile, words of a refusal or error: words, a chat in a phone app: stack-native}
---
# Chat and assistant
## Decide
1. Side panel when the assistant needs the page beside it, full page when the conversation is the work.
2. Where the view stands is the main design question. Follow this table and nothing else moves the page.

| Moment | The view |
| --- | --- |
| A saved chat opens | The start of the last turn is at the top: the question and the first lines of its answer. Not the end of a long answer |
| The person sends | The new question goes near the top and the answer grows below it into empty space |
| Text streams in, reader at the live end | Follows |
| Reader scrolls up, selects text, opens a link by keyboard | Stops following at once. A "Jump to latest" button appears and starts it again |
| Older messages load above | What the reader looks at stays where it is |

3. It may read on its own. An exact order for one change that can be undone: do it, show the result with Undo. Before it sends or deletes, or changes what the user did not name, show the exact change and ask, one at a time.

## Traps
### Scroll
- `el.scrollTop = el.scrollHeight` on every new piece of text pulls the reader down in the middle of a sentence. Set it only while the distance to the end was under about 40 px **before** the new text was drawn.
- Your own scroll also fires `scroll`. Decide "the reader left" from `wheel`, `touchmove`, keys and a position that went up, not from each scroll event.
- Loading older messages: Chromium and Firefox hold the position by themselves (`overflow-anchor`), Safari only from version 27. For older iPhones read `scrollHeight` before the insert and add the difference to `scrollTop` after it, before paint. In browsers with anchoring switch it off for that box, or the two add up.
- Smooth scrolling during a stream never arrives. Jump.
- Give the last turn a minimum height of the visible area, so that the question can stand at the top while the answer is still short. Keep it after the end, or the page jumps.

### Streaming
- Half a link, table or code fence renders as broken markup. Hold a block back until it closes. Split the answer into blocks and draw finished ones once; only the last block is parsed again.
- Each way to end needs its own look: finished, stopped (keeps the partial text), and failed or dropped (keeps it too, says so, and has Retry). Retry must not send the question twice.
- Three signs for one wait (dots, a spinner and a blinking cursor) are two too many. Before the first word: one quiet line that names the step ("Searching orders"). After it, the text itself is the sign.
- Buttons under an answer (copy, retry) appear when it is finished, in space that was already kept.
- Answers hold text of others. No raw HTML, and pictures only from your own addresses.

### Message box
- Enter that ends a word in Japanese, Chinese or Korean is not "send": check `event.isComposing` or `keyCode === 229`.
- On a touch keyboard Enter makes a new line; the button sends.
- The box grows with the text to about 40% of the screen, then scrolls. `field-sizing: content` does it without script (Chrome 123, Safari 26.2, Firefox 152); keep a fallback.
- Send does not lose the text: put it back when sending fails. A closed panel or a changed chat keeps the draft.
- Do not disable the box while an answer runs. People write the next question. Only sending waits, and Stop takes the place of Send.

### Screen readers
- A log that is live as a whole reads every piece of text, or the same line again and again. Keep one empty `role="status"` line in the page: "Answering", then "Answer ready". The answer itself is normal text with a heading or label per turn, so people can jump between turns.
- After sending, the focus stays in the box.

## Defaults
- **Panel** 360 to 480 px, full screen on a phone. The launcher covers no button or last row. App height `100dvh`, box above the safe area.
- **Line length** 60 to 75 characters for answers. The person's own message is a small bubble, the answer is plain text on the page: long text in a bubble is hard to read.
- **What it can read** stands next to the box (this page, this record, everything).
- **Figures** link to their records and dates. If it cannot answer, it says so and names what it can do.
- **Steps** fold into one line when done. A suggestion in the page is marked "Suggested", with Accept and Dismiss, and counts as unsaved until accepted.
- **Follow-up chips:** none. Show one only when it is a real next action for this answer.

## Prove
- Scroll up while text streams. Fail: the view moves.
- Open a chat whose last answer is four screens long. Fail: you see its end.
- Load older messages on an iPhone or in Safari. Fail: the text under your finger jumps.
- Cut the network in the middle of an answer, then Retry. Fail: the text is gone, or the question is there twice.
- Phone, keyboard open, five lines typed. Fail: the last message or the Send button is covered.
- Ask the assistant to change data, then decline. Fail: something changed.

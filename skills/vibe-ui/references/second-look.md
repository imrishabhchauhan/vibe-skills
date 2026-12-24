---
name: second-look
owns: [last pass over a draft, what to take away, titles that greet or sell, repeated status chips, rows that open something, area of a lone icon button, tools hidden behind one button, amount beside its action, dialogs opened from dialogs, colored edges, side padding of buttons]
open_when: "every screen or part you build, restyle or clean up: once, after the first draft and before you show it"
not_here: {default looks of whole pages: taste, order and grouping: layout, wording: words, method and report of an audit: review}
---
# Second look

A first draft seldom has one big fault. It has a dozen small habits. Go down this list once with the draft in front of you. Each habit has a limit: do not apply a line where its limit says no.

## Decide
**First take away.** Ask of each element: what would the person do differently without it? Nothing: it goes.

| Goes | Stays |
| --- | --- |
| A greeting, a slogan, a line that says the title again | A fact the screen does not show elsewhere |
| Tiles that count the list below them | Numbers when the numbers are the job |
| Filters over a list that fits on one screen | Search and filters when the list has pages |
| Help that repeats its label or the button | Help and warnings that prevent an error that costs something |
| The same fact twice: tile and list, dot and word, title and button | The action, the state and the name a screen reader needs |

The user asked for an introduction to each part? Use a fact from the request, the code or the data that the fields do not show: a limit, who gets it, what happens next. "Set the date and the room" above a date and a room is not that. With no such fact, leave the line out and say so. An invented rule on the screen is worse than an empty place.

**Then go through the traps**, one by one.

## Traps
- **Title.** The heading names the content or the task: "Current loans", not "Welcome back, Nora" or "Keep things moving". The same for menu entries and section titles. A public page may sell; a product may not.
- **Status on every row.** The normal state is plain text. Only the row that needs somebody gets a chip: light tint, dark text, the word itself. One chip among plain words is found at once, one among twelve chips is not. "Give each status a color" is met by a colored word or a small dot. Mark all states only where people sort their work by state: a board, a queue with mixed states.
- **A row or card with more behind it.** The whole row opens it, not a small "View" and not a button around the text. The name is a real link (`<a href>`), also when the record opens in a panel (`?order=42`), so a new tab, the keyboard, Back and copying work. In a card or list row stretch it: `.row { position: relative }`, `.name::after { content: ""; position: absolute; inset: 0 }`, other buttons `position: relative; z-index: 1`. In a table put a click on the row that follows the link, and skip it when a button was hit or text is selected. Hover tint, and a chevron at the end.
- **A lone icon button:** close a notice, remove a chip, open a menu. The drawing stays 16 to 20px, the area is at least 40 to 44px, also on a laptop. Padding with an equal negative margin keeps the bar from growing. Only a dense toolbar for the mouse goes down to 32.
- **A line of bare icons.** From about four tools on, nobody knows what they mean, and a tooltip needs a mouse. One "+" or "Tools" button opens a menu with icon and name. What people use all day stays outside. The chosen tool stands in the box as a chip with its name and a way to remove it.
- **An amount far from its button.** What a person pays or confirms stands on the line directly above the button or in it: "Pay £4". Nothing between them. A total at the top of the page is a second place, not the first.
- **A dialog that opens a dialog.** Choose and create in the field itself: the list opens under it, and "Add new" shows its two or three inputs in place and selects the result. A longer path is steps in the same dialog with Back. Closing the parent while the child is open is still a stack. One small confirmation may stand on top.
- **A label that floats.** Label, its help and its field are one block, with 4 to 8px inside. The next label starts 24 to 32px lower, also when help stands between label and field.
- **A tight button.** The sides get about twice the space of top and bottom: 10 and 20, 12 and 24, and 6 and 12 for a small button in a row. A design system may use 10 and 16; less looks squeezed.
- **A colored edge** on the left of a card, row or notice. An icon with a word, or a light tint, says the same.
- **Several waits in a row:** a spinner, then a bar, then gray rows. One gray form until the result, with its real headings in place, the same number of parts and the same height. Then no button moves when the data arrives.

## Prove
- Cover each text and each box in turn. Fail: nobody would ask for it back, and it is still there.
- Count the chips in one column. Fail: more rows with a chip than without, on a list that is not sorted by state.
- Click the empty part of a row, then open the name in a new tab, then press the second button in the row. Fail: one of the three does nothing or does two things.
- Measure each button that has only an icon. Fail: under 40px outside a dense toolbar.
- Measure the height of the loading form and of the result. Fail: more than 8px apart, or a button below them moves.
- Compare the gap above each label with the gap below it. Fail: less than three times.

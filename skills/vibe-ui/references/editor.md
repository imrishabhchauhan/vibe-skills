---
name: editor
owns: [rich text editor, toolbar and selection, paste, placeholder in an editor, saving while typing, photo and file grids, range and box selection, keyboard shortcuts on letter keys, resizable panels]
open_when: "a person writes formatted text, selects many photos, files or cards, uses a canvas or board, or resizes panels"
not_here: {single fields: forms, rows in a table: data, drag to reorder and touch drags: gestures, dialogs: overlays, save and conflict messages: states}
---
# Editors and galleries
## Decide
1. Never build a text editor on bare `contenteditable`. Use the one in the project, or a library with its own document model (ProseMirror, TipTap, Lexical, Slate). Pick the smallest set of formats that the job needs.
2. A grid of pictures opens **or** selects on click, not both by surprise. Default: click opens, a check mark selects, and once one is selected each click selects.
3. Selection is a set of IDs plus one anchor ID, never positions. Then sorting, loading more and deleting do not move it to other items.

## Traps
### Text editor
- A click on Bold takes the focus, and the selection is gone. Call `preventDefault()` on `mousedown` of the button, or `editor.chain().focus()` in TipTap.
- Each toolbar button has `aria-pressed` from the state at the cursor, and the bar is one Tab stop with arrow keys inside (`role="toolbar"`).
- `:empty::before` for the placeholder fails after the first edit, because the browser leaves a `<br>` or an empty paragraph. Take "empty" from the document, not from CSS.
- Paste from Word or a web page brings fonts and colors. Keep headings, lists, links, bold and italic through an allow list and drop all else. Ctrl or Cmd + Shift + V pastes plain text.
- Links accept `https:`, `http:`, `mailto:` and `tel:` only. `javascript:` in a saved link runs for the next reader. The server cleans again.
- Setting the content again from saved data moves the cursor to the end and empties the undo list. Load once, then only send.
- **Saving by itself:** 0.8 to 1.5 s after the last key, at the latest every 10 s, and when the tab is hidden (`visibilitychange`, not `unload`). One request at a time, the newest text last. Show "Saving", "Saved", and "Not saved" with Retry. "Not saved" also blocks leaving.
- Undo is one step per word or action, not per letter, and covers format changes.

### Selecting many
- Click sets the anchor, Shift + click selects from the anchor to here, Ctrl or Cmd + click changes one. Shift + click also selects page text: `user-select: none` on the grid.
- The check mark cannot live on hover alone: touch has none. Show it on focus and always under `(hover: none)`.
- Each item is a real checkbox or a button with `aria-pressed`, with the name of the picture. A `div` with a click handler leaves out the keyboard.
- **Box selection:** store the start in content coordinates (pointer plus scroll), or the box runs away when the grid scrolls. Keep the selection from before the drag and work out the result from it on each move, so that items that leave the box are free again. Escape puts the old selection back. Start only on empty space and after 4 px.
- Scrolling at the edge during a drag runs in its own `requestAnimationFrame` loop. Tied to `pointermove` it stops when the hand is still.
- The bar with the count takes the place of the toolbar, says "12 selected", has Clear, and answers to Escape. After a delete the focus goes to the next item, and Undo is there for at least 10 s.
- Pictures get their space from `aspect-ratio` or width and height before they load.

### Keys and panels
- Letter shortcuts compare `event.key` in lower case. `event.code` is the place on the keyboard: "KeyZ" is W on a French one.
- No single-letter shortcut while the focus is in a field or an editor. Ctrl on Windows, Cmd on Mac: test `metaKey` or `ctrlKey` by platform, not both.
- While a panel is dragged, the page selects text and an `iframe` swallows the pointer. Capture the pointer and set `user-select: none` on `body` until it ends.
- A resize handle is a `role="separator"` with `tabindex="0"`, `aria-valuenow`, arrow keys, and a double click for the normal size. Drawn 1 px, grabbed at 8 px or more. Remember the size per person.

## Defaults
- Editor text 16 px or more, line length 60 to 75 characters, the toolbar stays in view while the text scrolls.
- Grid: gaps 4 to 8 px for photos, 12 to 16 px for files with names. The selected item keeps its picture visible: a ring and a filled mark, not a dark cover.
- Drop zone for files is the whole grid, and a normal "Upload" button does the same.

## Prove
- Select a word, press Bold with the mouse, type on. Fail: the selection or the cursor is lost.
- Type, delete everything. Fail: no placeholder.
- Type and close the tab within a second, open again. Fail: the last words are gone without a warning.
- Do the whole job with the keyboard: select three pictures, clear one, delete, undo.
- Drag a box while the grid scrolls, make it smaller, press Escape. Fail: wrong items stay selected.
- Phone: select two pictures without hover. Fail: you cannot.

---
name: overlays
owns: [popover or dialog or side panel or page, menus, popovers, tooltips, dialogs, confirmation or undo, backdrops, side panels, toasts, command palette, closing rules, focus return, nesting]
open_when: "something opens on top of the page (menu, tooltip, dialog, sheet, toast, command palette), or an action deletes, sends or cannot be undone"
not_here: {open and close motion: motion, drag to close: gestures, z-index and scrollbar gap: layout, button text: words, fields: forms, roles and keys: accessibility, saved or failed: states}
---
# Overlays
## Decide

| Need | Use |
| --- | --- |
| Name of an icon button, a rare detail | Tooltip: text only, nothing a person needs to finish the task |
| Pick one action or value, one small reversible edit | Menu or popover |
| One bounded decision or a short form; the page must wait | Dialog |
| Read or edit an item while using the list behind it | Side panel that leaves the page usable |
| Needs its own link, tabs, or more than about a screen of scrolling | Page |
| Remove or change something that can come back | Do it, then offer Undo |
| No way back, costs money, or reaches many people | Confirmation dialog |
| Error that needs an action | Inline or in the open dialog, never only a toast |

- Ask for a typed name only for wide, permanent loss. Asked every day, people type it without reading.
- A dialog may open one small confirmation. A third level means the task is a page or steps in one dialog.

## Traps
### Native dialog and popover
- `showModal()` makes everything outside the dialog inert, even an element shown later in the top layer. A toast with Undo, a chat widget, or a date picker attached to `body` cannot be clicked. Put them inside the dialog, or show the message in it.
- `showModal()` does not stop the page behind from scrolling. Lock it yourself.
- Closing returns focus to whatever had it on open. If that is gone (the menu item that opened the dialog, a deleted row), focus drops to `body`. Send it to the menu's trigger; after a delete, to the same control in the next row, else the previous row, else the list heading.
- Closing on `event.target === dialog` also fires when a text selection starts in a field and ends on the backdrop, so the typed text is lost. Use `closedby="any"` where supported, or require the pointer to go down and up on the backdrop.
- With unsaved input, handle the dialog's `cancel` event and ask first. Do not reach for `closedby="none"`: Esc then does nothing, and Android Back leaves the page.
- `dialog { display: flex }` shows closed dialogs. Style `dialog[open]` and `[popover]:popover-open`.
- Native modal dialogs and auto popovers close on Android Back. An overlay made from a `div` does not, so Back leaves the page. Add a close watcher or a history entry, above all for full-screen sheets.
- A popover is not modal and is not positioned next to its trigger. Use anchor positioning if your browsers have it, or a positioning library.
- `popover="auto"` closes other auto popovers that are not its parent, so a tooltip built this way closes the open menu. Use `hint` where supported, else `manual`.
- A menu outside the top layer is clipped by any ancestor with `overflow`, so it breaks first in the last table row.

### Menus and tooltips
- Hover text must stay while the pointer moves onto it, close with Esc without moving the pointer, and not time out (WCAG 1.4.13). `title` does none of this for keyboard or touch.
- A tooltip on a disabled button never reaches keyboard or touch, and `pointer-events: none` in many button styles stops the mouse too. Put the reason in text beside it.
- A menu that opens on hover closes while the pointer crosses the gap to it. Open it on click, or cover the gap with a pseudo-element and wait about 200 ms before closing. A submenu needs a safe path too: moving diagonally to it must not close the parent.

### Toasts
- Assume it will be missed. The row, the field or a history entry must show the same fact.
- Undo must survive a closed tab: mark the item deleted on the server at once and let Undo restore it. A delete held in a browser timer may never run.
- Reuse one id for loading, then success or failure. A promise that never settles leaves a loading toast forever, so give it a time limit.
- Two toast containers (layout and page) show every message twice.

### Command palette
- Results that arrive late must not move the highlight a person is about to confirm with Enter.
- Its shortcut must not take a key the browser, an editor or a text field already uses.

## Defaults
- **Dialog size:** 400 to 480 px for a confirmation, 480 to 640 for a short form, up to 960 for two panels. Header and actions stay put; only the body scrolls. Keep the height steady between steps.
- **First focus:** first field in a form; the safe button when the action destroys something; the title (`tabindex="-1"`) when there is text to read first.
- **Closing:** a close button and Esc always. Backdrop click only when nothing can be lost.
- **Actions:** one main button with Cancel beside it, in the same order across the product. While the request runs the dialog stays open, the button is busy and a second press does nothing. A failure shows in the dialog.
- **Backdrop:** 30 to 50% dim; blur none, or 4 px at most. A second dialog dims the first and does not blur it.
- **Menu:** beside the trigger, never over it, 4 to 8 px gap, flips near an edge. Width 200 to 280 px. Group by job, destructive last. A check marks the current value. Search from about 10 items.
- **Toast:** one place, at most 3. Plain message 5 seconds or more; with an action 10 or more, or until closed. Pause on hover, focus and a hidden tab. Keep it off the main action and the message box on a phone.
- **Command palette:** recent items before typing, first result selected, shortcuts shown beside commands.
- **Phone:** a short task becomes a bottom sheet and a form a full-screen sheet, with title and actions fixed. A submenu becomes a second page with Back.

## Prove
- Open each overlay with the keyboard and close it in every way it allows. Read `document.activeElement` each time. Fail: `BODY`, or a backdrop click that throws typed text away.
- Repeat after deleting the row that opened it, and after opening from a menu item.
- Select text in a dialog field and release outside. Fail: it closes.
- Fire a toast while a dialog is open and click its button. Fail: nothing happens.
- Scroll the wheel over the backdrop. Fail: the page moves.
- Open menus at all four corners and inside a scrolling table. Fail: cut off, or the trigger is covered.
- On a phone or emulator press Back with a sheet open. Fail: the page changes.

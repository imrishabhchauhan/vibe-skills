---
name: accessibility
owns: [accessible names, roles, focus order and visibility, focus on route change and delete, live regions, keyboard patterns, target size, drag alternatives, zoom and reflow, time limits]
open_when: "custom controls, icon buttons, status messages, shortcuts, drag, or any claim that a screen is accessible"
not_here: {contrast numbers and forced colors: color, dialog focus return: overlays, tooltips and hover content: overlays, log-in rules: flows, field errors and first invalid field: forms, reduced motion: motion, wording of names: words}
---
# Accessibility
## Decide
1. Is it a failure? Cite a WCAG 2.2 A or AA criterion, or name the task a person cannot finish. Everything else is advice; label it so. 44px targets are advice, 24px is the rule.
2. How will a change be announced? Take the first that fits:
   - The person must act on it now: move focus there.
   - It belongs to one field or control: `aria-describedby`.
   - Result of their action, nothing to do: `role="status"`.
   - Urgent and time-limited: `role="alert"`.

   One change, one route. A focus move plus a live region is read twice.
3. Where does focus go when its element disappears? Decide before you code the delete, collapse or step change.

| Event | Focus goes to |
| --- | --- |
| Row deleted | Next row's same control, else previous, else the list heading |
| In-page step or client-side route | New `h1` with `tabindex="-1"`; update `document.title` too |
| Content loads or a toast appears | Stays where it is |

4. One tab stop or many? Tabs, toolbars, menus, listboxes and grids are one stop with arrow keys inside. Roving `tabindex` when items take real focus; `aria-activedescendant` when typing must stay in a text field.

## Traps
### Focus
- Setting `disabled` on the focused button drops focus to `body`. During a save use `aria-disabled="true"` and ignore the click in the handler. `aria-disabled` alone blocks nothing, Enter in the form included.
- Tab does not scroll to an element that is inside the viewport but under a fixed bar, so focus is hidden (2.4.11: fully hidden fails; partly hidden is a smaller fault). Fix it with scroll padding (see layout).
- While a `showModal()` dialog is open, live regions outside it leave the accessibility tree, so "Saved" is silent. Put a status region inside the dialog.
- An `inert` ancestor also blocks a popover inside it. A `<dialog>` opened with `showModal()` escapes; a custom one does not.
- With a long navigation before the content, the first Tab stop is a link "Skip to content" to `<main id="content" tabindex="-1">`, hidden until it has focus.
- `order` and `row-reverse` move the picture only. Tab and screen readers follow the HTML: write it in reading order.
- `display: contents` on a button makes it unfocusable in Chromium.
- `aria-hidden="true"` around something focusable leaves a silent tab stop. Use `inert` for off-screen slides and closed drawers.
- Not every browser makes a scroll area without focusable children reachable by keyboard. Add `tabindex="0"`, `role="region"` and a name.

### Names and roles
- `aria-label` on a plain `div`, `span` or `p` is not allowed and may be ignored. Give it a fitting role (`img`, `group`) or use visually hidden text. A star rating is `role="img"` with "4 of 5 stars".
- An `aria-label` replaces the visible text. If it does not contain that text, voice control cannot find the button (2.5.3). Append, do not rewrite: visible "Edit", name "Edit billing address".
- `list-style: none` removes list semantics in Safari unless the list is inside `nav`. Add `role="list"` when the count matters.
- `role="menu"` is for application commands and requires arrow keys. Site navigation is `nav` with links; an expandable group is a button with `aria-expanded`.
- Toggle: change the name or the state, never both. "Mute, pressed" works; "Unmute, pressed" contradicts itself.
- A card that is one big link reads all its text as the name. Link the title, stretch it with `::after`, keep other buttons above it.

### Live regions
- The region must be in the page before its text changes; start it empty. Mounting it together with the text is often silent.
- The same text twice is not a change, so the second "Copied" is silent. Clear it first.
- Do not make a chat log, timer or table live as a whole. Announce a summary: "24 results", "Reply finished".
- Some screen readers do not announce a changed label on the focused button. Send "Saving" and "Saved" through a status region.

### Input
- 2.5.8: a target under 24 by 24 CSS px passes if a 24px circle centered on it touches no other target or such circle. 20px icons in a row need a 4px gap. Links in a sentence are exempt.
- Enlarge a hit area with a pseudo-element on the button. An `overflow: hidden` parent clips it, and two enlarged areas must not overlap. Decorative layers on top need `pointer-events: none`.
- Every drag needs a single-pointer path without dragging, unless dragging is the point, as in drawing (2.5.7). A keyboard path does not satisfy it: add "Move up", "Move to…", or click to place.
- Single-letter shortcuts need an off switch, a remap, or to work only while that component has focus (2.1.4). Otherwise speech input fires them.
- Act on click, not on pointer down (2.5.2), so people can slide off to cancel.
- A time limit can be switched off or made ten times longer beforehand, or it warns and gives at least 20 seconds to extend with a simple action, at least ten times (2.2.1).

### Zoom and motion
- Reflow is tested at 320 CSS px wide, the same as 1280 at 400% (1.4.10). Data tables, maps and diagrams may scroll in their own box; the page may not.
- At 400% zoom a sticky header plus footer can cover the screen. Unstick them when the viewport is short: `@media (max-height: 400px)`.
- Text must survive 200% size (1.4.4) and, as its own test, the user's spacing: line height 1.5, paragraphs 2em, letters 0.12em, words 0.16em (1.4.12). Text boxes with a fixed height cut it off.
- Anything that starts by itself beside other content and moves for over 5 seconds needs a visible way to pause, stop or hide it (2.2.2). So does a feed or number that updates by itself. A reduced-motion rule does not replace it.

## Defaults
- Target 44 by 44 on touch, 32 or more for dense pointer tools, never under the 24px rule.
- Focus ring: 2px solid, 2px offset, on `:focus-visible`.

## Prove
- Keyboard walk: complete the main task with Tab, Shift+Tab, arrows, Enter, Space, Escape. Log `document.activeElement` at each stop. Fail: `body` after an action, a stop you cannot see, or a trap.
- After each Tab, compare `document.elementFromPoint` at the element's center with the element and what is inside it. No match: look at the picture. Fail: a bar covers it.
- Read the browser's accessibility tree for the changed part. Fail: a control with no name, a name equal to an icon file, `generic` where you expect a control.
- Save, delete and submit with the keyboard, then check focus and the status region's text.
- At 320px wide: `document.documentElement.scrollWidth > innerWidth` is a failure. Repeat at 200% text size.
- Search the code: `outline: none` or `outline-none` without a replacement, `onClick` on `div` or `span`, `tabindex` above 0, `aria-label` on `div` or `span`, `role="menu"` in navigation, `aria-hidden` near buttons.
- An automated scan with no findings proves only its own rules. Say which screen reader you used, or report "not tested with a screen reader".

---
name: layout
owns: [hierarchy, grouping, spacing scale and density, shrink and overflow rules, breakpoints, container queries, sticky and scroll containers, layout shift, z-index]
open_when: "a screen is built or rearranged, or something overflows, gets clipped, jumps while loading, or breaks between two widths"
not_here: {viewport height units and safe areas: mobile, app shell: app-screens, truncation and line length: type, skeletons: states, overlay choice and focus: overlays, zoom and reflow rules: accessibility}
---
# Layout

## Decide
1. Name the one fact and the one action a person came for. They lead by position and size. If the arrangement needs helper text to explain it, change the arrangement.
2. Group with space first, a tint second, a line last. The gap between groups is at least twice the gap inside one. A box must mean ownership, selection or elevation.
3. A component used at several widths gets a container query. The page shell gets a media query.
4. Put a breakpoint where the content stops fitting. Cramped just above it: move it up. Sparse just below it: move it down.
5. Something overflows: let it wrap, then let its track shrink, then use fewer columns, then give the wide thing its own scroller with a visible cue. `overflow-x: hidden` on the page, `display: none` and `scale()` lose content.

## Traps
**Shrinking**
- A flex or grid item does not go below its min-content width. Every such item between the sized ancestor and the truncated text needs `min-width: 0`; one missed level breaks it. `overflow: hidden` on the item itself also removes the floor, so an ellipsis set directly on the item already works.
- The fixed neighbor gets squeezed instead: beside long text a 32px `div` avatar measured 17px and a 16px inline SVG 9px. An `img` with a set width holds. Put `flex-shrink: 0` on the flex item, which is the wrapper when there is one.
- `1fr` means `minmax(auto, 1fr)`. Use `minmax(0, 1fr)` for a track that holds long text, code, a table or a scroller. A bare `display: grid` has the same floor.
- `minmax(280px, 1fr)` overflows a container under 280px. Use `minmax(min(280px, 100%), 1fr)`.
- `overflow-wrap: break-word` does not lower min-content, so a long URL still widens a flex item, a track or a table cell. `anywhere` does.
- `fieldset` has a min-content floor and `input` a built-in width. Both need `min-width: 0` in a tight row.
- Ellipsis in a `td` needs `table-layout: fixed`, or `max-width: 0` on that cell.
- A scroll pane in a column flex needs `min-height: 0` on each flex item above it, or the page grows instead.

**Scrolling and clipping**
- `overflow-x: auto` or `hidden` also turns `overflow-y` into `auto`. A sideways scroller then cuts focus rings, shadows and badges. Pad it, or use `overflow-x: clip` when nothing scrolls.
- Sticky fails under any ancestor with `overflow` hidden, auto or scroll that is not the intended scroller. `overflow-x: hidden` on both `html` and `body` kills page-level sticky; `clip` does not. A stretched flex or grid child never sticks: add `align-self: start`.
- `justify-content: center` in a scroller can make the first items unreachable. Use `safe center`.
- Sticky header: set `scroll-padding-block-start` on the scroller to its height, for anchors and keyboard focus. `scroll-margin` on the targets adds to it, so use one. A sticky footer takes `scroll-padding-block-end`.
- `100vw` includes a classic scrollbar: about 15px of sideways scroll on Windows, nothing on a default Mac. Use `width: 100%`.

**Containers and stacking**
- `position: fixed` is sized by the nearest ancestor with `transform`, `filter`, `backdrop-filter`, `perspective`, `will-change: transform`, `contain: layout` or `paint`, or `content-visibility: auto`. So a full-screen mobile menu inside a blurred sticky header becomes header-sized. Move the menu out or into the top layer.
- `z-index` only competes inside its stacking context. Everything in that list creates one; so do `opacity` below 1, sticky, fixed, `mask`, `view-transition-name` and `isolation: isolate`. Fix the context, not the number. A sticky header with no `z-index` slides under later content that is positioned or has `opacity` below 1.
- `container-type: inline-size` collapses a shrink-to-fit box to zero: a flex item with no width, an inline-block, an absolute box. A query styles descendants, never its own container.
- `rem` in a media query is the browser's initial size (16px by default) whatever `html` sets. In a container query it is the real root size.
- `max-width: 767px` with `min-width: 768px` matches neither at 767.5px, which zoom can produce. Use `(width < 768px)` and `(width >= 768px)`.

**Layout shift**: movement that the person did not cause.
- Make the final size known before the content arrives. Fading or delaying it only hides the jump. Look for the cause above or beside the element that moved.
- Changing button label: put all labels in one grid cell (`display: inline-grid`, children `grid-area: 1 / 1`) with `visibility: hidden` on the inactive ones.
- Hover, focus and selection do not change size. Keep a transparent border in every state. If weight changes, reserve the bold width: `::after { content: attr(data-text); display: block; height: 0; overflow: hidden; visibility: hidden; font-weight: 600 }`.
- `scrollbar-gutter: stable` on `html` stops the sideways jump when a page starts to scroll or a dialog locks it.
- Scroll anchoring does nothing at scroll position 0. Do not insert above the reader; offer "3 new".

## Defaults
- Spacing steps: 4, 8, 12, 16, 24, 32, 48, 64. Label to control 6 to 8, inside a group 8 to 12, between groups 16 to 24, between sections 32 to 48.
- Phone, then desktop: page gutter 16, 24 to 32; card padding 16, 20 to 24; card gap 12, 16 to 24.
- Between bordered controls 8 to 12; between the glyphs of borderless controls about 24.
- Snap carousel item: `100% + side padding - gap - peek`, with a 16 to 32px peek.
- Logical properties when a right-to-left locale is possible. `translateX` has no logical form.

## Prove
Sweep 320 to 1600 in 40px steps, plus 1920 and both sides of each breakpoint (767 and 768). This must return an empty list; otherwise it names the deepest element at fault:
```js
(() => { const w = document.documentElement.clientWidth
const clipped = e => { for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) if (getComputedStyle(p).overflowX !== 'visible') return true }
const out = [...document.body.querySelectorAll('*')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > w + 1 || r.left < -1) && !clipped(e) })
return out.filter(e => !out.some(o => o !== e && e.contains(o))) })()
```
A parked drawer shows up too. The list misses wrapped labels, a lone last card and one-word columns, so also look. Automated browsers often hide scrollbars; test once with classic ones.

Shift: install before the page loads (Chromium only), cache off, slow 4G, at 390 and 1440:
```js
new PerformanceObserver(l => l.getEntries().forEach(e => console.log(e.value, e.hadRecentInput, e.sources.map(s => [s.node, s.previousRect.y, s.currentRect.y])))).observe({ type: 'layout-shift', buffered: true })
```
Any entry that moves a control fails, whatever its score. Then submit errors, change labels and let late data arrive. The API misses transforms, text that jitters in place and anything off screen, so watch a recording.

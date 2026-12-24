---
name: motion
owns: [when to animate, when to remove motion, durations, easing, transform origin and scale, stagger, interruption, reduced motion, view transitions, motion performance]
open_when: "anything moves, should move, or feels slow or janky while moving"
not_here: {drag and swipe: gestures, springs after a throw: gestures, coded demos and Lottie: product-motion, scroll scenes: product-motion, skeleton or spinner: states, layout shift: layout}
---
# Motion
## Decide
Ask in this order.
1. Started from the keyboard or seen 100 times a day (command palette, tab content, route change in an app): no motion.
2. Signed-in work screens appear still: no entrance stagger, no count-up, no growing bars, no card lift on hover, no replay on refresh. Only a value that really changed may move. Presses, menus and dialogs follow the lines below.
3. Name the job: answer a press, show where something came from or went, bridge a jump, explain. No job, no motion. Delight is for rare moments.
4. Seen tens of times a day: color or opacity only, 150 ms or less.
5. Cheapest tool: CSS transition for anything that can reverse, `@starting-style` or keyframes for a one-off, Web Animations for run-time values, a library only for springs, layout changes and exits.

Motion feels wrong: remove, shorten, change the curve, fix the origin, make it interruptible, in that order. Motion drops frames: keep it and make it cheaper (see Dropped frames); removing it is the user's decision. Asked where to add motion: at most 5 places, and say what you rejected.

Removing motion: delete the hidden start state too, or the element stays invisible. Move focus, unmount and navigation out of `animationend` and exit callbacks. Check that it was not hiding a layout jump.

## Traps
### First paint and leftovers
- Fading the largest element in from `opacity: 0` delays LCP (308 ms became 844) or drops it from the metric. Show the hero at once, or only slide it.
- `@starting-style` also runs on the first page render, and does nothing if it comes before the rule it starts.
- Fill mode `forwards` or `both` ending on any transform, even `translateY(0)`, traps `position: fixed` children in that box and blocks `:hover` and `:active` transforms. Use `backwards`, with the hidden state only in `from`. `will-change: transform` traps them too.
- `grid-template-rows: 0fr` closes fully only if the child has `min-height: 0; overflow: hidden` and no padding or border. The native way, `interpolate-size`, is Chromium only.
- An exit that transitions `display` with `allow-discrete` closes at once in Firefox. Accept that; do not add a timer.

### Interruption
- Change state on the click, not when the animation ends. No `isAnimating`. A closing overlay gets `pointer-events: none` at once; reopening clears its old close timer.
- `@keyframes` start at their first frame: a menu closed halfway jumps to fully open. Use a transition.
- "Wait for exit, then enter" adds the exit time to every switch. Overlap them.
- A transition sent to a new target restarts from zero speed. `linear()` spring curves do too, so they are not springs.

### Reduced motion
- `animation: none` never fires `animationend`, so code waiting for it hangs. A 0.01 ms duration does fire it.
- A CSS reset does not stop Web Animations, GSAP or Motion. View transitions also ignore the setting. Guard each one.
- Motion ignores the setting by default. `reducedMotion="user"` stops `x`, `scale` and `height`, but still plays `filter`, `clipPath` and whole `transform` strings.
- Swap movement for a short fade, not for nothing. Drop delays. Keep progress signs.

### Motion library (layout and server rendering: stack-react)
- A key in `initial` that `animate` lacks never changes: `initial={{opacity:0,x:20}} animate={{x:0}}` stays invisible.
- `x`, `y` and `scale` run off the main thread from 14.2. `layout`, CSS variables and `background-color` do not.
- Before 15, an exiting child can still be focused and clicked.

### View transitions
- Clicks during one land on `html` and are lost. `:root { view-transition-name: none }` plus `::view-transition { pointer-events: none }` lets them through.
- The page freezes while the update callback waits, and Chrome aborts after 4 s. Load data first.
- Two visible elements with one name cancel it. A second one jumps to the first one's end, so do not use it for quick toggles.

### Dropped frames
| Symptom | Cause | Fix |
| --- | --- | --- |
| Smooth alone, stutters while data or a route loads | Main-thread animation | CSS or Web Animations on `transform`, `opacity` |
| Worse with more rows | Inherited variable changed on a parent: 5.8 ms a frame at 3,000 rows, 0.15 if not inherited | Set `transform` directly, or `@property` with `inherits: false` |
| Choppy shadow | `box-shadow` and `drop-shadow()` repaint | Fade a pseudo-element that holds the final shadow |
| Lag with blur | `filter: blur()` runs on the main thread | 8 px or less, small area, once |
| 1 px shift at start or end | Layer created and dropped | `will-change: transform` there only |
| Stutters while following a pointer | Framework state per frame, or size reads after writes | Write the style directly; measure once at the start |
| Faster on 120 Hz | Fixed step per frame | `x += (to - x) * (1 - Math.exp(-k * dt))` |
| Busy while nothing visible moves | Loop runs off screen | Pause it when out of view |

`clip-path`, colors and sizes also run on the main thread: fine for one small element, not for a list.

## Defaults
Project tokens win. Out: `cubic-bezier(.23,1,.32,1)`. Move: `cubic-bezier(.77,0,.175,1)`. No ease-in: it delays the first response.

| Element | Time | Curve | Starts from |
| --- | --- | --- | --- |
| Press | 100 to 160 ms | out | scale .96 to .98, one value per product |
| Hover, color | 150 | `ease` | no movement |
| Tooltip | 125 to 200, next ones instant | out | .97, trigger side |
| Menu, popover | 150 to 250; menus used all day only fade out | out | .96, trigger |
| Dialog | 200 to 300 | out | .98, center |
| Side panel | 200 to 300 | out | its edge |
| Full-width sheet | 500 | `cubic-bezier(.32,.72,0,1)` | its edge |
| Toast | 400 | `ease` | the edge it sits on |
| Icon or text swap | 150 to 300 | out | fade, blur 2 to 4 px, text moves 4 px |
| Height, reorder | 150 to 270, longer with distance | move | current place |
| Hold to confirm | 2 s fill, 200 ms release | `linear`, then out | `clip-path: inset()` |

- **Exit:** about two thirds of the entrance time, same edge, smaller change.
- **Origin:** read it from the positioning library, because a menu that flips above its trigger needs the other origin.
- **Groups:** one entrance per container; its items do not stagger. Where stagger fits, 30 to 80 ms apart, 300 ms in total, all together after item 5. Exits leave together, and siblings close the gap at once.
- **Direction:** Back slides opposite to Forward. Travel 8 to 32 px.

## Prove
- `node scripts/interrupt.mjs <url>`. By hand: Escape halfway.
- Slow it down: `document.getAnimations().forEach(a => a.playbackRate = .1)`. Script-driven values do not appear there.
- Emulate reduced motion and finish the main task. Fail: something slides, or a step never ends.
- Lighthouse "Avoid non-composited animations" names each element and reason.
- Search: `transition: all`, `transition-all`, `scale(0)`, `ease-in`, `isAnimating`, `animationend`, `forwards`, `mode="wait"`.
- CPU throttling does not slow the GPU. Check blur and large layers on a mid-range phone.

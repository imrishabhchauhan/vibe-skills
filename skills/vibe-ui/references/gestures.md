---
name: gestures
owns: [drag, swipe, draggable sheets and drawers, velocity springs, momentum and projection, snap points, rubber band, drag to reorder, haptics]
open_when: "a person drags, swipes, throws, pulls or reorders something with a finger or pointer"
not_here: {durations and curves without a gesture: motion, path without dragging and target size: accessibility, tap and hover on touch: mobile, pull to refresh: mobile, sheet or dialog: overlays}
---
# Gestures
## Decide
1. Does the UI library have the drawer, sheet, slider or sortable list? Use it. Build by hand only what none covers. For a plain carousel, CSS scroll snap comes first.
2. Build the path without dragging first (see accessibility). The gesture is a shortcut.
3. Finger down: the element follows 1:1 from the point it was grabbed. No transition, no spring, no easing.
4. Finger up: choose the target from position and speed, then spring there from the position on screen, starting at the finger's speed.
5. Everything stays catchable, even a sheet that is closing. So no keyframes and no fixed-time curve on a draggable element.
6. Bounce only after a throw. The same sheet closed by a button or Escape does not bounce.

## Traps
### Pointer events
- `touch-action` names what the browser keeps. Sideways swipe: `pan-y pinch-zoom`. Vertical drag: `pan-x pinch-zoom`. Free drag: `none`, only on a small handle, because the page cannot scroll or zoom from there. Without it the browser takes a touch drag for scrolling and sends `pointercancel` after about two moves.
- It must be in CSS before the touch. Setting it in `pointerdown` is too late for that gesture.
- Treat `pointercancel` as "go back to the nearest rest point", never as a dismiss.
- Call `setPointerCapture` only after the drag threshold. On `pointerdown` it sends the click to the capturing parent, and buttons inside stop working.
- `click` still fires after a drag that ends on the same element. Once the threshold was passed, swallow that click, and clear the flag on the next `pointerdown`.
- A drag that starts on an image or link starts the browser's own drag and cancels yours. Set `draggable="false"` on them.
- Follow the first pointer only. A second finger makes the element jump.
- A mouse never triggers the browser's scroll takeover, so a desktop test proves nothing about `touch-action`.

### Catching and throwing
- To catch a moving element: read the computed transform, stop the animation, write that value inline, then take the grab offset from it. Starting from the target value makes it jump.
- Take speed from about the last 100 ms. An average over the whole drag turns "drag fast, stop, let go" into a throw.
- Distance alone feels stuck, because a quick flick covers little of it. Test speed as well, and only in the closing direction.
- In the Motion library a spring with `duration` ignores release speed and starts from rest. Use `visualDuration` or `stiffness` and `damping`. Speeds are px per second.
- Motion's `dragMomentum` is on and `dragElastic` is 0.5 by default. For a row that snaps open, turn momentum off and use about 0.05.
- Some spring APIs take relative speed: divide px per second by the distance left (`target - current`).
- X and Y need their own springs, each with its own release speed.

### Sheets and rows
- A sheet with a scrolling list: a downward drag moves the sheet only if the list was at its top when the finger went down. Otherwise it scrolls the list until the finger lifts.
- Backdrop dim, page scale and handle state are computed from drag progress. A second animation beside it drifts apart.
- Leave by the edge it came from.
- Actions hidden behind a row are `inert` until the row is open. One row open at a time.

## Defaults
- **Threshold:** 10 px before you pick an axis. Then lock that axis until release.
- **Dismiss:** past 40 to 50% of the way, or faster than 500 px/s for a sheet and 110 px/s for a toast.
- **Row actions:** open past half the width of the actions, else close.
- **Snap points:** project the throw, then take the point nearest to `end`. With `v` in px/s, a `d` of 0.998 carries 1,000 px/s about 500 px and 0.99 about 100 px.

```js
const end = position + (v / 1000) * d / (1 - d);
```

- **Past a limit:** resist, do not stop dead. `over` is the distance past the limit, `size` the length of the element.

```js
const shown = (over * 0.55 * size) / (size + 0.55 * over);
```

| Spring | Settles in | Bounce |
| --- | --- | --- |
| Move to a place | about 0.4 s | 0 |
| Sheet, closed or opened by button | 0.3 to 0.45 s | 0 |
| Sheet or card after a throw | 0.3 to 0.4 s | 0.1 to 0.2 |
| Small item after a throw | 0.3 s | up to 0.3, or nobody sees it |

- **Reorder:** the lifted item follows the finger, the others move aside in 150 to 200 ms, and the list scrolls by itself near its edges. On touch, start from a handle or a long press so the list still scrolls.
- **Mouse decoration** (tilt, magnetic button): follow through a spring, only with a fine pointer, never on a control people use all day.
- **Haptics:** once, in the same frame as the visible change (snap, limit, delete). Never the only sign: Safari has no `navigator.vibrate`.
- **Reduced motion:** following the finger stays. The throw and the bounce go; move to the target at once or with a short fade.

## Prove
Use a real phone, or send real touch events (`Input.dispatchTouchEvent` in the browser's debugging protocol). For each draggable element:
- Flick fast over 30 px. Fail: it returns.
- Drag fast, hold still for half a second, let go. Fail: it flies away.
- Catch it while it closes and pull it back. Fail: it jumps or keeps closing.
- Start the drag on a button and on an image inside. Fail: the button fires, or the drag dies.
- Tap the same button without moving. Fail: nothing happens.
- Put down a second finger halfway. Fail: a jump.
- Scroll the page with the finger starting on the element, outside a free-drag handle. Fail: the page is stuck.
- Scroll the list inside the sheet down, then pull down. Fail: the sheet moves before the list reaches its top.
- Do the same task with no drag at all.

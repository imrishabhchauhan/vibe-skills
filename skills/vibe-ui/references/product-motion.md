---
name: product-motion
owns: [product demos in code, scripted cursor, Lottie and vector files, player choice and budgets, animated icons and illustrations, scroll-driven scenes]
open_when: "a page shows the product working by itself, plays a Lottie or vector file, or moves with the scroll"
not_here: {interface transitions and reduced motion in libraries: motion, hero and page story: landing, drag: gestures, loading signs: states, pause rule and names: accessibility}
---
# Product motion
## Decide

| Need | Use |
| --- | --- |
| The product at work: screens, clicks, answers, numbers | Real components driven by a script |
| Characters, shapes that morph, brand moments, one file for web and apps | Lottie |
| Vector art with many states that react to data | A state-machine format such as Rive, if its size fits |
| Real footage, or long scenes with photos | Video with a poster picture |
| Spinner, hover, a simple icon change | CSS and SVG |

- An interface demo made as Lottie is the wrong file: it is larger than the code, its text is not real text, and it goes stale when the product changes.
- What the player costs, gzipped: `lottie_light` 46 KB, `lottie_svg` 62, full `lottie-web` 76, the dotLottie WebAssembly player about 530, Rive canvas about 1,170. For one icon, use CSS or SVG.
- Signed-in work screens get none of this, except an animation that explains an empty state or marks a rare success.

## Traps
### Demos in code
- A loop that starts by itself and lasts over 5 seconds beside other content needs a visible way to pause, stop or hide it (see accessibility). Pausing off screen or for reduced motion does not count.
- Time must stop off screen and in a hidden tab, then go on from the same step. Timers that keep running skip steps or pile them up.
- A step that throws inside an endless loop can hang the tab. Catch it, wait or stop, and show the finished state.
- Abort every timer, observer and animation on unmount, so a second mount does not run two scripts at once.
- First render has no random values, dates or measured sizes, or server and browser disagree.
- The stage needs a fixed height, or the page below moves at every step.
- To assistive technology the demo is one picture: `role="img"` with one sentence, and everything inside `inert`. Otherwise a keyboard user lands on fake buttons.
- Fake a cursor only on pointer layouts. On a phone show a tap ring or no pointer.

### Lottie
- `lottie_light` has no expressions and no blur or other effects: they are missing without an error. Inspect the file before choosing the player.
- `lottie-web` changes the data object it gets. Pass a copy when the same data is mounted twice.
- Pictures, fonts and effects inside the file remove its advantage. Convert text to shapes, or put real text beside it.
- Colors are fixed in the file. Dark mode needs a second file or changed color values.
- A loop is smooth only if the last frame equals the first.
- An SVG player repaints everything it draws. Keep a still background as a normal image and animate only the moving part.
- A play button is a real `button` with a state. The animation plays named parts (`in`, `idle`, `on`, `off`) from markers, not frame numbers typed in code.
- Free files have licenses. Write source and license next to the file.

### Scroll scenes
- `animation-timeline` must come after the `animation` shorthand, which resets it.
- `view()` covers the whole way through the screen by default. The last section of a page never gets that far and stays half faded: measured 0.22 opacity at the page end. Set `animation-range: entry 0% entry 60%`.
- The finished state is the normal style, and the hidden state exists only in `from`. Then old browsers, print and reduced motion show the content:

```css
@supports (animation-timeline: view()) {
  @media (prefers-reduced-motion: no-preference) {
    .reveal {
      animation: rise linear backwards;
      animation-timeline: view();
      animation-range: entry 0% entry 60%;
    }
  }
}
@keyframes rise { from { opacity: 0; transform: translateY(24px); } }
```

- A fade on every section is a known sign of generated pages. One scene that explains something beats ten reveals.
- Do not take over the scroll speed or direction. Pin a scene only while each part of the scroll shows a new fact, and test it with the keyboard, a screen 600 px high, and a phone.
- A reveal that starts from an observer fires once, not on every pass.

## Defaults
- **Story:** idle, a wish, one action, progress, one small complication, result, pause. 10 to 20 s in total, result held 2 to 3 s. One idea per demo.
- **Look:** the real component at its real size with believable data. Crop or simplify, do not shrink text under 12 px. One accent color.
- **Scripted pointer:** `cubic-bezier(.45,0,.2,1)`, 320 to 900 ms by distance, 150 to 300 ms of rest before a press, press scale .86.
- **Steps:** items 80 to 120 ms apart, height changes 400 to 450 ms, text swap 250, counting 0.9 to 1.2 s with tabular numerals.
- **Reduced motion:** the finished state, no cursor, no loop. For Lottie a chosen poster frame, not frame 0, which is often empty.
- **Lottie budgets, gzipped:** icon 15 KB, state picture 30, overlay 60, hero 80. No pictures or fonts inside.
- **Loading:** reserve the box with `aspect-ratio`, load the player when it is near the screen, pause when it leaves, destroy it on unmount.
- **Looping decoration:** wait about 2.5 s first and repeat every 6 s or more. In a list, play on hover or focus only.

Ready files, to copy and adapt: `assets/live-demo/` (React hook with cursor, and a plain script kit; both have pause, cleanup and a finished state), `assets/lottie/` (player with pause, poster, named parts, cleanup), `assets/lottie-forge/` (Python builder that writes Lottie files). The pause button is yours to place.

## Prove
- `node scripts/lottie-inspect.mjs file.json --budget=icon`: size, parts, effects, smallest player that works. Fail: any warning you cannot explain. Exit code 1 means warnings.
- `node scripts/lottie-render.mjs file.json --segments`: a picture of the start, middle and end of each part. Look at it in light and dark. It downloads the player unless `node_modules/lottie-web` or `LOTTIE_PLAYER` has it.
- Scroll the demo away for 10 s and return. Fail: steps were skipped or run at once.
- Open and close the page five times. Fail: two cursors, or timers still running.
- Turn on reduced motion and reload. Fail: anything moves, or the picture is empty.
- Tab through the page. Fail: focus goes inside the demo.
- Block the animation file. Fail: a hole, or the page jumps.
- Scroll to the very end. Fail: a section is still faded.

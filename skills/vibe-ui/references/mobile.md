---
name: mobile
owns: [viewport units, safe areas, on-screen keyboard, tap feedback and hover on touch, input zoom, pull to refresh, scroll chaining, browser bar color, installed web apps]
open_when: "a web screen runs on a phone or tablet, or something is cut off, covered, zoomed or stuck on touch"
not_here: {breakpoints and what moves where: layout, drag and swipe: gestures, target size and zoom rules: accessibility, dialog or sheet: overlays, a native app: stack-native, field types: forms, phone form of work screens: app-screens}
---
# Mobile
## Decide
1. Ask what the device can do, not how wide it is or what it calls itself: `(hover: hover) and (pointer: fine)` for hover effects, `(pointer: coarse)` for touch sizes, width only for layout. Both describe the main input: a laptop with a touch screen counts as `fine`. `(any-pointer: coarse)` finds its touch screen, so nothing may depend on hover alone.
2. Is it a page that scrolls, or a full-screen app that scrolls inside? The height unit, pull to refresh and the bottom bar depend on it.
3. Browser emulation shows none of these: keyboard, moving browser bars, notch, input zoom, rubber band. Say "needs a real phone" instead of "checked".

## Traps
| Symptom on a phone | Cause | Fix |
| --- | --- | --- |
| Hover style stays after a tap | Touch sets `:hover` | Put hover styles inside `@media (hover: hover) and (pointer: fine)` |
| Gray flash on tap | Browser tap highlight | `-webkit-tap-highlight-color: transparent`, plus your own `:active` style |
| `:active` never shows on iPhone | Safari needs a touch listener for elements that are not links | One empty passive `touchstart` listener on `body` |
| Bottom of a `100vh` screen is cut off | `vh` ignores the browser bars | `100svh` for a hero or section, `100dvh` for an app shell |
| Page jumps in size while scrolling | `dvh` changes as the bars move | Not on parts of a scrolling page |
| Page zooms in when a field gets focus | iPhone zooms on text under 16px | 16px or more in every `input`, `select`, `textarea` on touch. Do not block zoom: it fails WCAG 1.4.4, and iPhone ignores it |
| Content under the notch or home bar | `env(safe-area-inset-*)` is 0 without a setting | `viewport-fit=cover`, then `padding: max(16px, env(...))` |
| Scrolling a sheet scrolls the page behind | Scroll chaining | `overscroll-behavior-y: contain` on the scroller. The short form also stops the swipe that goes back |
| Pulling down reloads the app | Browser pull to refresh | `overscroll-behavior-y: none` on `html`, only for app shells |
| Long press on a button selects its text | Default selection | `user-select: none` with the `-webkit-` form, on controls only, never on content |
| Double tap on a stepper zooms | Double-tap zoom | `touch-action: manipulation` |
| Text grows in landscape | Text inflation | `text-size-adjust: 100%` with the `-webkit-` form |

### Keyboard
- `dvh` does not react to the keyboard. By default the keyboard slides over the page and covers fixed bottom bars.
- `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content">` makes units and fixed bars follow it: Chrome on Android 108, Firefox on Android 133, Safari on iPhone 27.3.
- Older iPhones need script: listen to `resize` and `scroll` on `visualViewport`, and lift the bar by `innerHeight - visualViewport.height - visualViewport.offsetTop`.
- Focus set by the page on load opens the keyboard over it. Do it only for a field that the person just asked for, such as a search they opened, not on a log-in page or a long form.
- With the keyboard open about half the screen is left. A sticky header plus a sticky footer hides the field: let one of them scroll away.

### Safe areas
- Chrome on Android 135 and later draws under the gesture bar when `viewport-fit=cover` is set, and `env(safe-area-inset-bottom)` then changes during scrolling. As padding it resizes the bar on every scroll. Pad with the fixed maximum and move the bar instead:

```css
.bottom-bar {
  --max: env(safe-area-max-inset-bottom, 36px); /* fallback for browsers without it */
  position: fixed;
  padding-bottom: var(--max);
  bottom: calc(env(safe-area-inset-bottom, 0px) - var(--max));
}
```

- Give the page end the same space, or the last row stays under the bar.
- In landscape the notch is at the side: use the left and right insets too.

### Browser differences
- `overscroll-behavior` has no effect in Safari, or in Chrome before 144, when the content is too short to scroll. A short sheet still moves the page: lock the page while it is open.
- Turning off pull to refresh removes the only reload in an installed app. Add a refresh control.
- `theme-color`: Safari from 26 uses it only for installed apps. In a tab it takes the color of a fixed or sticky bar at that edge, else of `body`, so set `background-color` on both. Chrome on Android still reads the tag; give one per color scheme.
- Low power mode on iPhone limits script animation to 30 frames a second. Movement must follow time, not frames (see motion).

## Defaults
- **Press feedback:** on finger down, within 100 ms. The action itself runs on `click`, so a person can slide off to cancel.
- **Keyboard keys:** `enterkeyhint` with the real next step (`search`, `next`, `send`). `autocapitalize="none"` and `spellcheck="false"` for emails, codes and usernames.
- **Bottom actions:** the main action within reach of the thumb. Bar height 48 to 64 px plus the safe area.
- **Installed app:** no browser Back button, so every screen needs its own way back, and links to other sites need a way home.

## Prove
- Open the dev server on a real phone over the local network. Check: scroll until the bars hide, focus the last field, rotate, pull down at the top, long press a button, open from the home screen.
- Keyboard open: the focused field and the save button are both visible. Fail: either is covered.
- Search: `100vh`, `h-screen`, `:hover` outside a hover query, `user-scalable`, `maximum-scale`, `env(safe-area` without `viewport-fit=cover`, fields under 16px, `navigator.userAgent`.
- Report what you saw on a real phone and what you only read in code.

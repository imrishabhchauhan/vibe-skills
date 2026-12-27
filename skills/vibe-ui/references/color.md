---
name: color
owns: [contrast ratios, what counts as large text, color roles and tokens, ramps, light and dark themes, theme switching, increased contrast, forced colors, status colors]
open_when: "colors, contrast, tokens, themes, dark mode"
not_here: {borders and shadows and gradients: surfaces, choosing a palette or brand look: taste, chart series: data, when a focus ring shows: accessibility}
---
# Color

## Decide
1. Which role is this? Use the project's token for that role. If none fits, add one. Never borrow a token because its value looks right today: a border token used for text breaks when borders get lighter.
2. Which pair, and which limit? Measure the text against what is really painted behind it, after opacity, in every state and both themes.

| What | Minimum |
| --- | --- |
| Text, placeholders included | 4.5:1 |
| Large text: 24px and up, or 18.67px and up at weight 700 | 3:1 |
| Input edge, checkbox, icon with no label, selected mark, focus ring | 3:1 against each color it touches |
| Disabled controls, logos, dividers, card edges, the edge of a button with a readable label | None |

3. It fails. Change lightness and keep the hue, or use another step of the ramp. If the failing color is a fixed brand color, do not darken it quietly (a darkened orange turns brown): report the pair and ratio once, offer a darker step for small text, and leave the choice to whoever owns the brand.
4. How many colors? One neutral ramp, one accent ramp, and a status ramp only for states the product shows.

## Traps
**Contrast**
- 18px regular, 14px bold and 20px at weight 600 are not large text. Ratios are not rounded: 4.499 fails.
- Pairs that look fine and fail, computed from the widely used 50 to 950 utility palette:

| Pair | Ratio |
| --- | --- |
| White on the 500 step | blue 3.76, red 3.81, green 2.22, amber 2.13 |
| White on the 600 step | blue 5.25, red 4.77 pass; orange 3.60, teal 3.67, green 3.22, amber 3.20 fail |
| Gray 500 text | on white 4.84, on gray 100 4.39 |
| Gray 400 text or input edge on white | 2.60 |
| Status 600 text on its own 50 tint | red 4.36, green 3.08, amber 3.09; use 700 |
| Black at 40, 50, 60% on white | 2.85, 3.95, 5.74 |

- Black or white always reaches 4.58 or more on any solid sRGB color. With a softer near-black such as `#111827` the floor drops to 4.21.
- Some lint rules and tools score with APCA. That is not a WCAG 2 result; say which one you used.

**Themes and tokens**
- A dark theme needs a lighter accent, so its label must flip: white on blue 400 is 2.64, black is 7.96. Give each theme its own `on-accent` token.
- An alias resolves where it is declared. With `--accent: var(--blue)` on `:root` and a nested `.dark { --blue: ... }`, `--accent` keeps the light value inside. Declare the aliases again in each theme scope.
- Menus, dialogs and toasts rendered into `body` lose tokens that live on a theme wrapper further down. Put the theme on `html`, or set it on the portal container too.
- Use one switch: the media query or a class. Tokens on one and utilities on the other give a half-dark page when a person overrides the system. Save the choice (system, light or dark) and set it before the first paint.
- `light-dark()`, native controls and scrollbars follow `color-scheme`, not your class. The toggle must set `color-scheme` too.
- Set the theme before first paint, from a cookie or a small inline script in the head. Turn transitions off for the moment of the switch, or every element fades at its own speed.
- One transparent layer for every hover fails on tinted surfaces: `#FAF9F7` under 10% black is `#E1E0DE`, nearly the page `#E6E3DF`, and the button is gone. Hover, pressed and selected get a solid value per role and theme. Layers are for backdrops and pictures.
- One `prefers-contrast: more` block for both themes darkens the accent on dark as well and lowers contrast there. Write one per theme.

**Forced colors (Windows contrast themes)**
- The browser removes `box-shadow`, `text-shadow` and gradients, and flattens backgrounds to a system color. A selected tab, switch, progress bar or badge that differs only by background becomes invisible.
- A transparent `border` or `outline` is painted there. Add one wherever a shadow or fill carries an edge, a state or a focus ring.
- A hard-coded SVG `fill` stays as it is and can vanish on the forced background. Let icons inherit `currentColor` from the text around them.
- Swatches and chart keys need `forced-color-adjust: none`.

**OKLCH**
- Browsers clip a color outside the screen's range per channel, which moves hue and lightness: `oklch(0.6 0.35 200)` paints as about `oklch(0.69 0.13 220)` on sRGB. Lower the chroma until it fits, and put a wider version in `@media (color-gamut: p3)`.
- Hues reach different maximum chroma. Match lightness across ramps step for step, but chroma as a share of each hue's own maximum; copied numbers make warning look weak beside danger.

## Defaults
- **Ramp:** built in OKLCH, one hue, chroma highest in the middle. Lightness steps 0.04 to 0.05 at the light end, 0.07 to 0.10 in the middle. Drop a step closer than 0.03 to its neighbor.
- **Roles:** background page, surface, raised, sunken, scrim. Text primary, secondary, disabled, on-accent. Border subtle, default, strong, focus. Accent and each status: subtle, border, solid, text. The solid and the text shade of a status are different values.
- **Names:** by role, never by hue or place. `primary` means rank and `accent` means brand, unless the project's library already uses `primary` for brand.
- **One meaning per color.** Hues within about 15 degrees read as the same one. Keep statuses further than that from the accent. If the brand is red, a destructive button differs by outline, icon and words.
- **Working screens:** the accent marks the main action, current place, selection and focus. Status color marks exceptions, always with a word or icon.
- **Dark theme:** design it, do not reverse the ramp. Page dark gray, raised surfaces lighter than the page, accent a step or two less vivid.
- **Rising and falling:** mainland China and Taiwan show gains in red. Make gain and loss tokens per locale when you sell there.

## Prove
- Run an automated contrast check (such as axe `color-contrast`) in light and in dark, with menus and dialogs open. Fail: any violation. Its "incomplete" results (gradient, image, overlap) are not passes; measure the worst spot from a screenshot.
- Hover, select and focus the main controls and measure those pairs. Placeholder too.
- Emulate `forced-colors: active` and take a screenshot. Fail: you cannot tell which tab is selected, where a card or field ends, or what has focus.
- Set the system to dark and the app to light, reload, open a menu and a dialog. Fail: a flash, or a part in the other theme.
- Search the code: raw color values in components, a primitive step where a role exists, `box-shadow: 0 0 0` with no border or outline beside it, `prefers-color-scheme` together with a theme class, `fill="#` in icons.

---
name: type
owns: [text sizes and roles, weight, line height, letter spacing, line length, wrapping, truncation, numerals, font loading and fallback metrics, scripts beyond Latin]
open_when: "text looks heavy, cut or uneven, a type scale or font is chosen, numbers jitter, or text moves when the font arrives"
not_here: {contrast and what counts as large text: color, input zoom on phones: mobile, wording and case: words, numbers in tables: data, choosing a typeface for character: taste}
---
# Type

## Decide
1. Working screen or reading page? They need different scales (see Defaults). A display-size title on a daily tool is as wrong as 14px body on an article.
2. Can color, position or one weight step carry the difference? Use that before a new size. A new size needs a role that no existing size covers.
3. Choose how each field gives way, by what a reader loses:

| Text | When it does not fit |
| --- | --- |
| Person, company and item names | Wrap |
| Secondary line, description preview | Cut at the end, or clamp to 2 or 3 lines |
| File name, email, URL, ID | Cut in the middle; keep the extension or last characters |
| Amount, count, date, status | Never cut; give it the space and let the neighbor shrink |

A cut value needs a way to the full text that works by keyboard and touch. `title` does neither.

## Traps
**Measure and wrapping**
- `ch` is the width of "0", wider than an average letter. `65ch` measured 79 to 90 characters per line in Arial, Georgia, Segoe UI, Verdana and Inter. For 60 to 75 characters use about `50ch` to `55ch`.
- `text-wrap: balance` is ignored past 6 lines in Chromium and 10 in Firefox, so keep it on headings. The box does not shrink to the balanced lines: in a 200px label the text was 145px wide, which makes badges and chat bubbles look off-center. `pretty` has no Firefox support yet; treat it as a bonus.
- Middle cut has no CSS value. Split the string: a head with `overflow: hidden; text-overflow: ellipsis`, a tail with `flex: none`, `white-space: pre` on the row, and the full value as the accessible name.
- Line clamp needs all four: `display: -webkit-box`, `-webkit-box-orient: vertical`, `-webkit-line-clamp`, `overflow: hidden`. Bottom padding on the same element shows the top of the next line; pad a wrapper instead.

**Vertical space**
- `line-height: 1` plus `overflow: hidden` cuts the tails of g, p and y. Any truncated or clamped text needs 1.2 or more.
- Text that can reach three lines needs 1.4 or more, card descriptions and toasts included.
- Accents and vowel marks need more. In clipped headings at 1.2, Hindi, Vietnamese and Arabic lost visible ink; use 1.5 or more for those languages (`:lang()`).
- `text-box: trim-both cap alphabetic` centers a label by its letters instead of its font box. Without support it changes nothing, so it is safe in buttons and badges.

**Weight and font files**
- `b`, `strong`, `th` and headings default to 700, even inside a 500 parent. If that weight is not loaded, the browser draws a fake bold. Set the weight you mean and load each face you use.
- `font-variation-settings` and `font-feature-settings` are single lists: setting one tag on a child drops the inherited ones. Use `font-weight`, `font-optical-sizing` and `font-variant-numeric`; keep raw tags for custom axes and stylistic sets.
- `tabular-nums` does nothing when the font has no such figures. Test it (see Prove).
- Letter spacing breaks the joins of Arabic and other connected scripts in some browsers. Reset it to 0 with `:lang()`.

**Fluid sizes**
- `font-size: 4vw` does not grow with zoom. Use `clamp(min, rem + vw, max)`, in `rem`. With max at most 2.5 times min, text always reaches 200% at 500% zoom (WCAG 1.4.4).

**Font arrival**
- A web font that replaces a fallback with other metrics moves the page. Match the fallback with `size-adjust`, `ascent-override`, `descent-override` and `line-gap-override`, generated from the font files. Guessed numbers move the shift.
- Safari before 27.3 applies only `size-adjust`, so check line heights there.
- `local("Arial")` does not exist on Android. Add a second fallback face with `local("Roboto")` and its own numbers.

## Defaults
| Role | Working screen | Reading or marketing |
| --- | --- | --- |
| Page title | 20 to 24px, line height 1.25 | 36 to 64px fluid, 1.05 to 1.15 |
| Section title | 16 to 18px, 1.3 | 24 to 32px, 1.2 |
| Body, cells, controls | 14px, 1.45 | 16 to 18px, 1.5 to 1.6 |
| Meta | 12 to 13px, 1.4 | 13 to 14px |
| Key number | 22 to 28px, 1.2 | Free |

- Nothing that must be read is under 12px.
- Working screens: one family, two weights (400 and 500, or 400 and 600), with 600 as the ceiling. Marketing and learner screens may go heavier and add a display face.
- Under 18px use weight 400 or more. Save 100 to 300 for 28px and up.
- Letter spacing: -0.01em to -0.02em from 24px, 0 for body, 0.05em for capitals at 14px or less.
- `tabular-nums` on anything that updates in place and on number columns. Prose keeps its default figures.

## Prove
Faces used against faces loaded. Fail: a used web font weight or style with no loaded face (a variable font shows a range such as `100 900`).
```js
(() => { const used = new Set()
for (const e of document.body.querySelectorAll('*')) if ([...e.childNodes].some(n => n.nodeType === 3 && n.data.trim())) { const c = getComputedStyle(e); used.add([c.fontFamily.split(',')[0], c.fontWeight, c.fontStyle].join(' ')) }
return { used: [...used], loaded: [...document.fonts].filter(f => f.status === 'loaded').map(f => [f.family, f.weight, f.style].join(' ')) } })()
```
- Characters per line of a long paragraph: `p.innerText.length / (p.clientHeight / parseFloat(getComputedStyle(p).lineHeight))`. Fail: over 75 in reading text.
- Set `1111` and `0000` in the number style and compare widths. Fail: they differ.
- Block the font files, load, and compare the page height with the normal load. Fail: headings break differently or blocks move.
- Zoom to 200% and put the longest real value in each field. Fail: a cut number, a lost letter tail, or a cut value with no way to read it.

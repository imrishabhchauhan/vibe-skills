---
name: surfaces
owns: [corner radius, borders, shadows and elevation, image edges, icon size and stroke, optical alignment, button look, gradients]
open_when: "cards, buttons, icons, images, depth and corners that look off"
not_here: {contrast and forced colors: color, whether a box is needed: layout, press and hover motion: motion, hit area: accessibility, looks to avoid: taste, status chips and colored edges: second-look}
---
# Surfaces

## Decide
1. In the flow or floating? In the flow: a 1px border or a tint. Floating (menu, dialog, dragged item): a shadow plus an edge. One treatment per level across the product.
2. Is it a fault or a style? The same detail done two ways in one product is a fault. A consistent style you would not choose is not.
3. Pick one or two of border, shadow, tint and gradient for a surface. All four on one card is noise.

## Traps
**Corners**
- `border-radius` is measured on the outer edge of the border. So child radius = outer radius - border - padding. A 20px card with a 1px border and 8px padding takes an 11px child. Same radius on both looks pinched at the corners.
- Use this only when the gap is even and up to about 24px. Beyond that, or when the result is near zero, each keeps its own token.

**Edges**
- An inset `box-shadow` does not show on an `img`, nor on a parent whose child fills it. Use `outline: 1px solid` with `outline-offset: -1px`; it follows the radius and adds no size.
- Edge on a photo or screenshot: pure black at 10% in light, pure white at 10% in dark. A tinted gray reads as dirt on the picture. Skip logos and transparent art.
- A semi-transparent border is painted over the element's own background, so it takes the surface color, not the color of the page behind. `background-clip: padding-box` changes that.
- Shadows hardly show on dark. Use a lighter surface plus a white ring at 8 to 10%.

**Icons**
- Stroke scales with size: a 2px stroke on a 24px grid paints 1.33px at 16px and 2.67px at 32px. Mixed sizes look like mixed icon sets. Use the library's absolute-stroke option or `vector-effect: non-scaling-stroke` on the shapes.
- A 24px drawing at 16px falls between pixels and looks soft. Use the 16px drawing if the set has one.
- Outline and filled versions are a state pair: filled means selected. Do not mix them for decoration.
- In right-to-left, flip only icons about reading direction (back, next, send, list indent). Do not flip checkmarks, clocks, logos or media play.

**Optical alignment**
- Beside a label, the icon side of a button takes 2 to 4px less padding than the text side. Fully round ends need more: put the icon on the center of the round end, so icon side = (height - icon) / 2. 40px high with a 16px icon: 12 at the icon, 20 at the text; 56 with 24: 16 and 28.
- A play triangle centered by its box looks pushed to its flat side. Move it 1 to 2px toward the point, best by fixing the `viewBox`, so no component needs an offset.

**Gradients**
- Two opposite hues go gray in the middle, in sRGB and in `oklab`. Use `in oklch`, which passes through the hues between (check that you want them), or add a third stop. For nearer hues, `in oklab` keeps the brightness even.
- A two-stop scrim shows a visible line where it ends. Add 3 or 4 stops along an ease curve. Set its strength by the worst spot under the text.
- A button or badge drawn only with a gradient loses it in forced colors, so it needs an edge too.

## Defaults
- **Radius:** controls 6 to 10px, cards 10 to 14, dialogs 12 to 16. Full round for chips, avatars and switches.
- **Card in flow:** 1px border, no shadow.
- **Raised, light theme:** `0 0 0 1px rgb(0 0 0 / .06), 0 1px 2px -1px rgb(0 0 0 / .06), 0 2px 4px rgb(0 0 0 / .04)`. For floating, add `0 12px 32px -8px rgb(0 0 0 / .16)`.
- **Icon stroke as painted:** 1.5px beside weight 400, 2px beside 500 to 600, 2.5px beside 700. Icon size 1 to 1.25 times the text size. One icon set.

| Button height | Side padding | Text | Icon | Gap |
| --- | --- | --- | --- | --- |
| 32 | 12 | 14 | 16 | 6 |
| 40 | 20 | 14 | 16 | 8 |
| 48 | 24 | 16 | 20 | 8 |

- **Main button:** solid accent. If the style wants depth, use a 1px ring in a darker shade of the fill (not gray), a 1px inner top line in white at 20 to 30%, and a short shadow tinted with the fill. The second button is surface color plus a border.

## Prove
Nested corners. Fail: any line in the result.
```js
[...document.querySelectorAll('body *')].flatMap(c => { const p = c.parentElement, r = e => parseFloat(getComputedStyle(e).borderTopLeftRadius)
const P = p.getBoundingClientRect(), C = c.getBoundingClientRect(), x = C.left - P.left, y = C.top - P.top, want = r(p) - x
return r(p) && r(c) && x > 0 && x <= 24 && Math.abs(x - y) < 1 && Math.abs(want - r(c)) > 1 ? [[c, `has ${r(c)}, wants ${Math.max(0, want)}`]] : [] })
```
A full-round chip in a corner is a false hit.
- Zoom a screenshot to 300% at an image edge, an icon beside text, and a card corner, in both themes. Fail: soft icon, unequal strokes, a colored fringe, no visible edge on dark.
- Count the distinct radius, shadow and border values in the styles. Fail: values that differ by 1 or 2px with no reason.
- Search the code: more than one icon package, `fill="#` or `stroke="#` in icons, the same radius class on a padded parent and its child.

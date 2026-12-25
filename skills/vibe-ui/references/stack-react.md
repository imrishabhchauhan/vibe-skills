---
name: stack-react
owns: [React, Next.js App Router, Tailwind 4, Base UI, Radix, shadcn and Motion behavior that changes what the user sees]
open_when: "a fault that comes from React, Next.js, Tailwind, Base UI, Radix, shadcn or Motion, or a build in them"
not_here: {dialogs and toasts in general: overlays, other stacks: stack-other}
---
# React stack
Checked December 2026 with React 19.3, Next.js 16.5, Tailwind 4.3, Base UI 1.10, Radix 1.9, Motion 15. Read the installed version first; names below moved between majors.

## Decide
1. Which primitives does the project have? Read `package.json` and, for shadcn, `components.json`: `style` (`base-nova`, `radix-nova`, `new-york`…) tells the base library and cannot be changed after init. Do not mix two primitive libraries in one screen; focus and layering clash.
2. Can the state live in the URL? Filters, tabs, page and open record belong in search params, so reload, share and Back work.
3. Current package names: `@base-ui/react` (was `@base-ui-components/react`), `radix-ui` (one package), `motion/react` (was `framer-motion`), `tw-animate-css` (was `tailwindcss-animate`).

## Traps
### React
- `<form action={fn}>` resets uncontrolled fields when `fn` finishes, also when it returns a validation error. Return the typed values, never passwords or codes, and pass them to `defaultValue`.
- In a transition React keeps the old content instead of showing the `Suspense` fallback. For different content (another record), give the boundary a `key`.
- `<Activity mode="hidden">` hides the DOM but does not remove it, so a video keeps playing sound. Pause it in an effect cleanup.
- `<ViewTransition>` ignores reduced motion. Add the media query yourself.
- Reading `localStorage`, `window` or the current time during render makes server and client text differ. Set the theme class with a small inline script before paint.

### Next.js App Router
- `loading.tsx` does not cover the layout of its own segment. If that layout awaits `cookies()`, `headers()` or uncached data, the click appears dead. Move the read into the page or its own `<Suspense>`.
- A dynamic route without `loading.tsx` is not prefetched, so a click waits for the server with no feedback. Prefetch runs only in production: test with `next build && next start`. For slow links show a hint with `useLinkStatus`, delayed about 100 ms.
- Metadata merges shallowly. A page that sets `openGraph: { title }` drops the parent's image and description. Spread shared fields.
- `openGraph.images` in the config beats an `opengraph-image` file, even when it is `[]` or `undefined`. Set `metadataBase`, or relative image URLs get the wrong origin.
- `themeColor` and `viewport` go in the `viewport` export, not in `metadata`.
- After streaming starts the status stays 200. `notFound()` then shows the page with `noindex`, not a real 404. Check existence before the first `Suspense` output if the status matters.
- `error.tsx` does not catch its own segment's layout. `global-error` replaces the root layout: no global styles, fonts or theme class unless you add them. `reset()` re-renders without fetching again; use `retry()` for failed data.
- `next/image`: `fill` needs a positioned parent, and `sizes`, or phones download a 100vw image. `priority` is deprecated: use `preload`, or `loading="eager"` with `fetchPriority="high"`.

### Tailwind 4
- Container names are smaller than screen names: `@md` is 448px and `@lg` 512px, `md` is 768px and `lg` 1024px. Swapping `lg:` for `@lg:` halves the breakpoint. 768px is `@3xl`.
- Names shifted from v3: `shadow-sm` is now `shadow-xs`, `shadow` is `shadow-sm`; the same for `rounded` and `blur`. `ring` is 1px in `currentColor`; the old look is `ring-3` with a color. Bare `border` is `currentColor`.
- `outline-none` now removes the outline in forced colors too. Use `outline-hidden`.
- `translate-*`, `scale-*` and `rotate-*` set their own CSS properties. `transition-[transform]` does not animate them, and `transform-none` does not reset them. Write `transition-[opacity,scale]`, `scale-none`.
- `transition` and `transition-colors` include `outline-color`, so a focus ring fades in from the wrong color. Set the outline color in the rest state too.
- `hover:` applies only where hover exists. Nothing may depend on it.
- Preflight removes the auto margin that centers `<dialog>`. Add `m-auto`.
- A theme variable that points to another variable needs `@theme inline`, or a `.dark` or scoped override is ignored.
- shadcn variables hold complete colors now. `hsl(var(--primary))` is invalid; use `var(--primary)`.
- A class built from pieces (`bg-${c}-500`) is never generated. Map to full class names.

### Base UI and Radix
- Popup origin: `var(--transform-origin)` in Base UI; `var(--radix-popover-content-transform-origin)`, `--radix-dropdown-menu-content-…` and so on in Radix. A fixed `origin-top` is wrong when the popup flips.
- Exit motion: Base UI uses transitions with `data-starting-style` and `data-ending-style`. Radix waits only for CSS keyframes on `data-state="closed"`; an exit transition is cut off.
- Popups render at the end of `body`. A theme class or token scope set on an inner element does not reach them. Put it on `html`, or pass the scope to the popup.
- Base UI needs `isolation: isolate` on the app root so popups stay on top. In iOS 26 Safari a `fixed` backdrop leaves strips beside the browser bars: use `absolute`, with `position: relative` on `body`.
- `render` (Base UI) and `asChild` (Radix) need a child that passes on `ref` and all props. In Base UI add `nativeButton={false}` when the result is not a `<button>`. Style a link as a button; do not render a link through `Button`.
- Base UI: `focusableWhenDisabled` keeps focus on a button that is saving. Tooltips do not open on touch; for an info icon use a popover with `openOnHover`.
- A slider or map inside a Base UI drawer drags the drawer too. Set `data-base-ui-swipe-ignore` on its wrapper.
- Hidden tab panels unmount and lose typed text unless `keepMounted` (Base UI) or `forceMount` (Radix, then hide the inactive panel yourself by `data-state`).

### Motion
- Reduced motion is off by default. Wrap the app in `<MotionConfig reducedMotion="user">`; what it misses is in motion.
- The server renders `initial`. `initial={{ opacity: 0 }}` on visible content is blank until scripts run. Use `initial={false}` for content present at load.
- `AnimatePresence` stays mounted outside the condition, and its direct children need stable keys, not the index.
- `layout` works by scaling: text and images stretch unless they get `layout="position"`, and radius and shadow must be set in `style`. Scrolling parents need `layoutScroll`. It does nothing on inline elements.
- State set on every pointer or scroll event re-renders each frame. Use a motion value.

## Prove
- Production build, network at Slow 4G, click each changed link. Fail: over 200 ms with no visible reaction.
- Submit a server-action form with one wrong field. Fail: other fields are empty.
- Open a popup near each screen edge and in the dark theme. Fail: it grows from the wrong side or shows light colors.
- `curl -s URL | grep og:` on a child page. Fail: no image, or a localhost origin.
- Search: `@base-ui-components`, `framer-motion`, `tailwindcss-animate`, `hsl(var(`, `transition-[transform`, `outline-none`, `priority` on images, `fill` without `sizes`.
- The browser console shows no hydration or key warnings.

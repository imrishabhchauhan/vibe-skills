---
name: stack-other
owns: [server-rendered templates, plain CSS, htmx, Turbo, Vue, Svelte, Astro, limits of the scripts per stack]
open_when: "a web project without React: Blade, ERB, Twig, Jinja, htmx, Turbo, Vue, Svelte or Astro"
not_here: {React or Next.js or Tailwind: stack-react, phone apps: stack-native}
---
# Other stacks
## Decide
1. The topic files are written in platform terms and apply to every web stack. Only the place of the code changes. Look for the project's own partial, component or macro before you write markup.
2. Know what the checks can see:

| Project | Browser checks | Source scan |
| --- | --- | --- |
| Any web stack with a running URL | Full | Only file types the script lists; read its "skipped" line |
| Templates (Blade, ERB, Twig, Jinja, Astro, HTML) | Full | Partly or not at all: use the search patterns in each file's Prove section |

## Traps
### Server-rendered templates and plain CSS
- Tabs, accordions and menus start open or as links in the markup, and collapse when the script runs. Otherwise a failed script hides content.
- Prefer platform features to a new library: `<dialog>`, `popover`, `<details name>` for one-open-at-a-time, `:user-invalid`, `:has()`. Check the project's browser list first.
- After a failed POST, render the form again with typed values and errors and status 422. After success, redirect with 303, or reload sends it twice.
- One partial per component, states as parameters. A copied block drifts in its next edit.

### htmx and Turbo
- htmx ignores 4xx and 5xx bodies by default, so a 422 form with errors never appears. Allow it in `responseHandling`.
- htmx keeps focus across a swap only for inputs with an `id`. A swapped button loses focus: place it yourself, or use a morph swap.
- A swap announces nothing. Put a status region outside the swapped part (see accessibility).
- Fast typing and submit race each other. Use `hx-sync`, and `hx-disabled-elt` for double clicks.
- Turbo shows a cached copy first. Open menus, toasts and half-filled forms come back: close them on `turbo:before-cache` and mark flash messages `data-turbo-temporary`.
- Turbo renders a form response only with a redirect or a 4xx/5xx status. A 200 with errors shows nothing.
- With morphing, mark open popovers and players `data-turbo-permanent`, and give them an `id`.

### Vue
- `<Transition>` needs one root element. Swapping two views shows both at once unless `mode="out-in"`, which waits for the exit. To avoid the wait, put both in one grid cell and let them overlap.
- In `<TransitionGroup>` neighbors jump on removal unless the leaving item is `position: absolute` and the moving class has a transition.
- Scoped styles reach a child component's root only. Use `:deep()` for its inside and for `v-html`, `:slotted()` for slot content.

### Svelte
- Transitions run through the Web Animations API, so a global reduced-motion CSS rule does not stop them. Read `prefersReducedMotion` from `svelte/motion` and set the duration to 0.
- Transitions are local: they do not play when a parent block appears or goes. Add `|global` only when wanted.
- SvelteKit announces a new page from its `<title>` and moves focus to `body`. Every page needs its own title. A filter form or tab that only changes the URL should keep focus and scroll: `data-sveltekit-reset="false"` (older versions: `noscroll` and `keepfocus`).

### Astro
- A `client:visible` or `client:idle` island looks ready but does nothing until it loads. Use `client:load` for controls on the first screen, or a `rootMargin` to load earlier.
- With `<ClientRouter />`, bundled scripts run once. Handlers are gone after navigation unless set on `astro:page-load`.
- `client:only` renders nothing on the server. Give it a `slot="fallback"` of the same size.
- Scoped styles do not reach child components. Pass `class` down.

## Prove
- Web: turn scripts off and complete the main form. Fail: a dead control with no explanation.
- htmx or Turbo: submit an invalid form, press Back, submit twice. Fail: no errors, an old toast, two records.
- Vue, Svelte, Astro: navigate away and back, then use every control on the page. Fail: a control stops working.
- Report per check: passed, failed, or not run and why.

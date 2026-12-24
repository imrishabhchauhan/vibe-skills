---
name: frameworks
owns: [Astro, Nuxt, SvelteKit, React Router, TanStack Start, Angular, Hugo, Gatsby, apps without server rendering, plain HTML, preview and test hosts, Vercel, Netlify, Cloudflare Pages, GitHub Pages]
open_when: "the site is made with Astro, Nuxt, SvelteKit, React Router, TanStack, Angular, Hugo, Vite or plain HTML, or you choose or check its host, preview addresses and not-found answers"
not_here: {Next.js code: nextjs, WordPress and shop builders: platforms, Cloudflare and bots: ai-search}
---
# Frameworks and hosts

Checked in December 2026. Read the version in the project first.

## Decide
**An app without server rendering** (Vite with React or Vue, `ssr: false`, `client:only`): Google can draw it later, most AI services and link previews get an empty page. Smallest way out first:
1. Prerender the public pages: React Router `ssr: false` with `prerender`, or a prerender plugin.
2. Server rendering for them.
3. Move articles and landing pages to a static generator, and leave the app as it is.

Pages behind a log-in need none of this.

**Which host answers for a missing page?** Try `/no-such-page` on the live host. A router in the browser cannot set a status.

| Host | Default to know |
|---|---|
| Cloudflare Pages | No `404.html` at the top level or in the folder: **every** wrong address there gives the start page with 200 |
| Vercel, Netlify | A rewrite of all to `index.html` does the same |
| GitHub Pages | The trick with `404.html` serves real pages with status 404: Google may never draw them. No real redirects |

## Traps
**Test and preview addresses**
- Vercel adds noindex to preview and old release addresses, **not** to `project.vercel.app` and **not** to your own domain on a branch (`staging.example.com`).
- Netlify adds it to deploy previews, not to the newest release of a branch, and not to `name.netlify.app`: redirect that one to the main domain.
- `project.pages.dev`, `*.webflow.io`, `*.framer.website` and the server's own name are copies too. Each one redirects, asks for a password, or says noindex.

**Astro**
- Version 7 removes line breaks between tags (`compressHTML: 'jsx'`): `<span>Oak</span>` and `<em>tables</em>` on two lines become "Oaktables", also in headings. Write `{" "}`, or set `compressHTML: true`.
- `@astrojs/sitemap` needs `site`, makes `sitemap-index.xml` (not `sitemap.xml`), and leaves out dynamic pages that are rendered on request.
- A missing item: `return Astro.rewrite('/404')`. `Astro.redirect('/404')` is a redirect, no 404.
- `redirects` in a static build are pages with meta refresh, unless the adapter writes rules for the host.

**Nuxt**
- Nuxt alone writes no canonical, no sitemap, no robots.txt. With `@nuxtjs/seo` set `site.url`; previews on Vercel and Netlify are recognized, any other test server needs `NUXT_SITE_ENV=staging`, or it is open.
- A missing item: `throw createError({ status: 404, fatal: true })`. A page that only shows "not found" answers 200.
- `redirect` in `routeRules` sends 307. For a moved page add `statusCode: 301` (Nuxt 4 with Nitro 2) or `status: 301` (Nitro 3).

**SvelteKit**
- A prerendered page that builds its canonical from `page.url.origin` says `http://sveltekit-prerender`. Set `paths.origin` (version 3) or `prerender.origin` (version 2).
- `error(404)` in `load`; after streaming began the status cannot change.

**React Router, TanStack Start, React 19**
- `meta` of the last matching route **replaces** the others: share tags of the parent are gone.
- React 19 adds each `<title>` and `<link>`, it does not merge them. `<title>{name} | Shop</title>` is two children, which React calls an error: use one template string.
- TanStack merges title and meta, but **not** links: a canonical in the root route plus one in the page gives two. Only leaf routes get one.
- Missing item: `throw data('Not found', { status: 404 })` in the loader. In app mode, with a host that falls back to `index.html`, every wrong address answers 200.

**Angular**
- Version 22 answers 400 to hosts that are not in `security.allowedHosts`. Older versions can send the empty app without a word. Check it after each change of the domain.
- Status 404 needs a server route: `{ path: '**', renderMode: RenderMode.Server, status: 404 }`.

**Hugo, Gatsby, Eleventy, plain HTML**
- Hugo: `baseURL` stands in every canonical and in the sitemap. The canonical comes from the theme: look if there is one. `aliases` are pages with meta refresh.
- Gatsby: `createRedirect` needs the adapter of the host, and is temporary unless `isPermanent`.
- By hand: a template for the head, a script for the sitemap, a `404.html`, and one look at the status that the host sends.

## Defaults
- One place that makes title, description, canonical, robots, languages and share picture for a page, with the final host from one setting.
- Final host and form of the address (www or not, slash at the end or not) are the same in links, canonical, sitemap and redirects. All other forms redirect once with 301 or 308.
- The status comes from the server: 200, 301 or 308, 404. Never a page that only looks like one.
- `dist/404.html` or its like exists, and the host uses it.

## Prove
On the production build, then once on the live host, because the host adds its own rules:
- `node scripts/page-check.mjs <url> ` for two pages of a kind: own canonical, final host, text without JavaScript.
- A wrong address at the top and one beside a real page: 404 both times.
- The test host, with a deep path: a redirect, 401, or noindex. Fail: 200 without noindex.
- After an Astro update: compare the text of ten headings before and after.

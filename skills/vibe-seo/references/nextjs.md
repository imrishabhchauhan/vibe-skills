---
name: nextjs
owns: [metadata in Next.js, canonical in Next.js, sitemap.ts, not found and redirects in Next.js, streaming and search, JSON-LD in Next.js]
open_when: "the site is made with Next.js and you touch titles, canonical, languages, robots, the sitemap, not-found pages, redirects, loading states or JSON-LD"
not_here: {preview and test hosts of Vercel: frameworks, what a title should say: page, which markup is worth it: markup}
---
# Next.js

Checked with version 16.5 (December 2026). Look at the version in the project first: `params` and `id` are promises since 15 and 16, `middleware.ts` is `proxy.ts` since 16.

## Decide
**Where does a tag belong?**

| Tag | Root layout | Page |
|---|---|---|
| `metadataBase`, `title: { default, template }` | yes | |
| `alternates.canonical` | **never** | every page, its own address |
| `alternates.languages` | never | every page, all versions and itself |
| `robots` | only for a whole closed site | pages that stay out |
| `openGraph` | defaults | complete object, see the first trap |

**Is it really a 404?** As soon as something was streamed, the status is 200. A `loading.tsx` or `<Suspense>` above the page is usually enough. `notFound()` then only adds noindex, and `redirect()` becomes a meta tag. When the right status matters (deleted products, moved pages): check in `proxy.ts`, use `redirects()` in the config, or let nothing stream above that check.

## Traps
- **A canonical in the root layout is inherited by every page that sets none.** All of them then name the start page as the main one, and Google may drop them. If you find one there, tell the user, also when the task was another page. The start page gets its own in `app/page.tsx`.
- **Merging is shallow.** A page that sets one field of `openGraph`, `alternates` or `robots` throws away the whole object of the layout: share picture, languages and all.
- `title.template` does not work for the `page.tsx` beside its own layout: the start page needs its full title.
- **Metadata that waits for data is streamed into the `<body>`** for every client that is not on the list `htmlLimitedBots`. Googlebot is not on it: Next.js tested that Google copes and says not to add it. Google's own page still accepts a canonical only in the `<head>`. So no alarm, but for pages that earn make the metadata static or cached (`'use cache'`), and look in URL Inspection which canonical Google took. Your own value for `htmlLimitedBots` replaces the whole list. `page-check` shows where the canonical stands.
- **`sitemap.ts` does not escape.** One `&` in an address or picture address breaks the whole file. Write `url.replaceAll('&', '&amp;')` yourself, once.
- `generateSitemaps` makes `/products/sitemap/0.xml` and so on, **without an index file.** Name each file in `robots.ts`, or write an index route. In 16 it is `const id = Number(await props.id)`.
- `lastModified: new Date()` is the time of the build or of the request for every page. Google uses only dates that prove true. Use the date of the content.
- `app/sitemap.ts` is made at build time unless it reads request data: new products are missing until the next release. Add `export const revalidate = 3600`. With `cacheComponents` on, that line is not allowed any more: put the query into a function with `'use cache'` and `cacheLife('hours')`.
- A proxy without a `matcher` also runs on `robots.txt`, `sitemap.xml` and pictures. A log-in or language redirect there closes the site for bots.
- Client components are in the first HTML too. What is missing: things that an effect loads, `ssr: false`, tabs that mount on click.
- `/_next/` in robots.txt under Disallow hides pictures and scripts from Google.
- `redirect()` sends 307, `permanentRedirect()` and `permanent: true` send 308, which counts like 301. For an address that moved for good, 307 is wrong.

## Defaults
```tsx
// app/products/[slug]/page.tsx
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProduct(slug); // same cached function as in the page
  if (!product) notFound();
  return {
    title: product.name,
    description: product.summary,
    alternates: { canonical: `/products/${slug}` },
    openGraph: { ...sharedOpenGraph, title: product.name, images: [product.image] },
  };
}
```
```tsx
// JSON-LD: a normal script tag, not next/script. The replace stops text from the database from ending the tag.
<script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />
```
- `robots.ts` returns the sitemap address and only the paths that must be closed. A test environment gets `robots: { index: false }` from an environment variable, and the build of production fails if it is set.
- `trailingSlash`: links, canonical and sitemap use the form that the config gives.
- Languages: a segment `[lang]`, each version under its own address that opens without a redirect.
- Pages Router: tags in `next/head` with a `key`, `getStaticProps` returns `{ notFound: true }` or `{ redirect: { destination, permanent: true } }`.

## Prove
Build and start it (`next build && next start`): the development server answers differently.
- `node scripts/page-check.mjs http://localhost:3000/products/<slug>`: canonical is this page and stands in the head, on two pages of each kind.
- `curl -s -o /dev/null -w '%{http_code}' http://localhost:3000/products/no-such-thing` prints 404.
- `curl -s http://localhost:3000/sitemap.xml` parses as XML and holds no localhost.
- Fail: the start page as canonical of any other page.

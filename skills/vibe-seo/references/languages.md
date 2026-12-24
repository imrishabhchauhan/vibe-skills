---
name: languages
owns: [hreflang, several languages, several countries, translation, choice of domain for a country, redirect by country or language]
open_when: "a site has or gets several languages or countries, shows the wrong language in Google, redirects by location, or you write or check hreflang"
not_here: {language code in Next.js: nextjs, title in the right language: page, machine text in bulk: content}
---
# Languages and countries

## Decide
**Do you need versions at all?** Other language: yes, own addresses. Same language, other country: only if price, delivery, law or offer differ. Otherwise one page for all; copies compete and double the work.

**Where do they live?**

| Form | Good for | Price |
|---|---|---|
| `example.com/de/` | almost everybody | none worth naming |
| `de.example.com` | separate teams or servers | each host is looked after by itself |
| `example.de` | strong tie to one country, trust, law | each domain needs its own links and care |
| `?lang=de` | nobody | hard to read for people and machines |

`.io`, `.ai`, `.co`, `.me`, `.tv` count as neutral. `.de`, `.in`, `.fr` tie the site to the country: a bad home for other countries.

**Translate everything?** Only pages that somebody in that country searches, with words that they use. Translate the search first: "cell phone plan" is not the word for it in the UK.

## Traps
- **Never send people away by language or address of their computer.** Googlebot comes mostly from the USA and names no language: it would see one version only. Show a small line "This page in German" instead. Each version opens directly with 200.
- **hreflang needs both sides.** A names B, B names A, and each names itself. A pair with one side missing is ignored. A missing `x-default` is no fault, although tools count it as one.
- Codes: language first, then country: `en-GB`, not `en-UK`; `uk` is Ukrainian; Google does not take `es-419` and `en-EU`; a country alone (`us`) is wrong. Chinese: `zh-Hans`, `zh-Hant`.
- The canonical stays inside the language. German page with a canonical to the English one: the German one can disappear from the results, and its hreflang with it. Only a page without a text in its own language may name the closest other one.
- hreflang does not make a page rank and tells Google nothing about the language: it reads the text. Menu translated and text not: a copy of the original.
- Fallback pages in the wrong language under `/fr/`: no hreflang. Better 404, or a canonical to the page whose text it shows, until the translation exists.
- Machine translation is allowed when it helps. Thousands of pages that help nobody are scaled content abuse. Names, prices, sizes, law and forms of address are read by a person.
- Flags are for countries, not languages.

## Defaults
```html
<!-- the same block on all three pages, full addresses -->
<link rel="canonical" href="https://www.example.com/de/preise">   <!-- each page its own -->
<link rel="alternate" hreflang="de" href="https://www.example.com/de/preise">
<link rel="alternate" hreflang="en-GB" href="https://www.example.com/uk/prices">
<link rel="alternate" hreflang="en" href="https://www.example.com/en/prices">
<link rel="alternate" hreflang="x-default" href="https://www.example.com/en/prices">
```
- One place only: in the head, **or** in the sitemap, or in the HTTP header (for PDF). With many languages the sitemap is lighter.
- Written by code from one table of translations, never by hand. A page without a translation leaves that language out.
- Translated: address, title, description, pictures with text, markup, prices with currency, contact.
- `<html lang>` is for browsers and screen readers. Set it right too.
- The choice of language is a real link to the same page in the other language, not to its start page.
- New country: links and mentions from there, address and telephone if they exist, somebody who answers in that language.

## Prove
- `node scripts/page-check.mjs <url>` on one page of each language: codes, own entry, way back (the first 12 versions), canonical is itself.
- `node scripts/site-crawl.mjs <url>`: "hreflang without a way back" is empty.
- `curl -sI <url of each version>` without a language gives 200 and no `location`.
- Search Console, Countries and Pages after four weeks: German pages for German queries. Fail: the English ones.

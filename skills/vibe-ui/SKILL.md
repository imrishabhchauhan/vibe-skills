---
name: vibe-ui
description: "Use before writing, changing, reviewing or answering anything about a user interface, in any stack, even one button, field, table, menu, animation, error text or CSS rule that looks simple. Holds browser, keyboard, phone and wording facts that the usual answer gets wrong, and scripts that check the real page. Covers app screens, dashboards, AI chats, editors, phone apps, forms, landing pages, sign-up and payment flows, motion, dark mode, accessibility and interface text; audits of how something looks, reads or moves; a screenshot, design or site to learn from; and a new product from a short wish. Also use when a feature adds something people will see and nobody mentions design. Not for slow loading or slow queries, and not for work with no visible result, such as an endpoint, a script or a rename."
license: MIT
metadata:
  author: Rishabh Chauhan
  version: "1.5.0"
---
# Vibe UI

## 1. Open everything in one step

Pick the files in section 3 first. Then send these calls together, once:

- **The rules that win over this skill:** `cat DESIGN.md .vibe-ui/TASTE.md ~/.vibe-ui/TASTE.md 2>/dev/null; ls` (PowerShell: `2>$null`; no shell: read the three files). A missing file is normal: do not look for it elsewhere. The project's rules win over the user's own in the home folder.
- **The reference** from section 3, in the folder of this file. The names there are complete: do not list or search the folder. Open it also when the answer looks clear: the files hold the facts, this map does not. Take the row of the fault, and a second one for what is most likely to go wrong there besides it; three at most. A plain text needs one.
- **`second-look` as well** when you build or restyle a screen or part in a project. Draft first, then correct the draft with it before you show it.

The listing shows no project, or the message holds all the code? Work from the message and search nothing. Otherwise read the project's agent instructions and the files concerned, together, in the next step.

## 2. What they ask, and how it ends

| They ask | Do | End with |
| --- | --- | --- |
| A question, a text, a snippet, "ideas?" | Answer from the message and the opened files | The answer, complete and no longer than it needs |
| Review or audit of a product, page, screenshot or change | Change no files. Open `review`. For pasted code open the file of its topic instead | Findings by harm, then ask which to fix |
| Fix, improve, polish, redesign, or a complaint such as "the menu closes" | Find the cause, fix in the order of section 5 | Changed screens with proof |
| Add a screen or part | Copy the nearest finished screen: its parts, spacing, words | Every state of it working |
| A new product, or a page with no look yet | Section 4 | A brief and a yes, then one finished screen, then the rest |

A small change (one text, one color, one control that changes no data) needs no report: change it, look once, done. With the exact text or value given, open no file: change it, also in labels for screen readers and translations. A shared token, or a button that deletes, sends or pays, is not small.

**End each build with the decisions you took for them,** also when the code stands in the chat: a rule of the business (how long, how many, who may), what comes first, what an unknown value shows, what happens after the button. The 2 to 5 they might want otherwise, hardest to undo first, numbered, each with the option you did not take, so that "1b" is a full answer:
`1. A pause ends by itself after 3 months. b) They choose 1 to 3 months. c) It runs until they resume.`
No sizes or shades. A price, limit or contact that the code also uses stands once, in the settings or in a marked block at the top of the script, and the sentence that names it is filled from there.

They want something you advise against? Say why once and still give a version that works and is safe; if it is unlawful or locks people out, the nearest version that is allowed. Sound code is called sound.

## 3. Map

| When | Open |
| --- | --- |
| Audit of a running screen or a product, second opinion, a change about to be merged | `references/review.md` |
| No set look yet, a generic result, a reference or design file, options, a corrected look | `references/taste.md` |
| A screen is built or rearranged; overflow, clipping, jumps while loading, breaks between widths | `references/layout.md` |
| Type scale or font; text heavy, cut or uneven; numbers that jitter; font swap | `references/type.md` |
| Colors, contrast, tokens, themes, dark mode | `references/color.md` |
| Cards, buttons, icons, images, depth and corners that look off | `references/surfaces.md` |
| Anything on the web that moves, should move or stutters | `references/motion.md` |
| Drag, swipe, throw, pull, reorder | `references/gestures.md` |
| Product demo that plays by itself, Lottie or vector file, movement with the scroll | `references/product-motion.md` |
| Web screen on touch: cut off, covered by keyboard or bars, zoomed, stuck | `references/mobile.md` |
| Fetching and saving; empty, slow, wrong or blocked | `references/states.md` |
| People type, pick, tick, consent, upload, change settings or save | `references/forms.md` |
| Menu, tooltip, dialog, sheet, toast, command palette; delete, send, no way back | `references/overlays.md` |
| Signed-in screen: dashboard, admin, record, calendar, notifications, navigation | `references/app-screens.md` |
| Lists of records, tables (on a phone too), numbers, trends, charts, export | `references/data.md` |
| Join, log in, invite, set up, pay, leave, earn rewards | `references/flows.md` |
| Custom controls, icon buttons, status messages, shortcuts, any claim of being accessible | `references/accessibility.md` |
| Any other text in the interface | `references/words.md` |
| Public page that sells, explains or collects sign-ups; share image | `references/landing.md` |
| A fault that comes from React, Next.js, Tailwind, Base UI, Radix, shadcn or Motion, or a build in them | `references/stack-react.md` |
| Blade, ERB, Twig, Jinja, htmx, Turbo, Vue, Svelte, Astro | `references/stack-other.md` |
| Chat with an assistant or people, message box, streamed answer, suggestion by a model | `references/ai-chat.md` |
| Formatted text, selecting many items, canvas or board, resizing panels | `references/editor.md` |
| Expo, React Native, SwiftUI, Compose, Flutter, their motion included | `references/stack-native.md` |
| Last pass over what you built or restyled | `references/second-look.md` |

**Where this skill ends,** if the others are installed. `vibe-performance`: load time, slow clicks, typing or scrolling. `vibe-security`: who may see or do something. `vibe-copywriting`: words outside the product, alternative texts. `vibe-seo`: being found. `vibe-researcher`: what others say. `vibe-marketing`: offers and posts. What stutters, waiting, labels and errors stay here. A public page starts with the brief of `vibe-seo`, then the sentences, then the layout. Asked to check everything, start each that fits and give one list: every fault once, worst first.

## 4. New product or page

**A whole product from a short wish** ("make a platform for X"): the first answer is a brief, not code, also when you run without a chat.
1. About 10 lines: who uses it and where, the main job, the first screen, what is left out, what content is real.
2. Add 2 to 5 questions on what would change the product (money, trust and safety, the law, sign-in, the look), each with your suggested answer. **Stop there: no files and no project setup until a yes.**
3. "No questions" or "just build it" is the yes: mark your assumptions in the brief and go on.

**One page whose purpose and content are given**: state the direction in two lines and go on.

For both: choose the direction (`taste`), list the screens with their states (3 entries and 300,000), finish one screen with believable data, show it, build the rest from its parts.

## 5. Work in a project

- **Reuse first:** the component, token or text that already does this.
- **See it running** at phone and laptop width. On a live system stop before anything sends, pays, deletes or changes real data, and report that step as not tested.
- **Ask** only when the answer changes what you build and the code, screen or notes do not hold it: who it is for, the one thing people must be able to do, the look, a brand color that fails contrast, removing something people use. All at once, 1 to 4 questions, your recommendation first. Go on with what does not depend on it.
- **Order:** 1. tasks that fail, false information, lost work, people locked out; 2. missing states, keyboard, phone; 3. what leads the screen; 4. consistency; 5. depth, icons, motion.
- Delete before you add, and correct a shared part before its copies. Name faults outside the request, do not fix them unasked.

## 6. Check with your eyes and with the scripts

For work in files, not for an answer in chat. Run `node <folder of this file>/scripts/look.mjs`. They need Node 22 and Chrome, Edge or Chromium, and install nothing.

| Command | Use |
| --- | --- |
| `node scripts/look.mjs <url or file.html>` | After any visual change. Pictures at phone and laptop width, and checks: overflow, contrast, targets, focus, shift, motion, console |
| `node scripts/interrupt.mjs <url>` | After a change to a menu, dialog or accordion that moves: jumps, lost clicks, a blocked page |
| `node scripts/scan.mjs <changed files or folder>` | Source patterns that break later, in most web stacks |
| `node scripts/contrast.mjs "#777 on #fff"` | One color pair, also for an answer in chat: send it with the calls of section 1 |
| `node scripts/measure.mjs <url>` | The type, color and spacing a page really uses |

- Judge the pictures before the numbers: what leads, what is crowded, what looks unfinished. Fix, look again. For looks, two rounds, then report what is still weak.
- Feed the worst case: names long or missing, no rows, ten times more, a request that fails. Numbers, names, logos and quotes are real, or marked as missing.
- A clean run proves only its own rules, and exit code 2 means not checked.
- Pages behind a log-in: `--storage` or `--header`, see `--help`. Never type a secret into a command, and delete pictures of signed-in pages after the job.

**Done** means: the main task works with real, worst-case and no data, by keyboard, at 390 and 1440, in each theme; you saw every state you added; a fault that could come back has a check of a kind the project already uses, shown to fail on the old code. Report briefly: what changed for the person using it, pictures, the decisions of section 2, what you did not check.

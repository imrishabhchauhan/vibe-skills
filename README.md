# Vibe Skills

Seven skills for AI agents that build products. One command installs all of them. Each one has its own job, and they pass work to each other.

| Skill                                                                    | It helps with                                                                                                                                      | You say                                                                        |
| ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| [Vibe UI](https://github.com/imrishabhchauhan/vibe-ui)                   | App screens, forms, landing pages, phones, motion, accessibility, words on the screen                                                              | "The menu stutters when it opens." "The home page looks dated."                |
| [Vibe Performance](https://github.com/imrishabhchauhan/vibe-performance) | Slow pages and queries, growing cost, retries and queues, safe migrations, more users                                                              | "The page takes 6 seconds to open." "Will this hold for ten times more users?" |
| [Vibe Security](https://github.com/imrishabhchauhan/vibe-security)       | Who can open what, sign-in and staff, payments, servers and packages, leaked keys, a check before you go live, a plan for years                    | "Can other customers open this?" "What must we decide now for later?"          |
| [Vibe Copywriting](https://github.com/imrishabhchauhan/vibe-copywriting) | Sales pages, ads, emails, chat messages, video scripts, posters, articles, slides, posts                                                           | "Write the sales page." "This sounds like AI."                                 |
| [Vibe SEO](https://github.com/imrishabhchauhan/vibe-seo)                 | Google, Maps and AI answers: audits, lost visits, Search Console and Analytics numbers, articles, the best places to be listed, print and QR codes | "Why is our page not on Google?" "What do these numbers say?"                  |
| [Vibe Researcher](https://github.com/imrishabhchauhan/vibe-researcher)   | Any link with all its comments, what people say about a tool, comparisons, viral posts, three levels of depth                                      | "Read this post and tell me what is useful." "Is this tool good?"              |
| [Vibe Marketing](https://github.com/imrishabhchauhan/vibe-marketing)     | Posts from real work, content plans, offers and prices, free tools, groups, honest reading of post numbers                                         | "Plan my posts for this month." "People say it is too expensive."              |

They work in Claude Code, Codex and other agents that read the [Agent Skills](https://agentskills.io) format.

## Install

**The easy way.** Paste this into your AI agent (Claude Code, Codex, Cursor or another one that can run commands):

```text
Install the skills from https://github.com/imrishabhchauhan/vibe-skills for all my projects.
Then tell me in seven lines when each one starts.
```

**With one command.** `-g` means all your projects. Leave it out to install in the current project only.

```bash
npx skills add imrishabhchauhan/vibe-skills -g
```

**As a Claude Code plugin.** One plugin with all seven skills.

```bash
claude plugin install vibe-skills --marketplace imrishabhchauhan/vibe-skills
```

**In the Claude app, without a terminal.** Download `vibe-skills.zip` from the [latest release](https://github.com/imrishabhchauhan/vibe-skills/releases/latest). In Claude, open Plugins, then Add, then Upload plugin, and choose the file.

Start a new session after the install. The scripts need Node 22 or later.

Did you install one of the seven before? Remove the single one first, or the agent sees it twice.

<details>
<summary>Update, remove, and notes for agents</summary>

|                    | Update                                         | Remove                                                                                                                 |
| ------------------ | ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `npx skills`       | `npx skills update -g`                         | `npx skills remove vibe-ui vibe-performance vibe-security vibe-copywriting vibe-seo vibe-researcher vibe-marketing -g` |
| Claude Code plugin | `claude plugin update vibe-skills@vibe-family` | `claude plugin uninstall vibe-skills@vibe-family`                                                                      |
| Claude app         | Upload the new zip                             | Remove it in Plugins                                                                                                   |

If you are an agent that installs this for a user, run `npx -y skills add imrishabhchauhan/vibe-skills -g -y`. It asks no questions. Then check that seven folders with a `SKILL.md` are where the command says, and tell the user to start a new session.

</details>

You need only one? Each skill has its own project with its own install command. Use the links in the table.

## How they work together

- **One job, one owner.** Each skill names the six others and says where its own work ends. Where two touch the same thing, one decides. A check on every change looks for a missing name and for a sentence that stands in two skills.
- **A job with several sides starts several,** in an order that fits:

| Job                                   | Who does what, in this order                                                                                                                                                                                                      |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A new public page                     | Vibe SEO: what people search, the address, what the page must answer. Vibe Copywriting: the sentences. Vibe UI: the order, the look, the form. Vibe Performance: measures it when the look stands. Vibe SEO: reads the built page |
| An article                            | Vibe SEO: is it worth writing, and what must it answer. Vibe Copywriting: writes it                                                                                                                                               |
| "What should we build or write next?" | Vibe Researcher: what people ask for and complain about. Then the skill for the work: Vibe Copywriting, Vibe SEO or Vibe UI                                                                                                       |
| "Plan my posts for this month."       | Vibe Marketing: which real story, for whom, where, how many hours. Vibe Copywriting: the words                                                                                                                                    |
| Sign-in, payments, uploads            | Vibe Security: what is allowed and what a message may reveal. Vibe UI: the screens and their words. Vibe Copywriting: the emails and SMS                                                                                          |
| A new design for an old site          | Vibe UI: the look. Vibe SEO: which addresses, titles and texts must stay                                                                                                                                                          |
| "It is slow and ugly"                 | Vibe Performance: speed first. Vibe UI: the look                                                                                                                                                                                  |
| "Check everything before we go live"  | Each skill that fits. You get one list: each fault once, the worst first                                                                                                                                                          |

- **They also work alone.** If one of them is missing, the agent does that part with what it knows.
- **Your rules win.** Each skill reads your project's rules first, then your own file, for example `~/.vibe-ui/TASTE.md`, `~/.vibe-copywriting/VOICE.md`, `~/.vibe-seo/SITE.md`, `~/.vibe-researcher/SOURCES.md` or `~/.vibe-marketing/STORIES.md`.

We checked this on 24 December 2026 with Claude Opus 5.6 and the first five installed. We sent 86 plain requests, one run each, and named no skill:

| Requests                                                  | Result                                                                                                                                      |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| 74 that belong to one or two skills                       | The right skill started in 73. In 3 of them a second one joined, for example Vibe UI for "write the forgot password flow", which has a form |
| 12 that belong to none, such as "what does git rebase do" | No Vibe skill started                                                                                                                       |

The one that was missed: "My React app with Vite shows an empty preview when I share a link in WhatsApp."

Vibe Researcher came later that day. With six installed, 9 more requests gave 9 right results: it started on five and stayed out of four.

Vibe Marketing came on 25 December 2026. With all seven installed, 10 more requests gave 10 right results: a skill started on eight, the right one each time, and none on the two that need none.

Small models often do not start a skill by themselves. Call it by name there, for example `/vibe-ui`.

## Do they help?

A strong model already knows most of this. Each skill keeps only what models leave out or get wrong, and its project shows the measurement, also where it did not help: [Vibe UI](https://github.com/imrishabhchauhan/vibe-ui#does-it-help), [Vibe Performance](https://github.com/imrishabhchauhan/vibe-performance#does-it-help), [Vibe Security](https://github.com/imrishabhchauhan/vibe-security#does-it-help), [Vibe Copywriting](https://github.com/imrishabhchauhan/vibe-copywriting#does-it-help), [Vibe SEO](https://github.com/imrishabhchauhan/vibe-seo#does-it-help), [Vibe Researcher](https://github.com/imrishabhchauhan/vibe-researcher#does-it-help), [Vibe Marketing](https://github.com/imrishabhchauhan/vibe-marketing#does-it-help).

## Contributing

This project holds copies of the released skills. Changes to a skill go into its own project. Here you find only the package and the checks that all seven fit together.

```bash
npm install
npm run update   # copy the newest release of each skill
npm run check    # the copies are equal to the releases
npm test         # seven skills, each names the others, no sentence in two of them
```

## License

[MIT](LICENSE) © Rishabh Chauhan

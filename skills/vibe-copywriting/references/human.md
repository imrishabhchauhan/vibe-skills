---
name: human
owns: [signs of machine-written text, plain words, idioms, one name for one thing, sentence rhythm, a personal voice]
open_when: "a text sounds generated, stiff or generic, or it is long, personal or signed by a person (article, post, bio, letter)"
not_here: {fixed rules for instructions: simple-english, facts and gaps: core}
---
# Human

## Decide
1. **Whose voice is it?** A person: first person, their own words from the request, one view they hold. A company: "we" for what it does, "you" for the reader.
2. **Is there a sample of their writing?** Read it before you write. Copy sentence length, warmth and favorite words, not their mistakes.
3. **Who reads it in a second language?** Many of your readers do. Then the idiom list below is a hard limit.

## Traps
**Patterns that say "a machine wrote this".** Current models have dropped the old hype words. These are left:

| Pattern | Example | Write |
|---|---|---|
| Contrast for effect | "Finding the office was easy. Filling it was hard." | The second half, with its fact |
| Stacked fragments | "No forms. No waiting." "Your street. Your rules." | One full sentence |
| Reveal | "The result?" "What solved it was simple:" | The result |
| Wise last line | "And that made all the difference." | Nothing. Stop one line earlier |
| Mirror pair | "Some people save. Others spend." | Who they are and what hurts |
| Surprise that nobody told you | "It turns out", "I did not expect" | The fact, or ask the person |
| Tail | ", so you can relax", ", making it easy" | A full stop |
| Threes everywhere | "fast, simple and secure" | The one that matters, with a number |
| Label and colon on every bullet | "Quality: we ..." | Normal sentences, or a real table |
| Question as an opener | "Is your inbox full again?" | The answer |

- One of them can be fine. Three in one text: write it again from the brief. Patching leaves the same rhythm.
- **A second name for the same thing.** To avoid repeating a word, drafts write app, tool, platform, solution. The reader looks for four things. Choose one name and repeat it.
- **Idioms that feel plain to a native reader:** "at a glance", "get on with your day", "stretch their legs", "half the question", "alongside a busy life", "from start to finish". Say the thing.
- **Careful to death.** Facts in a row without a person in them are as lifeless as a slogan. Keep the scene, the reason and the one line somebody would repeat to a friend.
- Detail is what makes text human, and invented detail is what makes it false. Take the exact one from the request: the hour, the street, the weight in kilos.

## Defaults
- Up to 15 words in most sentences, 20 at most. Put a short one next to a longer one.
- Common words, active voice, digits with their noun: "3 visits", not "3".
- Cut: very, really, truly, simply, just, in order to, of course.
- No long dash as a pause. Use a full stop, a comma or a colon.
- In a personal post, a claim about a feeling or a thought comes from the person.

## Prove
- `node scripts/copy-check.mjs FILE` lists these patterns with line numbers. It finds the form, not the quality: read each hit and decide.
- Underline every name for the product, the reader and the action. More than one name each fails.
- Take out the last sentence of each paragraph. If nothing is lost, it stays out.

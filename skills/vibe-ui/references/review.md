---
name: review
owns: [audit method, what counts as a finding, evidence levels, severity, review of a change, limits on a report, report format, fresh reader test]
open_when: "the user wants an audit, a review, a second opinion or a list of problems, or a change is about to be merged"
not_here: {comparing design variants: taste, worst-case data: states, WCAG failure or advice: accessibility}
---
# Review

## Decide
1. **What is under review?** A screen: judge what a person meets. A change: judge only what it does to the screen. One complaint: find its cause and report that one, without a wider audit.
2. **Look before you read.** Open the screen, take the pictures at 390 and 1440, do the main task once, and write down what you notice. Then run the scripts, then open the code. In the other order you look only for what the script found.
3. **Name the main task** and walk it with the keyboard, on a phone width, and with worst-case data. Most serious faults sit on this path, not on the first view.
4. **Keep a finding only if you can fill in all three:** who is hurt and what they cannot do, what shows it, and what to change. If one is missing it is a question or a preference; label it so.
5. **Group by cause.** Twenty small gray labels from one token are one finding with one fix.
6. **Rank by harm, not by how easy it was to find:**

| Level | Means |
| --- | --- |
| 1 | A task fails, work or data is lost, the screen says something false, or a group of people is locked out |
| 2 | Many people slow down, hesitate or pick the wrong thing |
| 3 | Craft: uneven, inconsistent, rough |

7. **"No change needed" is a full result.** Say what you checked and stop. Do not fill a list to look thorough.

## Traps
- A consistent choice you would not make is not a fault. Look for the reason first: project file, comments, the same pattern on other screens. But a fault repeated on every screen is still a fault.
- A script hit is a lead. Confirm it on the screen before you report it, and drop it if a person would not notice or be stopped.
- Scripts do not see a wrong order, a misleading word, a missing state, a number that disagrees with its list, or a screen with no clear first thing. Those are usually the best findings.
- One picture shows one state at one width. It does not prove behavior, and it does not name a font.
- Reviewing a change:
  - Read the removed lines too. A deleted `aria-` attribute, handler, `min-width: 0` or error branch leaves no trace in the new code.
  - `git diff HEAD` leaves out untracked files. Check `git status`.
  - Follow a changed shared component or token to the other screens that use it.
  - Mark each finding: introduced here, broken again, or already there. Already there goes in its own short list.
- Praise that names nothing is noise. Name what works only when a fix could destroy it.
- Two fixes failed the same check: write down the assumption they share and test that before a third.

## Defaults
**Evidence**, strongest first. Write the level with each finding, and claim no more than it shows:
seen in the running app, measured by a script, read in the code (`file:line`), inferred.

**Limit:** at most 10 findings, plus one line that counts the rest. For a small screen 3 to 5 is normal.

**One finding:**
```
### 1. The keyboard hides Save on a phone (level 1, seen at 390)
Anyone who edits an order on a phone cannot save without closing the keyboard.
Where: src/orders/EditDialog.tsx:88
Fix: move the action bar into the scrolling part, or let it follow the keyboard.
Check: focus the last field at 390 by 844. Save is visible.
```
**The report:**
1. The answer in one or two sentences: is it ready, and what matters most.
2. Findings, by level.
3. What to keep, only if a fix could break it.
4. What you did not check, and why: states you could not reach, no real phone, no screen reader.
5. For an audit: ask which findings to fix. Do not start.

## Prove
- **Before and after:** the same screen, data, width and theme, side by side. Fail: the after picture shows a different state.
- **The check catches the old version.** Run it on the code before the fix. A check that passes on both proves nothing.
- **Fresh reader:** give someone, or a fresh agent, only the picture. Ask what this is, what the first thing to do is, and what looks wrong. Do not tell them your findings. Fail: they miss the main action, or find a level 1 or 2 fault that is not in your list.
- Open every `file:line` you cite. Fail: the line does not show what you say.

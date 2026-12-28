---
name: forms
owns: [field order, which control, required marks, hints and placeholders, validation timing, error placement, autofill and keyboards, smart defaults, settings pages, save bars, unsaved changes, multi-step forms, uploads]
open_when: "people type, pick, tick, consent, upload, change settings or save"
not_here: {error wording: words, log-in and codes: flows, dialog or page: overlays, keyboard covering fields: mobile, labels and error links in code: accessibility, honest saving: states}
---
# Forms
## Decide
1. For each field, name who uses the answer and when. Derive it (time zone, currency), ask later, or drop it. Do not ask twice in one process (WCAG 3.3.7).
2. Sensitive questions come late.
3. Match the control to the answer.

| Answer | Control |
| --- | --- |
| On or off, applies at once | Switch |
| On or off, saved with the form | Checkbox |
| 2 to 4 fixed options | All visible: radios, segments, or cards if each needs a line |
| About 5 to 12 options | Select |
| More, or names people know | Combobox with search |
| Records without a limit | Search on the server, recent ones first |
| Nearby date | Calendar plus typing |
| Known date (birth, expiry) | Typed day, month, year |
| Code made of digits | Text with `inputmode="numeric"` |
| Many from a long list | Searchable checklist with a selected count. Two lists side by side only on wide screens, when the chosen set needs its own review or order |

4. Use steps only for a real order, a branch, or more than about 12 fields. The first step saves something useful.
5. One saving model per page: each control saves itself (independent, low risk), or a save bar (linked or risky values). If both appear, mark which is which.
6. Validation time: on submit. After the first error, check that field on each change and clear the message once it is right. Exceptions: counters, new-password rules, name availability. Nothing turns red during a first answer.

## Traps
- Enter activates the first submit button in the markup, and a `<button>` without `type` is a submit button. A "Remove row" button above Save deletes a row. A disabled first submit button blocks Enter. With two text fields and no submit button, Enter does nothing.
- A double click is two clicks. After Remove the list moves up, so the second one removes the next row; after Add the second one submits the emptied form and shows an error. Once a row was added or removed, ignore clicks on these buttons for about 400 ms.
- Keep Save enabled until a request starts. One that waits for a valid form hides what is missing.
- `type="number"`: the wheel changes a focused value in Chromium, and "1e" reads as empty. Use it only for amounts people step up and down.
- `maxlength` cuts a pasted value without telling anyone. Let the text run over, show the count and flag it.
- Clean input instead of refusing it: trim, drop spaces and dashes from phone, card and code. If a field does filter keys, say why at that moment. Names need accents, apostrophes, hyphens, digits and single words.
- Disabled fields, and those in a disabled `fieldset` (except inside its first `legend`), are missing from `FormData`. Read values before locking the form. `readonly` does nothing on select, checkbox and radio.
- A select whose stored value is no longer an option shows blank or the first option, and saves that. Add the old value, marked as retired.
- A background refetch that resets the form wipes typing. Load server values once per record or version.
- Enter that confirms Chinese, Japanese or Korean input also fires `keydown`. Ignore it when `event.isComposing` or `keyCode === 229`.
- `<input type="date">` shows the browser's date order, not the app's. Print no other format beside it.
- `beforeunload` is unreliable on phones, needs a prior tap, shows only browser text, and misses in-app navigation. Add it only while there are changes, add a router guard, and store a draft on `visibilitychange`: for this user only, with an end date, never passwords, codes or card data.
- Changed means different from the loaded value, not touched. Typing a value back clears the save bar.
- File `accept` is a hint, so check type and size in code and on the server. Picking the same file again fires `cancel`, not `change`: clear the input after a failure.

## Defaults
- **Labels** sit above the field and stay visible. Format help sits under the label, not in the placeholder. A placeholder is optional and shows only a shape, as in `name@example.com`. An example that could pass for a filled value (a name, a city, an amount) starts with "e.g." or goes. Empty select: "Select".
- **Required:** show it before submit. Red `*` after the label plus one legend line. If nearly all are required, mark the few optional ones.
- **Columns:** one. Pair only parts of one answer (city and postcode). More only for dense staff entry on wide screens. Field width hints at answer length.
- **Preselect** only what is likely, visible, cheap and reversible. Never consent, paid extras or a destructive choice.
- **Marketing consent** apart from the terms: who writes, what, how often, how to stop.
- **Errors** go under the field and keep the input. One screen: focus the first wrong field. Longer: a focused summary at the top that links to each field. Map server errors to their fields too.
- **Save bar:** appears on the first change with "Unsaved changes", Discard and Save, and stays in view.
- **After sending**, replace a one-time form with the result. A full form under it invites a second send.

### Settings
- Group by what people want to change. One row per setting, control at its end, unit inside the input.
- Say who it affects: me, this workspace, everyone.
- Guard lockouts: an IP list shows whether your address is in it; a sign-in rule names who it would block. A secret key is shown once, with Copy, scope and expiry.
- Deleting and transferring: own block at the end.

### Steps
- Name each step. Browser Back goes to the previous step, answers kept. Check each step before moving on. The button names the next step.
- Keep each step on the server so another device can continue. End with a review where each Change link returns to the review. When a branch changes the count, show names, not "3 of 5".

### Uploads
- State types, size and count before picking. The drop area is also a button.
- Each file has its own progress (`XMLHttpRequest.upload` events), Cancel and Retry. One bad file does not reject the rest. A form error keeps finished uploads.
- **Import from a spreadsheet:** upload, match columns, preview, then write. Check every row first and return the bad ones as a file with row and reason. Say what happens to existing records and which field decides. Spreadsheets often damage leading zeros and dates: show them in the preview.

## Prove
- Press Enter in the first and last one-line field. Fail: anything but Save runs, or nothing happens. In an open list, Enter picks the item.
- Submit empty, then with three errors. Fail: lost text, focus left on the button, an error off screen.
- Paste ` +353 85-123 4567 `, `O'Brien-Ó Súilleabháin`, and text over the limit. Fail: refused or cut without a word.
- Change a value, then use Back, reload, and a link inside the app. Fail: work gone with no warning or draft.
- Fail the network on submit, fix it, send again. Fail: empty fields or two records.
- Search: `<button` without `type` in a form, `type="number"`, `maxlength`, a Save button disabled by form validity, validation on blur.

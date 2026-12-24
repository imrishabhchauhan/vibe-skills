---
name: states
owns: [loading, skeleton or spinner, empty, error, partial data, offline, no permission, stale data, optimistic updates, honest saving, success, worst-case data]
open_when: "a screen fetches or saves, or can be empty, slow, wrong or blocked"
not_here: {zero and missing values: data, field errors and drafts: forms, toasts and dialogs: overlays, wording: words, answers that stream in: ai-chat, space kept free: layout, live regions: accessibility}
---
# States
## Decide
1. List states from the code's own branches (data hook, role, plan, flag), then name the missing ones. Usual gaps: filtered to nothing, partial, refresh failed, no permission, outcome unknown, edited by someone else.
2. Pick the wait signal. One per region; a skeleton, a spinner and a top bar for one wait is three.

| Wait | Show |
| --- | --- |
| First load, layout known | Skeleton in the shape of the page or region |
| Refresh, sort, filter, next page | Old content stays, small pending mark near the control |
| Button or switch action | Spinner inside the control, which keeps its size and its name for screen readers: a spinner that adds to or replaces the label moves the next button under the pointer. Reserve the space, or hide the label but let it hold the width |
| Result shape unknown (search, processing) | Spinner plus a line naming the work |
| Over 10 seconds | Real progress or named steps, Cancel, and "you can leave" if true |

3. Pick the empty type. They need different text and actions.

| Empty because | Show |
| --- | --- |
| First use | What will appear and one action, only if this person may do it |
| Filters match nothing | The active filters and "Clear filters"; toolbar stays |
| All done | Say so; no call to action |
| No access | Who can give access; do not call it empty |
| Request failed | The error state, never the empty state |

4. Update before the server answers only when the action is reversible, rarely refused, and the client knows the result (star, reorder, archive). Payments, sending, permissions and permanent deletes wait.
5. Keep an error as small as the part that failed. The rest of the page stays, with Retry beside the failed part.

## Traps
- `catch { return [] }` and `data ?? []` turn an outage into "No invoices yet". Test for error before empty.
- Empty means the request succeeded and returned zero rows. "Not loading and no rows" is also true before the first request starts, so the empty state flashes.
- A failed refresh with data on screen keeps the data and says "Could not refresh, showing 10:42". Do not swap the page for an error. After a 401 or 403, or a change of account or workspace, hide the old data at once.
- Say "Saved" only after the server confirms the write. A click or a local queue is "Saving" or "Saved on this device". Not saved needs its own visible state with Retry.
- A write that times out has an unknown outcome. Check or resend with the same idempotency key; do not say it failed. Disabling the button does not stop a second tab or a network retry.
- Optimistic value flips back: a refetch that began before the change lands after it. Cancel running reads first, refetch when the write settles, and undo only the failed change, not a snapshot that also wipes later edits.
- Slow old answers replace new ones in search and filters. Debounce does not fix it. Abort the older request or ignore any answer whose key is not the current one.
- `navigator.onLine` can be true with no internet and false with it. Use it as a hint; trust failed requests.
- An expired session during a save should ask for log-in in place and then repeat the save, only for the same user and workspace. A redirect loses the work.
- Two people edit one record: without a version check the last save wins silently. On conflict, keep the person's text and show what changed.
- Hide what a role can never use. Show as unavailable, with the reason, what the person could get. If a record's existence is private, "not found" and "no access" look the same.
- Skeleton: render the real component in a loading mode so it cannot drift from the content. Row count comes from the page size or the last visit. No skeleton for a part that may not exist.
- Parts that arrive together share one loading boundary. A skeleton followed by a second skeleton reads as two loads.
- A loading sign that waits for a timer also needs that timer cleared when the request **fails**. Otherwise a fast error shows for a moment, then "Loading" covers it and stays for good.
- A spinner inside a button that fades when disabled is invisible. Keep the pending button at full strength.
- Show data age only when the data is not live and its age can change a decision, or after a failed refresh. Otherwise the timestamp is noise.

## Defaults
- The control reacts at once. Region spinners and skeletons wait about 300 ms, then stay at least 300 ms, so fast answers do not flash.
- Button spinner: 16 to 20 px, 3:1 against the button.
- Success is the visible result: the new row, the changed value. Add a message only when the result is off screen. A finished flow ends with what happened, its reference number and the next step.
- Work longer than about a minute: confirm receipt at once, let the person leave, tell them when it ends.

### Worst-case data
Feed it at the data boundary behind a development-only `?data=worst`, never by editing markup. Use believable values or the schema limit; "no limit found" is a finding. Spread them over the first rows:

| Field | Values |
| --- | --- |
| Name | `Jo`; `Aleksandra Wiśniewska-Kowalczyk`; `Đặng Thị Ngọc Hân`; one that starts with an emoji; missing |
| Unbreakable text | `bartholomew.fitzgerald@northwind-industries-holdings.example.com`; a 30-letter label; a long file name |
| Number | 0, 1, 1284, -42.5, 142%, null |
| List | 0, 1, page size plus 1, ten times normal, two items with the same name |
| Other | Image that 404s, 12 tags, every status at once, future date, text holding `<b>` |

## Prove
- For each request: hold it open, fail it, return zero rows, return 403, also after a first good load. Look again a second after the failure. Fail: blank area, endless spinner, or empty text on a failed request.
- Hold loading open to inspect it. A timed delay hides the state you want to see.
- Delay the answer for "ab", then type "abc". Fail: results for "ab" stay.
- Slow network, press the action twice, reload during the save. Fail: two records, or "Saved" with nothing stored.
- Search the code: `catch` returning an empty list, `?? []` feeding an empty state, "Saved" set before the awaited call.

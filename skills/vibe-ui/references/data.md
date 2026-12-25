---
name: data
owns: [table or cards, columns, row height, actions in a row, sorting, filtering, paging, selection and bulk actions, export, chart choice, axes, meaning of zero missing and future values, comparisons and totals, tables on phones]
open_when: "lists of records, tables (on a phone too), numbers, trends, charts, export"
not_here: {which numbers deserve a tile: app-screens, loading and empty: states, sticky and overflow: layout, digit style and truncation: type, status colors: color, status chips and rows that open: second-look, date and number formats: words}
---
# Data
## Decide
1. **Table** when the list can pass about 50 rows, or people compare fields. **Cards** for a small fixed set, or when a picture is how people recognize the item.
2. **Paging.** Numbered pages with a total: find, compare, return, bulk work. "Load more": browsing newest first. Endless scroll: only feeds and logs where position and footer do not matter. Drawing only visible rows breaks the browser's Find and printing, so offer search and export.
3. **Where the work happens.** If the server pages, the server also searches, sorts and counts. A client sort orders one page and looks correct.
4. **Keep the view in the URL** from the first version: search, filters, sort, page. Reload, Back and a shared link then show the same rows. Replace the history entry while typing, push it for a chosen filter. While new rows load, the old ones stay in place, dimmed; on the first load the header and gray rows of the page size hold the height.
5. **Chart or not.** One number is text. Exact values are a table. A chart answers a question that you can write down. An average hides two groups: use a histogram. More than about 5 lines: highlight one, gray the rest. Two units: two charts, not two y axes.
6. Keep these values apart in the data, not only on screen:

| Value | Show |
| --- | --- |
| Measured zero | `0` |
| Unknown or not recorded | A dash with "Not recorded" for screen readers; a gap in a line |
| Does not apply | Empty or "n/a"; out of averages |
| Future | No mark, but the axis still spans the whole chosen period |
| Period still running | Lighter or dashed, "so far", compared with the same days of the last period |
| Hidden by role or small group | Say it is hidden |
| Failed to load | An error, not a dash |

## Traps
### Numbers
- `Number(null)` and `Number("")` are 0, and `value || "-"` hides a real 0. Test for null.
- Grouping by day drops days with no rows, and the line runs straight across. Build the full list of periods: 0 for counts, null for measurements. Leave "connect gaps" options off.
- Add rates by their parts: total passed over total taken, never the average of row percentages. Unique people per day do not add up to unique people per month.
- Change from 0 is "new", not a percentage. Between two percentages use points: 40% to 50% is +10 points. With tiny bases show the raw counts. Up is not always good (cost, wait time), so set the color per metric.
- Rounded parts can add to 99 or 101. Show a small nonzero share as "<1%".
- "Today" needs a named time zone, one for tiles, tables and exports. `new Date("2026-03-01")` is midnight UTC, which is 28 February in the Americas. Keep date-only values as plain dates.

### Tables
- Sorting by a column with ties needs a unique second key, or rows repeat and vanish between pages.
- PostgreSQL puts nulls first in descending order, so "highest amount" opens with blanks. Ask for `NULLS LAST` both ways.
- `aria-sort` goes on the sorted header only, with a real button inside each sortable header. Sort only columns where order answers something.
- A new filter or search goes to page 1. Deleting the last row of the last page goes back one page.
- Shift + click on a checkbox selects the range from the last one. The count and Clear stay in view.
- The header checkbox selects this page. Offer "Select all 1,284 matching" as a second step, and send the filter to the server, not the ids. Before a delete the server compares the count that the person confirmed, and asks again if it differs. Report partial results ("47 archived, 3 failed") and keep the failed rows selected.
- The bulk bar covers the toolbar in place; it must not push rows down under the pointer.
- Live data must not reorder rows under the pointer. Show "3 new" and apply it on click.
- Sticky header cells lose their borders under `border-collapse: collapse`. Use `separate` with zero spacing.

### Charts
- Bars start at zero. A line may start higher if the axis says so.
- Most smooth curves draw peaks and dips that are not in the data. Use straight or monotone lines.
- Tie a series color to its name, not its position, or filtering recolors the rest.
- Values shown only on hover do not exist on touch or keyboard. Label the key points and offer the table.

### Export
- It follows the current filter and sort, covers all pages, and says how many rows.
- Cells that start with `=`, `+`, `-`, `@`, tab or a line break can run as formulas. Neutralize text from users.
- Excel needs a byte order mark to read UTF-8 CSV, drops leading zeros and cuts numbers past 15 digits. Offer a real spreadsheet file for ids and phone numbers.

## Defaults
- **Rows:** one line 40 to 44 px; two lines with an avatar 52 to 60; compact 32 to 36 as an option. Thin dividers. Zebra only for wide number tables, in place of dividers.
- **Columns:** the name first, numbers at the end edge with equal decimals, unit in the header. A column that is the same in every row becomes a filter or a header line.
- **Links:** the name column may stay in text color, since its place and weight mark it; underline on hover. Any other linked value in a row or fact list takes the link color. One treatment per product.
- **Actions:** the row opens the record. One frequent action may be a small visible button. The rest sit in a menu button that is always visible, not on hover only. Colored text is for links, not actions.
- **Toolbar:** search, then 3 or 4 filters as "Status: Active", then Reset, with the count; export and Add at the end. A second row only when one is full. Rare filters go in a panel with a count of active ones.
- **Column choice and density** are saved per person.
- **Phone:** never lose data. First ask what is done there. One job on a list (pack, deliver, approve): a view of its own beside the desktop table, already filtered to open work, oldest first. The card shows what the hands need (item lines with quantity, the note as a warning), then one full-width button that finishes the job, with Undo. Fields for the office are one tap away, phone and email are links. Two people on one list: show who took it; the server refuses the second. Finding one record: each row becomes a stacked block with name, two key fields, status and menu, the rest one tap away. Comparing across rows: keep the table, scroll sideways, pin the first column. The project's rule wins.

## Prove
- Add up the visible rows and compare with the total, the tile and the export. Fail: any difference without a stated reason.
- Seed a zero, a null, a missing day and a half-finished month. Fail: any two look the same.
- Sort by a column with ties, page to the end, count unique ids. Fail: fewer than the total.
- Set the device to a zone west of UTC and open a date-only field. Fail: one day early.
- Select all, act, and check the affected count on the server.
- Open the export in a spreadsheet: accents, leading zeros, a cell that starts with `=`.

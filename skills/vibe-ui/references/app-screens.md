---
name: app-screens
owns: [app shell, sidebar, global header, current place, tabs, page headers, breadcrumbs, dashboards, KPI tiles, record pages, inline editing, density of content, calendars, dots and counts on navigation, connected screens, phone form of work screens]
open_when: "a signed-in screen: dashboard, admin page, record page, calendar, notifications, the navigation around them, or people cannot find something"
not_here: {tables and charts: data, what a number means: data, gutters and breakpoints: layout, text sizes: type, menus and command palette: overlays, first run: flows, page motion: motion, safe areas: mobile}
---
# App screens
## Decide
1. Write the 3 to 5 questions a person opens this screen to answer, in order. An element that answers none goes. A question with no element means the screen is not finished. Ask the owner when the order is a guess.
2. Let the main job shape the first screen. A row of tiles above a chart above a table is right for few of them.

| Job | First thing on screen |
| --- | --- |
| Work a queue | The queue, most urgent first, with the action in place |
| Watch something live | What is wrong now, how long it has been wrong, then the healthy rest |
| Find out why | One measure over time, with breakdowns and filters that change it |
| Track a goal | Actual against target, and where it will end at this pace |
| Set things up | The list of things with their state, and search |

3. A number earns a tile when the person would act differently if it doubled. A performance figure needs a comparison with its period. A work count ("7 waiting") stands alone.
4. Navigation follows the person's goals, not teams or database tables. Up to about 5 destinations fit a top bar; more need a sidebar. Past about 9 top items, move siblings into tabs inside one module.
5. Tabs when people need one part at a time. One page with headings when they compare parts, print, or search the page.
6. Edit in place for single independent facts. Use a form when fields depend on each other or need one save.

## Traps
- "People cannot find X": first ask where they looked and what they called it. Put it there, under that name, and in search. A second entry point or a tooltip on the old place is the last choice.
- The active navigation item must differ from the hover look. Gray on gray fails. Use two signals (fill plus weight, icon or marker) and `aria-current="page"`.
- Match the current item on the path segment, so `/invoices/42` keeps Invoices active and `/` is not active everywhere.
- A rail that opens with `:focus-within` stays open after a mouse click. Use `:has(:focus-visible)`. Give touch a button.
- A tile and the list behind it must use the same query, filters and time zone. A tile that says 12 and opens a list of 11 ends trust in both.
- A workspace or period control at page level must change everything under it. Label any part that ignores it.
- The global header holds only what works on every page: search, workspace, notifications, account, and a Create that works anywhere. Actions for this page go in the page header.
- Show each fact once. Count and percentage, tile and banner, dot color and chip for the same fact are repeats.
- Coming back from a record must restore filters, page, scroll and the row. A plain link to the list loses them.
- An old link to an archived or merged record should show the record's state and a way on, not "not found".
- Pencils that appear on hover do not exist on touch. Show them there and on keyboard focus. A fact that cannot change has no pencil, not a disabled one.
- In-place edit needs a decided blur: save plain text, never risky values. Enter saves, Esc restores, and the value stays marked until the server confirms.
- Calendars: say whose time zone the hours are in when viewer and event differ. Events cross midnight, and clock-change days usually have 23 or 25 hours. Week start follows the locale.

## Defaults
- **Shell:** sidebar 240 to 280 px with labels showing. An icon rail (56 to 72 px, tooltips) is the person's choice, or for tools used all day on narrow screens. Header 48 to 64 px, sticky. Account in one place only.
- **Page header:** title, status if it has one, one main action at the end. Add a description only for a rule people need. Breadcrumbs only below a list; they name the parent.
- **Tabs:** labels with counts where the list size matters. The chosen tab lives in the URL. On a phone they scroll sideways with the next one partly visible.
- **Dots and counts:** a count only where it asks for action; a small dot for news, on the trigger and on the exact item, cleared when that item is opened. Red only for urgent.
- **Tiles:** 3 to 6 of equal height: label, value, comparison with period. One visual form across the row, so sparklines on all or none, and only if the shape changes a decision. The whole tile opens the list it counts.
- **Focal point:** one element leads the screen. Equal boxes in equal sizes say that nothing matters most.
- **Density:** remove boxes, borders and repeated labels before you shrink text. Offer compact and comfortable rows in tools used all day.
- **Record page:** name and status, then the facts used most, linked records as links, then tabs for lists. Two or three visible actions, the rest in More with the destructive one last. Created and changed details come last. Offer previous and next when people work through a set.
- **Print:** what ends on paper (invoice, timetable, attendance sheet) gets a print style without navigation, with rows that do not split across pages.
- **Phone:** bottom bar for 3 to 5 daily destinations, the rest behind Menu. Order blocks by the questions in step 1, not by desktop columns. Two tiles per row only if the longest number fits. A calendar opens on a day or agenda. A number, status or main action may change form or move one tap away, never disappear.

### Connected screens
A changed status, label, number or permission usually shows elsewhere. Check its partners: list, record, tile, filter option, search result, export, email or notification, print, the phone view, and each role. Open what this screen opens (dialogs, menus, detail pages) before you call it done, and name the ones you did not open.

**Built for a million users and twenty years.** Try each screen with 3 entries and with 300,000, a name of 60 letters, five roles, thirty menu entries, text a third longer. Search, filters and pages come from the server from the start, or the code says at which number they must move. People learn the place of the main action, its word and the address once: they stay when the look changes. Colors, spacing and texts live in one place, so that a new look is a change of values.

## Prove
- Show the screen for 5 seconds to a fresh reader, or a fresh model with only the picture. Ask what it is for, the main number, and what to do next. Fail: any wrong answer.
- Click each tile. Fail: the list count differs from the tile.
- Open a filtered list, page 3, open a record, press Back. Fail: filters, page or scroll lost.
- Reload with the sidebar collapsed and a tab chosen. Fail: a flash or a reset.
- List every number, status and action at 1440 px and at 390 px. Fail: something is missing on the phone.
- Tab to every inline edit and header control. Fail: one appears only on hover.

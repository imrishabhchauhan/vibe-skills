---
name: offline
owns: [QR codes, flyers and posters, signs and vehicles, packaging, radio and print ads, trade fairs, talks and school visits, sponsoring, word of mouth, printed addresses, measuring offline work, offline SEO]
open_when: "something printed, said or shown in the real world should bring people to the site or make the name known: QR code, flyer, sign, package, radio, fair, talk, school visit, sponsoring"
not_here: {Maps and reviews: local, links from sponsors: links, how Analytics sorts visits: metrics}
---
# Offline work that search can feel

## Decide
**What can offline do for search?** It makes people search the name, visit, write reviews, and it makes others report. It does not lift a rank directly: Google took its sentence about famous places "in the offline world" out of the help for Maps in 2025. Now it names links and reviews there. We found no good study on small firms. For big US brands 10% more TV brought about 1 to 2% more searches for the name. So promise nothing, and measure.

**Many people do not scan or type, they search the name.** So before anything is printed:
1. Can five people spell the name after hearing it once? Does the search for it show you?
2. Is there a page with exactly the words of the poster, talk or offer, online **before** the first poster hangs?
3. Is the name the same on sign, car, bill, profile and site?

| Kind | Costs nothing | With a small budget | Count |
|---|---|---|---|
| Shop, restaurant | Name and address at the door, code for the menu or stock, review link on the receipt | Codes on tables and bags, club or street festival | Directions, calls, coupon |
| Trade | Car and work clothes with name and short address; Google review link for every customer after the job | Board at the building site, letters to chosen streets | Calls, "how did you find us?" |
| Practice, office | Leaflet with address of the page, as far as the profession allows | Public talk with the local paper | Bookings |
| School or course provider that visits schools and colleges | One page for each visit, named as in the talk, short address on the last slide; the college names you exactly on its event page | Handout with a code for each college | Visits and sign-ups for each college |
| Software company at a fair | Page for the fair before it opens, entry in the exhibitor list, talk | Code for the demo on the stand | Demos for each fair |
| Shop without a store | Card in the parcel | Market stall, cards in parcels of others | Coupon |

## Traps
- **`utm_medium=banner` for a poster counts as online ads (Display) in GA4.** Words with `mobile`, or that end in `push`, count as push messages. `qr`, `print`, `flyer` have no channel and end in "Unassigned": take one of them all the same, and make a channel group "Offline" (Admin, Channel groups). A campaign name with `shop` at its start can land in Organic Shopping.
- **A free "dynamic" QR service** can end, limit the scans or show its own page first. Google switched unused goo.gl links off in 2025. Print an address on **your** domain and redirect it there yourself.
- **301 on a printed address:** browsers may keep it, and a later change of the goal does not reach everybody. Take 302.
- **Reviews on the spot:** no coffee, discount or draw for one, no staff who wait until it is written. A sign or a receipt with the link is fine, for all customers. In India a link in an SMS must be whitelisted with the operator first, else the message is blocked.
- Sponsoring for a link is a paid link: `rel="sponsored"`. The gain is the name in front of people.
- The profile in Maps takes one name in one script, also when the sign has two, and no slogan. Numbers for measuring calls belong on paper only, one main number in all profiles.
- Children: no codes that follow a single pupil. Count by school.
- Search Console knows countries, no cities. To see a town: Google Trends for a well-known name, calls and directions in the Business Profile, a code or address for each town.
- "Direct" in Analytics is no measure of posters. It holds much that merely lost its source.

## Defaults
**The printed address:** `https://example.com/f1`, small letters, no more than about 25 characters. The server answers **302** to `/spring-course?utm_source=flyer-school&utm_medium=print&utm_campaign=2027-spring`. One address for each place or medium. Print it readable beside the code.

**The code:** dark on light · an empty border of 4 squares on all sides · up to 42 characters stay at 29 x 29 squares with correction M, only 24 with H · width at least a tenth of the distance to the reader (a rule of thumb: 3 metres, 30 cm) · nothing over it · on packs for the till the GS1 rules count, and the barcode stays.

**Before the print order:** `node S/link-check.mjs --print https://example.com/f1`, then a proof in the real size on the real material, two phones, the real distance and light, and a look at GA4 Realtime: does the source arrive? Put every printed address in a list and open all of them twice a year.

**On the radio or on stage:** one address of two words that nobody can misspell, twice, or better: "search for <name>".

**Did it work?** Ask everybody "How did you find us?" with a fixed list: the only way that also catches talk. For a campaign compare with a similar town, or weeks, without it:
`ratio = (during ÷ before) here ÷ (during ÷ before) there`, and chance alone moves it between `ratio ÷ e^d` and `ratio x e^d`, with `d = 2 x √(1/a + 1/b + 1/c + 1/d)` of the four counts. Here 100 to 130, there 100 to 105: 1.24, so +24%, but anything from -16% to +82% fits. Not proven. Did both towns move alike in the months before?

## Prove
- `link-check --print` shows no fault for any printed address.
- A test scan stands in Analytics with source, medium and campaign.
- The page of the campaign was online, and could be found by its name, before the print.
- The report says "proven", "likely" or "nobody can tell", with the counts.

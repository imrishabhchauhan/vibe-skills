---
name: pictures
owns: [words on posters, banners, social pictures, infographics, carousels, text for an image tool, alt text]
open_when: "words stand on a picture: poster, banner, social picture, carousel, infographic, certificate, text that an image tool must draw, or the alternative text of a picture"
not_here: {brochures and leaflets: print, words on an ad picture and its limits: ads, video screens and thumbnails: video-scripts}
---
# Pictures

A picture gets one look. If the reader must stop to read, it is an article.

## Decide
1. **From how far and how long?** A wall poster: 5 meters, 3 seconds, on the way to something else. A phone picture: 300 px wide, 1 second.
2. **Which three facts make somebody come?** Usually what, when, where. They are large. The rest is small, in one or two lines at the bottom, and explanations go.
3. **What does the picture already say?** The words say the other thing.

## Traps
- **Sentences on the wall.** Asked for a poster, drafts write 90 to 100 words: three steps, a welcome, a paragraph for newcomers. Each fact in 2 to 5 words does it: "No booking. First time? Come in." Keep the facts of the client, also who organizes it: strangers trust a name.
- **A big line that needs the small one.** "Join us!" could sell anything. "Sing in a choir for one evening" is the event. If people know the kind of event, its plain name is the best big line: "Book flea market". A clever call to the reader without that name loses.
- **The welcome in the small print.** What takes away the fear of a newcomer ("First time? Come in.") stands beside the action, large enough to read. Small print is for the organizer, rules and extras. Notes for the designer (size, "small print") never stand between the words of the poster.
- **A topic as an infographic title.** "Cycling in our town" is a folder. "Half of us live 10 minutes by bike from work" is the finding. Source in small readable text.
- **A carousel that needs all its slides.** People share one. Each slide makes sense alone: a promise on the first, one point each, one action on the last.
- **A slideshow for an app or a service** that says so on slide 1. The first slide is a trouble, a mistake or a ranking that is worth a swipe without the product; the product comes on slide 3 or later. (Goods that people buy by eye may stand on slide 1.) The last slide shows the name as people must type it: many search the name and do not tap a link. Below the text goes one line for the owner: "The first picture in the store has to say ...", with the promise of slide 1, or new people think they are in the wrong place.
- **Long text for an image tool.** Give the exact words in quotes, few and large, and say that no other text may appear. Then read each letter on the result. Small text is set in the design file.

## Defaults
| Format | Words |
|---|---|
| Thumbnail | 3 to 5 |
| Social picture | headline up to 8, one line |
| Banner | headline, one line, button |
| Poster | headline up to 8, 3 large facts, 1 action, small print: 70 in all |
| Infographic | title, up to 12 per block |
| Carousel | 20 per slide |
| Certificate | name, reason, date. Nothing for sale |

- Facts as label and value or in a fixed order: day, date, time, place.
- Break lines by meaning. No small word alone, no name over two lines.
- Repeat date, place and link in the text beside a posted picture. Search and screen readers do not see the picture.
- Alt text: what it shows and why it is here, about 125 characters, without "image of".

## Prove
- Look for 2 seconds, look away, say what, when, where. Wrong or missing fails.
- `node scripts/copy-check.mjs FILE --channel poster` counts the words.
- Make it 300 px wide. The big line still works alone.
- Read every letter, date and number on the final picture one by one. Check the weekday against the year.

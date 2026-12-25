# Coherent design

## The idea

While a meerkat group looks for food, one of them stands up high and keeps watch. It makes quiet "all clear" calls, and a different call when something is wrong. ([Cambridge](https://www.cam.ac.uk/research/news/research-suggests-meerkat-predator-scanning-behaviour-is-altruistic), [study of their calls](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC5358691/))

That is what Coherent does. **You write. Someone keeps watch over the facts.**

## Tally, the mascot

Tally is a meerkat who keeps a tally of what the AI read. She stands on top of the side panel, looking over the document.

| Mood | When | What she does |
|---|---|---|
| Calm | Nothing is happening | Stands relaxed |
| Thinking | The AI is writing | Looks up |
| Ready | A suggestion is waiting | Smiles, eyes open |
| Alarm | A fact changed | Stretches tall and points at the document |
| Away | No connection | Eyes closed |

Rules:

- She always has a job. She never appears only as decoration.
- She speaks in one or two short sentences that say what happened and what to do.
- She never blames, begs or interrupts typing.
- Her message is always written in words too, never only shown by her face.

## Color

| Name | Value | Used for |
|---|---|---|
| Pine | `#14503F` | Main buttons, your initial in the top bar |
| Deep pine | `#0F3D31` | The frame around the app, with the files on it |
| Ink | `#17261F` | Text |
| Paper | `#FFFFFF` | The document and cards |
| Ground | `#EFF4EF` | The AI column |
| Marigold | `#F6B73C` | Tally, anything she is watching, the open file, the logo's dot, the keyboard focus outline |
| Person | `#7A3BD1` | Other people: their initials, and where they are |
| Clear | `#1F7A55` | Safe, added text |
| Removed | `#A8324A` | Removed text, errors |

**Marigold means "look here".** Keep it to small marks and warnings, so it still stands out.

## Type

- **Familjen Grotesk** for the name, the document title and panel headings.
- **Instrument Sans** for everything people read or type.
- The document is larger than the controls around it: 17px against 14px.

## Layout

- The app fills the whole window in three columns: files, the open document, and the AI.
- The document is the widest and brightest column. The AI column is quieter.
- Deep pine frames the window. The document and the AI column share one rounded sheet on top of it.
- In the file list, the open file has a solid marigold dot and the others have a ring, like the two dots of the logo. Your name stays at the bottom.
- The logo is a C drawn as the thread: a line that joins a fact to the text that uses it.
- Tally stands on the AI card's top edge.

## The thread

This is the detail to remember. When there is a suggestion, a thin line in the left margin joins the block that will change to the blocks the AI read. If one of those has changed, its dot turns marigold and is labelled "Changed since". You can see why a suggestion is out of date without reading a message.

## Asking the AI

The approved screens are in [final-version-preview.html](final-version-preview.html).

1. Click a paragraph, then "Rewrite this paragraph".
2. Pick a ready-made request or type one.
3. Click other paragraphs on the page to choose the facts the AI may read.
4. The suggestion appears under the paragraph, with only the difference marked. If most of the text is new, it shows all of the old text and then all of the new.
5. Accept, reject or change the request. If a fact changed, Accept becomes "Try again with the new facts".

Never show a button for something that does not work yet.

## Sharing

- "Share" is in the top bar, next to the people who are here.
- There is one link for viewing and one for editing. Each says in plain words what people can do with it.
- Guests see the page and nothing else. Buttons they can't use are left out, not greyed out.

## Inspiration

Ideas only. Nothing is copied.

- **iA Writer:** the writing comes first and everything else stays quiet.
- **GitHub's and Duolingo's mascots:** a simple shape that still works when small, and that reacts to what is happening.

## Always

- Text contrast of at least 4.5 to 1.
- Everything works with a keyboard, with a visible focus outline.
- Color is never the only signal.
- Movement is short, and off for people who ask for reduced motion.
- Works on a phone, with the three columns stacked.

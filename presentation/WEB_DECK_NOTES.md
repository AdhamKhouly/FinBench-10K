# Web deck notes: how `/presentation/` differs from the PowerPoint

Both versions come from the same `deck.json` (16 slides, same ids, order, titles, chapters, body text,
speaker notes, narration, captions and reveal steps). The web slides live in `website/src/components/deck/`
and are played by `website/src/components/presentation/Player.tsx`. Every number on a web slide is read from
`website/src/data/` (deck.json, metrics.json, filings.json, filing_excerpt.json, filing_explorer.json,
retrieval_chunks.json) through `facts.ts`; nothing is typed into a component.

## Shared

- Slide order, titles, chapters, speaker notes, narration audio, captions and transcripts.
- Each slide's reveal steps (`reveal`). On the web they build on a timer, or follow the narration while it
  plays; with reduced motion the slide is complete at once.
- Every figure.

## Design

| | PowerPoint | Web deck |
|---|---|---|
| Surfaces | Light slides, dark opening and closing slides | The same, from `surfaceFor()` in `parts.tsx`; the two slides over the 3D scene (RAG, pipeline) are dark too |
| Colour | Fixed hex values in `build_deck.py` (cool neutrals, cobalt accent, amber highlighter) | Only the site's tokens from `globals.css`: surface variables, `--color-accent`, `--color-highlight`, `--good`, `--bad` |
| Type | Avenir Next and Menlo | The site's fonts (`--font-display`, `--font-sans`, `--font-mono`) |
| Imagery | None besides the speaker icon | The Costco statement page as a typeset sheet; two licensed company-context photos on slide 3 (warehouse racking, running track; neither shows a logo); the shared 3D scene behind slides 1, 6 and 8 when WebGL is available and motion is allowed |

## Slide by slide

Compositions are chosen by `visual.type` (`Slide.tsx`), not by slide number.

| # | id | PowerPoint | Web, in addition |
|---|---|---|---|
| 1 | can-ai-answer | Question card, answer, team | The income statement with the answer row highlighted; 3D scene `desk` |
| 2 | why-reports-are-hard | Costco cards, Nike panel | Line numbers of each revenue line in Costco's saved report |
| 3 | our-data | Page sketch with the answer line, token bars | Company photos; a ruler of Costco's 1,732 lines with the answer line marked |
| 4 | what-we-measured | Question table, 8 × 1 + 8 × 3 × 4 = 104 | A unit chart of the 104 planned tests by experiment |
| 5 | five-experiments | Five cards | A comparison grid (context, instructions, model, planned tests) |
| 6 | how-rag-works | Chunk illustration, four steps, C03 risk | All 281 Costco chunks with the 8 returned for C01 lit; open any of the 8 to read its exact text; 3D scene `chunks` |
| 7 | how-we-did-it | Eight numbered step cards in two rows, revealed two at a time | Same; on a phone held upright the cards become one list |
| 8 | how-we-built-it | Six steps, WF-A/B/C brackets | 3D scene `pipeline` (an SVG figure without WebGL) |
| 9 | how-we-checked | Six check cards | Click a check to highlight its field on N02's answer form |
| 10 | accuracy-results | Native column chart | One square per completed test; hover or focus a row for its count |
| 11 | cost-and-time | Three native charts | Area squares for tokens, bars for cost, median-to-p90 ranges for time |
| 12 | where-rag-missed | Grid and two cards | Where the 8 C03 chunks sit in Costco's report, and the table they missed |
| 13 | running-problems | 24 squares, two figures | 24 tickets marked answered or 429 |
| 14 | what-we-learned | Five takeaways with evidence | Same |
| 15 | limits-and-next | Two columns | Same |
| 16 | conclusion | Four lines, thanks | Same |

## Accessibility

Captions (C), transcript (T), speaker notes (N), keyboard navigation, swipe, reduced motion (no canvas, no
timed build) and a glossary under each slide. No meaning by colour alone: verdicts carry a tick, a cross, a
hatch or a word. On a phone held upright each slide becomes one column that scrolls inside the stage.

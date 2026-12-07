# Web deck notes: how `/presentation/` differs from the PowerPoint

Both versions come from the same `deck.json` (13 narrated main slides and 14 backup slides, same ids, order, titles, chapters, body text,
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
| Imagery | None besides the speaker icon | The Costco statement page as a typeset sheet; the shared 3D scene behind slides 1, 14 and 19 when WebGL is available and motion is allowed |

## Slide by slide

Compositions are chosen by `visual.type` (`Slide.tsx`), not by slide number.

| # | id | PowerPoint | Web, in addition |
|---|---|---|---|
| 1 | can-ai-answer | Question card, answer, team | The income statement with the answer row highlighted; 3D scene `desk` |
| 2 | why-reports-are-hard | Costco cards, Nike panel | Line numbers of each revenue line in Costco's saved report |
| 3 | what-we-measured | Question table, 8 × 1 + 8 × 3 × 4 = 104 | A unit chart of the 104 planned tests by experiment |
| 4 | five-experiments | Five cards (the open-book exam) | A comparison grid (context, instructions, model, planned tests) |
| 5 | how-we-checked | Six check cards | Click a check to highlight its field on N02's answer form |
| 6 | accuracy-results | Native column chart | One square per completed test; hover or focus a row for its count |
| 7 | where-rag-missed | Grid and two cards | Where the 8 C03 chunks sit in Costco's report, and the table they missed |
| 8 | running-problems | 24 squares, one figure | 24 tickets marked answered or 429 |
| 9 | cost-and-time | Three native charts | Area squares for tokens, bars for cost, median-to-p90 ranges for time |
| 10 | the-trade-off | Three cards, the lesson | Same; the cards stack on a phone held upright |
| 11 | what-businesses-should-do | Four recommendations with evidence | Same |
| 12 | limits-and-next | Two columns | Same |
| 13 | conclusion | Three lines, thanks | Same |
| 14 to 27 | backup slides | Tables, screenshots, the pipeline and RAG figures | The "Appendix" chapter: no narration, not reached by continuous play; 3D scenes `pipeline` (14) and `chunks` (19, where any retrieved chunk can be opened and read) |

## Accessibility

Captions (C), transcript (T), speaker notes (N), keyboard navigation, swipe, reduced motion (no canvas, no
timed build) and a glossary under each slide. No meaning by colour alone: verdicts carry a tick, a cross, a
hatch or a word. On a phone held upright each slide becomes one column that scrolls inside the stage.

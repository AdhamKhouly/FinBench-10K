# Web deck notes: how `/presentation/` differs from the PowerPoint

The website's presentation (`website/src/components/deck/`, played by
`website/src/components/presentation/Player.tsx`) was rebuilt in the site's "reading room" design
(`website/DESIGN_DIRECTION.md`). The PowerPoint (`FinBench-10K.pptx`) and its PDF were **not** changed. This
file lists where the two now differ, so the team can bring them together later. Both still use the same
`deck.json` (18 slides, same ids, order, titles, chapters, narration and reveal steps) and the same 18
narration clips; every number on the web slides is read from `website/src/data/` (deck.json, metrics.json,
filing_excerpt.json, filing_explorer.json, retrieval_chunks.json, filings.json).

## What stayed the same

- Slide order, ids, titles (verbatim), chapters, speaker notes, narration audio, captions, transcripts.
- The reveal steps of each slide (`reveal` in deck.json); on the web they are timed, or follow the
  narration while it plays.
- Every figure. Nothing was recomputed by hand.

## Design system

| | PowerPoint | Web deck |
|---|---|---|
| Surfaces | Warm paper on almost every slide, a navy title slide | Alternates night (`#0c0b0a`) and paper (`#f3eee3`); the change of surface marks a new idea. Paper: slides 2, 7, 8, 11, 13, 15, 17 |
| Accent | Terracotta for emphasis and "right", navy and slate for data | Amber `#f2a531` for emphasis only; green and vermilion only where a result is judged |
| Type | Serif headlines, bold sans figures | Fraunces (display serif, big numerals), Schibsted Grotesk (text), IBM Plex Mono (filing figures, labels) |
| Cards | Bordered cards on slides 2, 9, 11 and others | No card grids; hairline rules, ledgers and typeset tables |
| Imagery | None (a speaker icon for the audio) | Licensed photographs (CC0 / public domain / two CC BY with visible credit) and a CC0 3D desk |

## Slide by slide

| # | id | PowerPoint composition | Web composition |
|---|---|---|---|
| 1 | one-simple-question | Question, answer, team | 3D desk under a lamp; the filing open at the income statement (real rows from `filing_excerpt.json`); amber light draws across "Total revenue" when the answer is revealed. Fallback: `desk-lamp-night` photo + typeset statement sheet |
| 2 | why-it-matters | Three compare cards | Paper ledger: the three figures as filing lines (line 753, 751, 1,506 from `filing_explorer.json`) with tick or cross |
| 3 | meet-the-filing | Document sketch + token bars | `printed-accounts-1895` photo strip; token bars; a column of 1,732 hairlines with the needle at line 753 |
| 4 | no-information | Quote, big 0, stats | Same content; the 3D desk empties (the filing's pages fall away), only the question card is left |
| 5 | give-everything | Quote, 24 of 24, stats | Same content; the whole filing slides into the model's column of light. Fallback: `hand-turning-page` |
| 6 | relevant-part | 40-square illustration grid, 8 closest, "Model" box, 4 steps | All 281 Costco chunks in filing order with the 8 retrieved for C01 lit at their real positions (3D cards, or an HTML grid); 8 index cards you can open to read the exact chunk text, with the answer row marked |
| 7 | research-question | Quote with highlighted phrases | Same quote on paper; `contract-lamplight` strip with credit "Photo: Blogtrepreneur, CC BY 2.0" |
| 8 | our-benchmark | Table + three stats | Two columns, Costco and Nike, headed by `warehouse-racking` and `running-track`; X01 spans both; C04 hatched as the no-answer question |
| 9 | five-experiments | Five cards | A specification matrix: only the "context" row changes across E0 to E4 (with small glyphs), the instructions row is one shared rule |
| 10 | how-it-works | Six boxes + workflow bars | Six-step rail with WF-A/B/C brackets; above it the 3D desk acts the pipeline: filing, cut into chunks, 8 travel into the light, an answer form comes out and gets a green mark |
| 11 | how-we-judge | Six cards | An answer form (N02 example values) beside a six-step list; each check highlights its field; click any check |
| 12 | accuracy-results | Vertical bars with an E2 note box | Unit chart: one square per completed run, filled when right; hover or focus a row for its count; "0 confident errors" callout; note that E2 is not drawn |
| 13 | efficiency-results | Three bar panels | Tokens as area-proportional squares, cost bars, response time as median dot and p90 tick |
| 14 | where-rag-struggled | Grid table + two cards | Grid table; C03 case file with a 1,732-line ruler showing where the 8 retrieved chunks sit and the missed table (lines 1,503 to 1,509); N02 case file with the four figures and the two lines once tagged non-GAAP |
| 15 | oracle-result | 24 of 24 + stats + caveat | Same, plus a strip comparing 77,439 and 1,885 tokens; `glasses-on-page` photo |
| 16 | capacity-limitation | 1 of 24 + a 24-square grid | 24 run "tickets": 1 answered, 23 marked 429; never drawn as accuracy |
| 17 | learned-and-limits | Two lists | Same lists on paper; `account-book-1766` strip with credit "Wellcome Collection, CC BY 4.0" |
| 18 | final-takeaway | Four takeaways | `library-hall-night` photo; title large, four recommendations, thanks and team |

## Wording tightened on screen (narration unchanged)

- Slide 1 shows the title as a small heading and the question as the headline.
- Slide 4 shows only the first body line; the second (8 declined, 1 correct) is in the stats.
- Slide 5 drops the body lines; the cost is in the three stats.
- Slide 9 shows only the first body line; the model names are in the matrix.
- Slide 11 shows the card note as the lead and the two body lines under the checks.
- Slide 16 adds "Not an accuracy result: E2 is left out of every comparison." next to the run tickets.

## To align the PowerPoint later

1. Move to the alternating paper/night surfaces and the amber accent; drop the rounded cards.
2. Replace the slide 6 illustration grid (40 squares) with the real 281-chunk map, and add the chunk text as
   a backup slide.
3. Use the unit chart for slide 12 and the run tickets for slide 16.
4. Add the photographs with the same credits (the two CC BY credits must be visible on the slide).
5. The 3D scenes cannot go into PowerPoint; use rendered stills from the web deck (or the fallback photos).

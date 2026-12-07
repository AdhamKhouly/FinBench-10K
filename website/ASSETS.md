# Assets and licences

Since the restyle of 6 December 2026 (see [DESIGN_DIRECTION.md](DESIGN_DIRECTION.md)) the site's pictures come
from our own material first: page previews rendered from our saved copies of the two annual reports, and
screenshots of our own n8n workflows. Two CC0 photographs give company context, and the three 3D scenes are
procedural geometry lit by one CC0 HDRI. Every third-party item, with creator, source URL, licence, local path
and the changes made, is in [ASSET_CREDITS.md](ASSET_CREDITS.md), together with what was considered and rejected
and what was retired with the old "reading room" direction.

How the pictures are made (all scripts in `scripts/`):

```bash
node scripts/render-report-pages.mjs   # Playwright renders report pages from ../frozen/*.htm into assets-src/redesign/reports/
node scripts/optimize-images.mjs       # sharp: AVIF + WebP at two widths into public/assets/redesign/photos/
node scripts/photo-index.mjs           # rebuilds src/lib/photos.ts (sizes and blurred placeholders) for <Photo>
```

| Asset | Where it is used | Licence |
|---|---|---|
| Report page previews (Costco cover, income statement p. 37, Note 11 segment table p. 63; Nike cover, EBIT reconciliation p. 34; both covers side by side) | Home, `/experiments`, `/results` | Public record (SEC filings), rendered by us; highlights ours |
| n8n workflow screenshots (WF-B, WF-C) | `/methodology`, `/resources` | Our own work |
| Costco warehouse and running-shoe wall photographs (Wikimedia Commons) | Home, "What a 10-K is" thumbnails | CC0 1.0 |
| Warehouse racking (USDA) and running track (Kolleen Gladden) photographs | Presentation | Public domain / CC0 1.0 |
| Studio Small 03 HDRI, Greg Zaal, Poly Haven | Reflections in all three 3D scenes | CC0 1.0 |
| Lucide icons | Stage, scoring and control icons, inline SVG (`src/components/icons.tsx`) | ISC |
| Simple Icons marks for n8n, Google Cloud, Google Sheets | Methodology workflow diagram, to name the tools (trademarks of their owners) | CC0 1.0 (files) |
| Magic UI: Animated Beam, Number Ticker, Border Beam, Magic Card, Text Animate | Adapted source: workflow beams, counting figures, node border light, card spotlight, hero word reveal | MIT |

The rest of this file lists the libraries, fonts and the project's own files.

| Asset | Where it is used | Source | Licence |
|---|---|---|---|
| Instrument Sans (typeface, variable: weight 400 to 700, width axis) | Headings and body text | Google Fonts, fetched at build time by `next/font/google` and served from the site itself (`--font-instrument`) | SIL Open Font License 1.1 |
| IBM Plex Mono (typeface, 400 and 500) | Figures, JSON, labels | Google Fonts via `next/font/google` (`--font-plex-mono`) | SIL Open Font License 1.1 |
| Next.js, React, React DOM | Framework | npm | MIT |
| Motion (`motion`) | Scroll progress, slide transitions | npm | MIT |
| three.js, React Three Fiber, drei | The 3D scenes (home hero, home pipeline, presentation) | npm | MIT |
| Tailwind CSS | Styling | npm | MIT |
| Playwright, sharp, ESLint, TypeScript, serve | Development, tests and image processing only | npm | Apache-2.0 (Playwright, TypeScript, sharp), MIT (ESLint, serve) |
| Narration audio (`public/narration/audio/*.mp3`) | Presentation Mode | Generated locally by `presentation/make_narration.py` with Kokoro-82M through kokoro-onnx; a stock synthetic voice, not a recording or clone of a person | Model weights Apache-2.0; kokoro-onnx MIT (as recorded in `presentation/narration_manifest.json`) |
| Captions and transcripts | Presentation Mode | Generated with the narration | Project licence (MIT) |
| Slides, report, memo (`public/downloads/`) | Download links | Produced in this repository (`presentation/`, `report/`) | Project licence (MIT) |
| Workflow diagrams (`public/diagrams/WF-*.png`) | Methodology page | Rendered from the workflow files by `tools/draw_workflows.py` | Project licence (MIT) |
| Costco and Nike Form 10-K excerpts | Quoted table rows | SEC EDGAR, public filings | Public record |

Fonts replaced on 6 December 2026: Fraunces (display serif) and Schibsted Grotesk (body), both OFL, are no
longer loaded. The old CSS variable names `--font-fraunces`, `--font-schibsted`, `--font-newsreader` and
`--font-plex-sans` are kept as aliases of `--font-instrument` in `globals.css` so older styles still resolve.

`presentation/assets/` and any other third-party items used inside the PPTX or PDF files are documented in
the repository's `docs/ASSETS_AND_LICENSES.md`, not here.

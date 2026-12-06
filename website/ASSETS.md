# Assets and licences

The 3D scene is procedural geometry (boxes, an icosahedron, a disc) written in
`src/components/story/FilingScene.tsx`; the diagrams, the favicon and the social image are drawn in code.
No third-party 3D model, photograph or illustration is used.

Since 6 December 2026 the site also uses one downloaded HDRI, one icon family, three technology marks and
source adapted from five Magic UI components. Those, with creator, source URL, licence, local path and the
changes made, are in [ASSET_CREDITS.md](ASSET_CREDITS.md), together with what was considered and rejected.
In short:

| Asset | Where it is used | Licence |
|---|---|---|
| Studio Small 03 HDRI, Greg Zaal, Poly Haven | Reflections on the model core in the 3D scene (105 KB, loaded after the scene) | CC0 1.0 |
| Lucide icons | Stage, scoring and control icons, inline SVG (`src/components/icons.tsx`) | ISC |
| Simple Icons marks for n8n, Google Cloud, Google Sheets | Methodology workflow diagram, to name the tools (trademarks of their owners) | CC0 1.0 (files) |
| Magic UI: Animated Beam, Number Ticker, Border Beam, Magic Card, Text Animate | Adapted source: workflow beams, counting figures, node border light, card spotlight, hero word reveal | MIT |

The rest of this file lists what was already there.

| Asset | Where it is used | Source | Licence |
|---|---|---|---|
| Newsreader (typeface) | Headlines | Google Fonts, fetched at build time by `next/font/google` and served from the site itself | SIL Open Font License 1.1 |
| IBM Plex Sans (typeface) | Body text | Google Fonts via `next/font/google` | SIL Open Font License 1.1 |
| IBM Plex Mono (typeface) | Figures, code | Google Fonts via `next/font/google` | SIL Open Font License 1.1 |
| Next.js, React, React DOM | Framework | npm | MIT |
| Motion (`motion`) | Scroll progress, slide transitions | npm | MIT |
| three.js, React Three Fiber, drei | The one 3D scene on the home page | npm | MIT |
| Tailwind CSS | Styling | npm | MIT |
| Playwright, ESLint, TypeScript, serve | Development and tests only | npm | Apache-2.0 (Playwright, TypeScript), MIT (ESLint, serve) |
| Narration audio (`public/narration/audio/*.mp3`) | Presentation Mode | Generated locally by `presentation/make_narration.py` with Kokoro-82M through kokoro-onnx; a stock synthetic voice, not a recording or clone of a person | Model weights Apache-2.0; kokoro-onnx MIT (as recorded in `presentation/narration_manifest.json`) |
| Captions and transcripts | Presentation Mode | Generated with the narration | Project licence (MIT) |
| Slides, report, memo (`public/downloads/`) | Download links | Produced in this repository (`presentation/`, `report/`) | Project licence (MIT) |
| Workflow diagrams (`public/diagrams/WF-*.png`) | Methodology page | Rendered from the workflow files by `tools/draw_workflows.py` | Project licence (MIT) |
| Costco and Nike Form 10-K excerpts | Quoted table rows | SEC EDGAR, public filings | Public record |

`presentation/assets/` and any other third-party items used inside the PPTX or PDF files are documented in
the repository's `docs/ASSETS_AND_LICENSES.md`, not here.

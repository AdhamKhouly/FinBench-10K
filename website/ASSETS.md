# Assets and licences

The pipeline scene is procedural geometry written in `src/components/story/FilingScene.tsx`, lit and surfaced since phase 2 with the CC0 Fireplace HDRI, Dark Wood and Paper 001 textures; the diagrams,
the favicon and the social image are drawn in code. Since the redesign ("The reading room", 6 December 2026)
the home hero is a still life built from CC0 Poly Haven models, an HDRI and textures, and the site uses
photographs from Wikimedia Commons (CC0 and public domain). All of them, with sizes and credit lines, are in
`assets-src/redesign/MANIFEST.md` and [ASSET_CREDITS.md](ASSET_CREDITS.md). No npm dependency was added for
the redesign: GLB loading uses `GLTFLoader` and `MeshoptDecoder` from the installed `three` package.

Since 6 December 2026 the site also uses one downloaded HDRI, one icon family, three technology marks and
source adapted from five Magic UI components. Those, with creator, source URL, licence, local path and the
changes made, are in [ASSET_CREDITS.md](ASSET_CREDITS.md), together with what was considered and rejected.
In short:

| Asset | Where it is used | Licence |
|---|---|---|
| Studio Small 03 HDRI, Greg Zaal, Poly Haven | Formerly the reflections of the pipeline scene's model core; kept and served, no longer requested (phase 2 moved that scene to the Fireplace HDRI) | CC0 1.0 |
| Lucide icons | Stage, scoring and control icons, inline SVG (`src/components/icons.tsx`) | ISC |
| Simple Icons marks for n8n, Google Cloud, Google Sheets | Methodology workflow diagram, to name the tools (trademarks of their owners) | CC0 1.0 (files) |
| Magic UI: Animated Beam, Number Ticker, Border Beam, Magic Card, Text Animate | Adapted source: workflow beams, counting figures, node border light, card spotlight, hero word reveal | MIT |

The rest of this file lists what was already there.

| Asset | Where it is used | Source | Licence |
|---|---|---|---|
| Fraunces (typeface, variable, optical size axis) | Headlines and big numerals | Google Fonts, fetched at build time by `next/font/google` and served from the site itself | SIL Open Font License 1.1 |
| Schibsted Grotesk (typeface) | Body text and interface | Google Fonts via `next/font/google` | SIL Open Font License 1.1 |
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

## Phase 2 (6 December 2026)

No dependency was added. The results charts are hand-built SVG (no chart library); the architecture explorer and the
laboratory use React, CSS and SMIL only. Photographs added to pages, all already in the shipped set: `contract-lamplight`
(`/experiments`, CC BY 2.0, credit printed), `account-book-1766` (`/results`, CC BY 4.0, credit printed),
`reading-room-arches` (`/methodology`, CC0), `archive-aisle` (`/resources`, CC0). Details in ASSET_CREDITS.md.

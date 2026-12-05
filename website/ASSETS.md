# Assets and licences

Nothing on this site was downloaded as a third-party image, icon set or 3D model. The 3D scene is
procedural geometry (boxes, an icosahedron, a disc) written in `src/components/story/FilingScene.tsx`;
the diagrams, the favicon and the social image are drawn in code.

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

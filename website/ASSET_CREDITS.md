# Asset credits

Third-party assets and copied component source used by the website, added on 6 December 2026. Fonts, npm
libraries, narration and the project's own files are listed in [ASSETS.md](ASSETS.md).

Every licence below was read on the asset's own page or in the project's licence file on 6 December 2026.
Untouched originals are kept in `assets-src/`, outside the shipped site. The two large originals (the 1k HDR)
are git-ignored; the table gives the URL to fetch them again.

## Used

| Asset | Creator | Source URL | Licence | Attribution required | Local path | Changes made |
|---|---|---|---|---|---|---|
| Studio Small 03 (HDRI) | Greg Zaal, Poly Haven | https://polyhaven.com/a/studio_small_03 (file: `https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/studio_small_03_1k.hdr`) | CC0 1.0 | No (credited anyway on `/resources`) | `public/assets/3d/studio-small-03-256.hdr` (105 KB); original `assets-src/polyhaven/studio_small_03_1k.hdr` (1.7 MB, git-ignored) | Downscaled from 1024 x 512 to 256 x 128 with ImageMagick, still Radiance RGBE so the bright soft box keeps its range. Used only as the reflection environment of the model core and its inner ring in `src/components/story/FilingScene.tsx`; fetched after the 3D scene has mounted. |
| Lucide icons v1.88.0 (38 icons: file-text, list-checks, layers, cpu, braces, scale, hash, ruler, tag, building-2, calendar, quote, circle-slash, message-square-text, menu, x, arrow-right, arrow-left, play, pause, rotate-ccw, maximize, minimize, captions, download, external-link, chevron-right, check, search, table-2, workflow, scan-search, file-stack, sparkles, circle-check, triangle-alert, notebook-pen, scroll-text) | Lucide Icons and Contributors; some icons derive from Feather by Cole Bemis | https://lucide.dev , files from `https://unpkg.com/lucide-static@1.88.0/icons/<name>.svg` | ISC (Feather-derived icons: MIT) | Keep the copyright notice with the source: it is in the header of `src/components/icons.tsx` and the full text is `assets-src/lucide/LICENSE` | `src/components/icons.tsx` (inline SVG); originals `assets-src/lucide/` | Paths copied unchanged into one React component. Drawn with `currentColor`, stroke width 1.75 instead of 2. |
| Simple Icons v16.40.0: n8n, Google Cloud, Google Sheets marks | Simple Icons contributors | https://simpleicons.org , files from `https://unpkg.com/simple-icons@16.40.0/icons/<slug>.svg` | CC0 1.0 for the files. The marks are trademarks of n8n GmbH and Google LLC. | No licence attribution. Trademark note shown under the diagram and on `/resources`. | `src/components/icons.tsx` (`BrandMark`); originals `assets-src/simple-icons/` | Path data unchanged, one colour (`currentColor`). Used on the methodology page only, next to the tool's name. |
| Magic UI "Animated Beam" (component source) | Magic UI | https://magicui.design/docs/components/animated-beam , registry `https://magicui.design/r/animated-beam.json` | MIT | Keep the notice with the source: header of `src/components/WorkflowFlow.tsx`, licence text `assets-src/magicui/LICENSE.md` | `src/components/WorkflowFlow.tsx`; original `assets-src/magicui/animated-beam.tsx.txt` | Kept: the measured SVG path between elements (ResizeObserver) and the Motion-animated linear gradient that makes a pulse travel. Changed: one overlay for all beams, vertical beams with a direction and an arrowhead, site colours, static solid beams with reduced motion, no `cn` helper. |
| Magic UI "Number Ticker" (component source) | Magic UI | https://magicui.design/docs/components/number-ticker | MIT | As above: header of `src/components/Ticker.tsx` | `src/components/Ticker.tsx`; original `assets-src/magicui/number-ticker.tsx.txt` | Rewritten around the same idea. The server prints the final formatted figure; the count runs through React state, eases instead of springing, ends on the exact string, and does not run with reduced motion or without JavaScript. |
| Magic UI "Border Beam" (component source) | Magic UI | https://magicui.design/docs/components/border-beam | MIT | As above: comment in `src/app/globals.css` and `WorkflowFlow.tsx` | `.border-beam` in `src/app/globals.css`; original `assets-src/magicui/border-beam.tsx.txt` | Same mask and `offset-path` technique, as plain CSS with a keyframe instead of Motion. Hidden where `offset-path: rect()` is unsupported and with reduced motion. |
| Magic UI "Magic Card" (component source) | Magic UI | https://magicui.design/docs/components/magic-card | MIT | As above: header of `src/components/Spotlight.tsx` | `src/components/Spotlight.tsx`, `.spot` in `src/app/globals.css`; original `assets-src/magicui/magic-card.tsx.txt` | Reduced to the pointer-following light: two CSS variables and one gradient. No Motion values, no orb mode, mouse only. |
| Magic UI "Text Animate" (component source) | Magic UI | https://magicui.design/docs/components/text-animate | MIT | As above: comment in `src/app/globals.css` | `.reveal-word` in `src/app/globals.css`, used in `src/app/page.tsx`; original `assets-src/magicui/text-animate.tsx.txt` | Only the "blur in up, by word" preset, as a CSS keyframe with a per-word delay. Words start at 22% opacity, not 0, so the headline is painted from the first frame. |

No new npm dependency was added. `motion`, `three` and `@react-three/fiber` were already installed; the HDR
is read with `HDRLoader` from the installed `three` package.

## Considered and rejected

| Candidate | Source | Licence found | Why it is not used |
|---|---|---|---|
| Studio Small 08 (HDRI), by Sergej Majboroda | https://polyhaven.com/a/studio_small_08 | CC0 1.0 | Downloaded and tried first. It is a low-contrast studio: every facet of the model core reflected the same grey and the core looked duller than before. Replaced by Studio Small 03, which is dark with one soft box. |
| Paper 001 (normal map) | https://ambientcg.com/view?id=Paper001 | CC0 1.0 | Downloaded, optimised to a 65 KB WebP and applied to the pages. At the size the pages are drawn the grain could not be seen in before/after screenshots, so it was removed. Poly Haven has no paper material (its API returned one match, a wallpaper). |
| The same HDRI at 512 x 256 (414 KB) | Poly Haven | CC0 1.0 | Compared side by side with the 256 x 128 file: no visible difference on flat facets, four times the weight. |
| HDRI as the light for the paper pages | Poly Haven | CC0 1.0 | Tried at low intensity. It flattened the page shading and washed out the warm paper tone. The pages keep the scene's own lights. |
| Kenney, Quaternius, Poly Pizza models (documents, folders, office kits) | https://kenney.nl/assets , https://quaternius.com , https://poly.pizza/search/document | CC0, or CC BY per model on Poly Pizza | Art direction. They are flat-shaded low-poly game props; the scene is a typeset financial statement with real figures on it. Mixing the two would look like a different product. |
| Sketchfab | https://sketchfab.com (search "financial report document", downloadable only) | Per model | The search returned no downloadable result, and downloading needs a login. |
| Spline Community | https://community.spline.design | Per scene | Scenes must be remixed in a Spline account and need the Spline runtime, which is heavier than the whole existing scene. No account was created. |
| itch.io | https://itch.io/game-assets/free (tag "documents") | Per pack | No free result for the subject; packs are game art. |
| LottieFiles | https://lottiefiles.com/free-animations/document-scan | Per file; not checked further | Would need a Lottie runtime. The pipeline and scoring animations are built with CSS and the Motion library already installed. |
| Rive Marketplace | https://rive.app/marketplace | Per file; not checked further | Character and game animations; nothing for documents or scoring. Would add the Rive runtime. |
| Icons8 | https://icons8.com/license | Free use is tied to a link back to Icons8 | A second icon family and a link obligation, with Lucide already covering every icon. |
| SVG Repo | https://www.svgrepo.com | Per item | The site answered automated requests with a security check (HTTP 429). Simple Icons supplied the same marks under CC0. |
| Unsplash | https://unsplash.com/s/photos/annual-report | Unsplash License | The site blocked the automated browser (HTTP 401, browser check), and no API key was used. A stock photograph of paperwork would also weaken a page whose pictures are all drawn from the data. |
| Pexels | https://www.pexels.com/search/financial%20report/ | Pexels License | Reached and looked at. Same judgement: generic desk-and-chart photographs do not fit the identity. |
| unDraw | https://undraw.co/search/data | unDraw licence | Flat cartoon figures in a marketing style; they clash with the ledger-and-paper identity. |
| Aceternity UI (Tracing Beam, Text Generate Effect, Card Spotlight) | https://ui.aceternity.com/components | The licence page reached (`/licence`) covers the paid Pro product only | No clear licence statement for the free components was found, and Magic UI offers the same effects with an MIT file in its repository. |
| React Bits (Spotlight Card, Blur Text, Count Up) | https://reactbits.dev | MIT + Commons Clause | Allowed inside a website, but the clause restricts redistributing the components and this repository is public. The plain-MIT Magic UI equivalents were used instead. |
| shadcn/ui | https://ui.shadcn.com | MIT | Not initialised: the site has no `components.json`, and nothing needed more than one copied component. |
| Magic UI "Dot Pattern" | https://magicui.design/docs/components/dot-pattern | MIT | The dotted canvas behind the workflow diagram is one CSS `radial-gradient`; copying an SVG pattern component for it was not worth it. |
| Vertex AI product mark | Simple Icons | n/a | Simple Icons has no Vertex AI mark (`vertexai` returned 404). The Google Cloud mark is used next to the words "Vertex AI". |

## Sources that could not be reached by automation

- Unsplash: browser check, HTTP 401. Not needed.
- SVG Repo: security checkpoint, HTTP 429. Replaced by Simple Icons.
- Spline's old community URL (`spline.design/community`) returned 404; `community.spline.design` loaded.
- Icons8's licence page returned 403 to curl and loaded in the browser.

Everything else (Poly Haven API, ambientCG API, Magic UI registry, GitHub raw files, unpkg, Kenney, Quaternius,
Poly Pizza, Sketchfab, itch.io, LottieFiles, Rive, Pexels, unDraw, Aceternity UI, React Bits) answered normally.

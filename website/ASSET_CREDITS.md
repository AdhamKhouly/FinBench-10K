# Asset credits

Third-party assets and copied component source used by the website. Fonts, npm libraries, narration and the
project's own files are listed in [ASSETS.md](ASSETS.md).

Every licence below was read on the asset's own page or in the project's licence file. Untouched originals are
kept in `assets-src/`, outside the shipped site; large originals are git-ignored and can be fetched again from
the URLs below.

## Restyle, 6 December 2026: what replaced the "reading room" imagery

The site's pictures now come from three places, in this order of preference:

1. **Our own data.** Page previews rendered from our saved copies of the two annual reports
   (`frozen/*.htm`, public SEC EDGAR filings) with `scripts/render-report-pages.mjs` (Playwright), and
   screenshots of our own n8n workflows. No third-party licence applies; the filings are public records.
2. **Company context photographs** from Wikimedia Commons under CC0, used as editorial context only. The
   captions say neither company is involved in the project.
3. **Procedural 3D** drawn in code, lit by one CC0 HDRI.

| Asset | Creator | Source URL | Licence | Attribution required | Local path | Changes made |
|---|---|---|---|---|---|---|
| Costco Form 10-K, fiscal 2026: cover, income statement (p. 37), Note 11 segment reporting (p. 63) | Costco Wholesale Corporation, filed with the SEC | Saved copy `frozen/cost-20260830.htm` (from SEC EDGAR; URL in `frozen/MANIFEST.json`) | Public record (SEC filing) | No; the captions name the source | `public/assets/redesign/photos/report-costco-{cover,income-statement,segment-note}-*.{avif,webp}`; renders `assets-src/redesign/reports/*.png` (git-ignored, regenerate with the script) | Rendered at 816 px wide, 2x, white page; page found by its page-break rules. The answer rows (Total revenue 303,154; United States total revenue 219,823) are marked with the site's amber highlighter, and every caption says the highlight is ours. |
| Nike Form 10-K, fiscal 2026: cover, EBIT reconciliation (p. 34) | NIKE, Inc., filed with the SEC | Saved copy `frozen/nke-20260531.htm` | Public record (SEC filing) | No | `.../photos/report-nike-{cover,ebit}-*.*` | As above. The four reconciliation rows (net income, interest, income tax, EBIT) are highlighted. The cover's logo image is not in the saved file and is hidden rather than shown broken. |
| "report-covers" (the two cover pages side by side) | Composite made by us from the two renders above | n/a | Public record | No | `.../photos/report-covers-{800,1600}.*` | Top 1280 px of each cover, side by side on `#e3e8ee` with a soft shadow (`scripts/optimize-images.mjs`). |
| n8n editor screenshots: WF-B Benchmark Runner, WF-C Evaluation and Analysis | Our team (screenshots of our own workflows) | `workflows/Screenshots/WF-B .png`, `WF-C.png` in this repository | Project's own work | No | `.../photos/n8n-benchmark-runner-{580,1160}.*`, `n8n-evaluation-{410,820}.*` | Cropped to the loop that calls Vertex AI (WF-B) and to the scorer and judge notes (WF-C). |
| "Costco Neihu Warehouse 1st Floor Food Area 20160320b" (photograph) | 玄史生 | https://commons.wikimedia.org/wiki/File:Costco_Neihu_Warehouse_1st_Floor_Food_Area_20160320b.jpg | CC0 1.0 | No (credited in the caption) | `.../photos/costco-warehouse-{800,1600}.*`; original `assets-src/redesign/photos/costco-warehouse-neihu.jpg` (git-ignored) | EXIF orientation applied (the file is stored upside down), metadata including GPS stripped, resized. Shown only as a 72 px thumbnail beside Costco's report figures. The Kirkland Signature and Costco signage are trademarks, shown as editorial context, unmodified. |
| "Running shoes display" (photograph) | MarkBuckawicki | https://commons.wikimedia.org/wiki/File:Running_shoes_display.JPG | CC0 1.0 | No (credited in the caption) | `.../photos/running-shoes-wall-{800,1600}.*`; original `assets-src/redesign/photos/running-shoes-display.jpg` (git-ignored) | Metadata stripped, resized. Shown only as a 72 px thumbnail beside Nike's report figures. The Nike swoosh on the shoes is a trademark, shown as editorial context, unmodified. |

### Where each picture is used

| Picture | Page and role |
|---|---|
| `report-covers` | Home, "What a 10-K is": figure beside the two reports' sizes |
| `costco-warehouse`, `running-shoes-wall` | Home, "What a 10-K is": thumbnails beside each company |
| `report-costco-segment-note` | Home, pipeline section: the table retrieval never returned for question C03 |
| `report-costco-income-statement` | `/experiments` hero: the page behind question C01 |
| `report-nike-ebit` | `/results` hero: the reconciliation behind question N02 (the partially correct answer) |
| `n8n-benchmark-runner` | `/methodology` hero (right half on wide screens, a figure on phones) |
| `n8n-evaluation` | `/resources` hero |
| `report-costco-cover`, `report-nike-cover` | Shipped for the presentation and later use; not placed on a page yet |
| `warehouse-racking`, `running-track` | Presentation only (still referenced by the deck) |
| Studio Small 03 HDRI | All three 3D scenes |

## Still in use from earlier work

| Asset | Creator | Source URL | Licence | Attribution required | Local path | Changes made |
|---|---|---|---|---|---|---|
| Studio Small 03 (HDRI) | Greg Zaal, Poly Haven | https://polyhaven.com/a/studio_small_03 (file: `https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/studio_small_03_1k.hdr`) | CC0 1.0 | No (credited anyway on `/resources`). Since the 6 December restyle it lights all three 3D scenes (home hero, home pipeline, presentation). | `public/assets/3d/studio-small-03-256.hdr` (105 KB); original `assets-src/polyhaven/studio_small_03_1k.hdr` (1.7 MB, git-ignored) | Downscaled from 1024 x 512 to 256 x 128 with ImageMagick, still Radiance RGBE so the bright soft box keeps its range. Was the reflection environment of the old model core in `src/components/story/FilingScene.tsx`. Since phase 2 (6 December 2026) that scene uses the Fireplace HDRI instead; the file stays served (a test checks it) but is no longer requested by any page. |
| Lucide icons v1.88.0 (38 icons: file-text, list-checks, layers, cpu, braces, scale, hash, ruler, tag, building-2, calendar, quote, circle-slash, message-square-text, menu, x, arrow-right, arrow-left, play, pause, rotate-ccw, maximize, minimize, captions, download, external-link, chevron-right, check, search, table-2, workflow, scan-search, file-stack, sparkles, circle-check, triangle-alert, notebook-pen, scroll-text) | Lucide Icons and Contributors; some icons derive from Feather by Cole Bemis | https://lucide.dev , files from `https://unpkg.com/lucide-static@1.88.0/icons/<name>.svg` | ISC (Feather-derived icons: MIT) | Keep the copyright notice with the source: it is in the header of `src/components/icons.tsx` and the full text is `assets-src/lucide/LICENSE` | `src/components/icons.tsx` (inline SVG); originals `assets-src/lucide/` | Paths copied unchanged into one React component. Drawn with `currentColor`, stroke width 1.75 instead of 2. |
| Simple Icons v16.40.0: n8n, Google Cloud, Google Sheets marks | Simple Icons contributors | https://simpleicons.org , files from `https://unpkg.com/simple-icons@16.40.0/icons/<slug>.svg` | CC0 1.0 for the files. The marks are trademarks of n8n GmbH and Google LLC. | No licence attribution. Trademark note shown under the diagram and on `/resources`. | `src/components/icons.tsx` (`BrandMark`); originals `assets-src/simple-icons/` | Path data unchanged, one colour (`currentColor`). Used on the methodology page only, next to the tool's name. |
| Magic UI "Animated Beam" (component source) | Magic UI | https://magicui.design/docs/components/animated-beam , registry `https://magicui.design/r/animated-beam.json` | MIT | Keep the notice with the source: header of `src/components/WorkflowFlow.tsx`, licence text `assets-src/magicui/LICENSE.md` | `src/components/WorkflowFlow.tsx`; original `assets-src/magicui/animated-beam.tsx.txt` | Kept: the measured SVG path between elements (ResizeObserver) and the Motion-animated linear gradient that makes a pulse travel. Changed: one overlay for all beams, vertical beams with a direction and an arrowhead, site colours, static solid beams with reduced motion, no `cn` helper. |
| Magic UI "Number Ticker" (component source) | Magic UI | https://magicui.design/docs/components/number-ticker | MIT | As above: header of `src/components/Ticker.tsx` | `src/components/Ticker.tsx`; original `assets-src/magicui/number-ticker.tsx.txt` | Rewritten around the same idea. The server prints the final formatted figure; the count runs through React state, eases instead of springing, ends on the exact string, and does not run with reduced motion or without JavaScript. |
| Magic UI "Border Beam" (component source) | Magic UI | https://magicui.design/docs/components/border-beam | MIT | As above: comment in `src/app/globals.css` and `WorkflowFlow.tsx` | `.border-beam` in `src/app/globals.css`; original `assets-src/magicui/border-beam.tsx.txt` | Same mask and `offset-path` technique, as plain CSS with a keyframe instead of Motion. Hidden where `offset-path: rect()` is unsupported and with reduced motion. |
| Magic UI "Magic Card" (component source) | Magic UI | https://magicui.design/docs/components/magic-card | MIT | As above: header of `src/components/Spotlight.tsx` | `src/components/Spotlight.tsx`, `.spot` in `src/app/globals.css`; original `assets-src/magicui/magic-card.tsx.txt` | Reduced to the pointer-following light: two CSS variables and one gradient. No Motion values, no orb mode, mouse only. |
| Magic UI "Text Animate" (component source) | Magic UI | https://magicui.design/docs/components/text-animate | MIT | As above: comment in `src/app/globals.css` | `.reveal-word` in `src/app/globals.css`, used in `src/app/page.tsx`; original `assets-src/magicui/text-animate.tsx.txt` | Only the "blur in up, by word" preset, as a CSS keyframe with a per-word delay. Words start at 22% opacity, not 0, so the headline is painted from the first frame. |
| "20170922-OSEC-LSC-0197" (photograph, Houston Food Bank warehouse) | U.S. Department of Agriculture | https://commons.wikimedia.org/wiki/File:20170922-OSEC-LSC-0197_(36625258914).jpg | Public domain (US federal government work) | No (credited anyway) | `.../photos/warehouse-racking-{1600,800}.*` | Right edge cropped off to remove wall posters and a sign; graded (the old warm grade is no longer applied in CSS). Used by the presentation only. USDA/TEFAP box labels remain (government programme marks, not retail brands). |
| "Starting line" (photograph) | Kolleen Gladden (Unsplash upload) | https://commons.wikimedia.org/wiki/File:Starting_line_(Unsplash).jpg | CC0 1.0 | No | `.../photos/running-track-{1600,800}.*` | Graded. Used by the presentation only. |
| Magic UI component sources (flickering-grid, scroll-based-velocity, particles, dock, lens, marquee, text-reveal, scroll-progress) | Magic UI | https://github.com/magicuidesign/magicui | MIT (file `assets-src/redesign/components/magicui/LICENSE.md`) | Keep the notice with any copied source | `assets-src/redesign/components/magicui/*.tsx.txt` (reference copies, not wired in yet) | None yet. |
| Motion-Primitives component sources (tilt, text-scramble, image-comparison, scroll-progress) | ibelick | https://github.com/ibelick/motion-primitives | MIT (file `assets-src/redesign/components/motion-primitives/LICENCE.md`) | Keep the notice with any copied source | `assets-src/redesign/components/motion-primitives/*.tsx.txt` (reference copies, not wired in yet) | None yet. |

No npm dependency was added in the restyle. The 3D scenes use only `three`, `@react-three/fiber` and the HDR
loader in `three`; the report previews are rendered with the Playwright and sharp packages already installed for
tests and image work.

## Retired on 6 December 2026

The "reading room" assets were removed from `public/` once nothing referenced them: the Poly Haven desk props
(wooden table, desk lamp, notepads, spectacles, stationery, stapler, clipboard, magnifying glass, binder, box,
clock, book set), the Fireplace and Monochrome Studio 02 HDRIs, the Dark Wood, Brown Leather, Paper 001 and
Paper 006 textures (and the paper-grain tile), and the photographs of the desk lamp, contract under lamplight,
library reading rooms, 1766 account book, 1895 printed accounts, reading glasses, page turning, checklist,
archive aisle and card catalogue. All were CC0, CC BY or public domain; their credits are no longer needed
because they are no longer published. Originals and previews remain in `assets-src/redesign/` (see its
`MANIFEST.md`) if the owner wants them back.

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
| *Restyle candidates, 6 December 2026:* | | | |
| "SZ Shenzhen ... Nike Clothing Store February 2025" | https://commons.wikimedia.org/wiki/File:SZ_%E6%B7%B1%E5%9C%B3_Shenzhen_%E9%BE%8D%E5%B4%97_Longgang_%E9%BE%8D%E5%B4%97%E5%A4%A7%E9%81%93_Longgang_Avenue_%E6%98%9F%E9%83%BD%E9%87%8C%E5%95%86%E5%A0%B4_OMG_Xing_Too_Li_Mall_shop_Nike_Clothing_Store_February_2025_R12S.jpg | CC0 1.0 | Returned by a "Nike store" search, but the store in the photo is an adidas store (the adidas mark is over the door). Wrong company. |
| "NikeFactoryStoreVaughanMills" | https://commons.wikimedia.org/wiki/File:NikeFactoryStoreVaughanMills.JPG | CC0 1.0 | A storefront dominated by a large logo, with shoppers' faces; reads as advertising. The shoe wall says "sportswear" without that. |
| "Air max 90.JPG" | https://commons.wikimedia.org/wiki/File:Air_max_90.JPG | Public domain | Low-quality phone photo (2009) on a cluttered floor. |
| Costco interiors under CC BY-SA ("Costco SSF interior", "Costcointerior", "Costco Empty shelves March 2, 2020") | Wikimedia Commons | CC BY-SA 3.0 / 4.0 | Usable with credit, but share-alike and the CC0 Neihu photo covers the same role; the empty-shelves picture also implies a news story. |
| Stock photography of people at screens, robots, glowing brains, handshakes | Unsplash, Pexels | Various | Excluded by the content guide: generic, and it suggests a product pitch. The report pages themselves are more informative. |

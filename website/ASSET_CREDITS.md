# Asset credits

Third-party assets and copied component source used by the website, added on 6 December 2026. Fonts, npm
libraries, narration and the project's own files are listed in [ASSETS.md](ASSETS.md).

Every licence below was read on the asset's own page or in the project's licence file on 6 December 2026.
Untouched originals are kept in `assets-src/`, outside the shipped site. The two large originals (the 1k HDR)
are git-ignored; the table gives the URL to fetch them again.

## Used

| Asset | Creator | Source URL | Licence | Attribution required | Local path | Changes made |
|---|---|---|---|---|---|---|
| Studio Small 03 (HDRI) | Greg Zaal, Poly Haven | https://polyhaven.com/a/studio_small_03 (file: `https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/studio_small_03_1k.hdr`) | CC0 1.0 | No (credited anyway on `/resources`) | `public/assets/3d/studio-small-03-256.hdr` (105 KB); original `assets-src/polyhaven/studio_small_03_1k.hdr` (1.7 MB, git-ignored) | Downscaled from 1024 x 512 to 256 x 128 with ImageMagick, still Radiance RGBE so the bright soft box keeps its range. Was the reflection environment of the old model core in `src/components/story/FilingScene.tsx`. Since phase 2 (6 December 2026) that scene uses the Fireplace HDRI instead; the file stays served (a test checks it) but is no longer requested by any page. |
| Lucide icons v1.88.0 (38 icons: file-text, list-checks, layers, cpu, braces, scale, hash, ruler, tag, building-2, calendar, quote, circle-slash, message-square-text, menu, x, arrow-right, arrow-left, play, pause, rotate-ccw, maximize, minimize, captions, download, external-link, chevron-right, check, search, table-2, workflow, scan-search, file-stack, sparkles, circle-check, triangle-alert, notebook-pen, scroll-text) | Lucide Icons and Contributors; some icons derive from Feather by Cole Bemis | https://lucide.dev , files from `https://unpkg.com/lucide-static@1.88.0/icons/<name>.svg` | ISC (Feather-derived icons: MIT) | Keep the copyright notice with the source: it is in the header of `src/components/icons.tsx` and the full text is `assets-src/lucide/LICENSE` | `src/components/icons.tsx` (inline SVG); originals `assets-src/lucide/` | Paths copied unchanged into one React component. Drawn with `currentColor`, stroke width 1.75 instead of 2. |
| Simple Icons v16.40.0: n8n, Google Cloud, Google Sheets marks | Simple Icons contributors | https://simpleicons.org , files from `https://unpkg.com/simple-icons@16.40.0/icons/<slug>.svg` | CC0 1.0 for the files. The marks are trademarks of n8n GmbH and Google LLC. | No licence attribution. Trademark note shown under the diagram and on `/resources`. | `src/components/icons.tsx` (`BrandMark`); originals `assets-src/simple-icons/` | Path data unchanged, one colour (`currentColor`). Used on the methodology page only, next to the tool's name. |
| Magic UI "Animated Beam" (component source) | Magic UI | https://magicui.design/docs/components/animated-beam , registry `https://magicui.design/r/animated-beam.json` | MIT | Keep the notice with the source: header of `src/components/WorkflowFlow.tsx`, licence text `assets-src/magicui/LICENSE.md` | `src/components/WorkflowFlow.tsx`; original `assets-src/magicui/animated-beam.tsx.txt` | Kept: the measured SVG path between elements (ResizeObserver) and the Motion-animated linear gradient that makes a pulse travel. Changed: one overlay for all beams, vertical beams with a direction and an arrowhead, site colours, static solid beams with reduced motion, no `cn` helper. |
| Magic UI "Number Ticker" (component source) | Magic UI | https://magicui.design/docs/components/number-ticker | MIT | As above: header of `src/components/Ticker.tsx` | `src/components/Ticker.tsx`; original `assets-src/magicui/number-ticker.tsx.txt` | Rewritten around the same idea. The server prints the final formatted figure; the count runs through React state, eases instead of springing, ends on the exact string, and does not run with reduced motion or without JavaScript. |
| Magic UI "Border Beam" (component source) | Magic UI | https://magicui.design/docs/components/border-beam | MIT | As above: comment in `src/app/globals.css` and `WorkflowFlow.tsx` | `.border-beam` in `src/app/globals.css`; original `assets-src/magicui/border-beam.tsx.txt` | Same mask and `offset-path` technique, as plain CSS with a keyframe instead of Motion. Hidden where `offset-path: rect()` is unsupported and with reduced motion. |
| Magic UI "Magic Card" (component source) | Magic UI | https://magicui.design/docs/components/magic-card | MIT | As above: header of `src/components/Spotlight.tsx` | `src/components/Spotlight.tsx`, `.spot` in `src/app/globals.css`; original `assets-src/magicui/magic-card.tsx.txt` | Reduced to the pointer-following light: two CSS variables and one gradient. No Motion values, no orb mode, mouse only. |
| Magic UI "Text Animate" (component source) | Magic UI | https://magicui.design/docs/components/text-animate | MIT | As above: comment in `src/app/globals.css` | `.reveal-word` in `src/app/globals.css`, used in `src/app/page.tsx`; original `assets-src/magicui/text-animate.tsx.txt` | Only the "blur in up, by word" preset, as a CSS keyframe with a per-word delay. Words start at 22% opacity, not 0, so the headline is painted from the first frame. |
| **Redesign ("The reading room"), added 6 December 2026.** Index with sizes, scale and suggested use: `assets-src/redesign/MANIFEST.md` | | | | | | |
| Wooden Table 01 (3D model) | Ethan Place, Poly Haven | https://polyhaven.com/a/WoodenTable_01 | CC0 1.0 | No | `public/assets/redesign/models/wooden-table.glb` (232 KB); original `assets-src/redesign/models-polyhaven/WoodenTable_01/` | glTF to GLB with gltf-transform: meshopt geometry, WebP textures at 1024 px. Needs `MeshoptDecoder`. |
| Desk Lamp Arm 01 (3D model) | Yann Kervran, Kuutti Siitonen, Poly Haven | https://polyhaven.com/a/desk_lamp_arm_01 | CC0 1.0 | No | `.../models/desk-lamp.glb` (502 KB) | As above, 1024 px textures. |
| Office Notepads (3D model) | Ulan Cabanilla, Poly Haven | https://polyhaven.com/a/office_notepads | CC0 1.0 | No | `.../models/office-notepads.glb` (73 KB) | As above, 1024 px. |
| Round Spectacles (3D model) | Sean Buckley, Poly Haven | https://polyhaven.com/a/round_spectacles | CC0 1.0 | No | `.../models/round-spectacles.glb` (148 KB) | As above, 512 px textures. |
| Vintage Stapler (3D model) | Mateusz Sadek, Poly Haven | https://polyhaven.com/a/vintage_stapler | CC0 1.0 | No | `.../models/vintage-stapler.glb` (133 KB) | As above, 512 px. |
| Clipboard (3D model) | ProgrammerOnCoffee, Poly Haven | https://polyhaven.com/a/clipboard | CC0 1.0 | No | `.../models/clipboard.glb` (169 KB) | As above, 1024 px. |
| Magnifying Glass 01 (3D model) | Nazar Borodavka, Poly Haven | https://polyhaven.com/a/magnifying_glass_01 | CC0 1.0 | No | `.../models/magnifying-glass.glb` (120 KB) | As above, 1024 px. |
| Binder Notebook (3D model) | DaDrood, Poly Haven | https://polyhaven.com/a/binder_notebook | CC0 1.0 | No | `.../models/binder-notebook.glb` (147 KB) | As above, 512 px. |
| Stationery Supplies (3D model) | Mateusz Sadek, Poly Haven | https://polyhaven.com/a/stationery_supplies | CC0 1.0 | No | `.../models/stationery-supplies.glb` (101 KB) | As above, 512 px. |
| Cardboard Box 01 (3D model) | Rahul Chaudhary, Poly Haven | https://polyhaven.com/a/cardboard_box_01 | CC0 1.0 | No | `.../models/archive-box.glb` (167 KB) | As above, 512 px. |
| Mantel Clock 01 (3D model) | Yann Kervran, Rico Cilliers, Poly Haven | https://polyhaven.com/a/mantel_clock_01 | CC0 1.0 | No | `.../models/mantel-clock.glb` (185 KB) | As above, 512 px. |
| Book Encyclopedia Set 01 (3D model) | John Malcolm, Poly Haven | https://polyhaven.com/a/book_encyclopedia_set_01 | CC0 1.0 | No | `.../models/book-set.glb` (341 KB) | As above, 512 px, mesh simplified (36k to 20k triangles). |
| Fireplace (HDRI) | Greg Zaal, Poly Haven | https://polyhaven.com/a/fireplace | CC0 1.0 | No | `public/assets/redesign/hdri/fireplace-1k.hdr` (1.5 MB), `fireplace-256.hdr` (104 KB); original `assets-src/redesign/hdri/` | 256 x 128 copy made with ImageMagick, still Radiance RGBE. |
| Monochrome Studio 02 (HDRI) | Grzegorz Wronkowski, Poly Haven | https://polyhaven.com/a/monochrome_studio_02 | CC0 1.0 | No | `.../hdri/monochrome-studio-02-256.hdr` (103 KB); 1k original in `assets-src/redesign/hdri/` only | Downscaled to 256 x 128. The 1k file is not shipped (3D weight). |
| Dark Wood (texture) | Dario Barresi, Dimitrios Savva, Rico Cilliers, Poly Haven | https://polyhaven.com/a/dark_wood | CC0 1.0 | No | `public/assets/redesign/textures/dark-wood-{diff,nor-gl,rough}-1024.webp` | JPEG 1k to WebP. |
| Brown Leather (texture) | Rob Tuytel, Poly Haven | https://polyhaven.com/a/brown_leather | CC0 1.0 | No | `.../textures/brown-leather-{albedo,nor-gl}-1024.webp`, `brown-leather-rough-512.webp` | JPEG 1k to WebP; roughness reduced to 512 px. |
| Paper 001 (texture) | ambientCG (Lennart Demes) | https://ambientcg.com/view?id=Paper001 | CC0 1.0 | No | `.../textures/paper001-{color,normal,rough}-1024.webp`; original `assets-src/redesign/textures/Paper001/` | JPEG 1k to WebP. |
| Paper 006 (texture) | ambientCG (Lennart Demes) | https://ambientcg.com/view?id=Paper006 | CC0 1.0 | No | `.../textures/paper006-{color,rough}-1024.webp`, `paper-grain-384.webp` | Colour and roughness to WebP (its normal map is flat, not shipped). `paper-grain-384.webp` is derived: greyscale, high-pass, levels, 384 px, seamless, mean 50% grey for CSS blending. |
| "Vintage lamp and books" (photograph) | Jez Timms (Unsplash upload) | https://commons.wikimedia.org/wiki/File:Vintage_lamp_and_books_(Unsplash).jpg | CC0 1.0 | No | `public/assets/redesign/photos/desk-lamp-night-{2400,1200}.{avif,webp}`; original `assets-src/redesign/photos/desk-lamp-night-original.jpg` | Cropped to 3:2, one light warm grade (saturation 80%, red +3.5%, blue -8%, soft contrast), resized and encoded. Same treatment for every photograph below. |
| "Legal Contract & Signature - Warm Tones" (photograph) | Blogtrepreneur | https://commons.wikimedia.org/wiki/File:Legal_Contract_%26_Signature_-_Warm_Tones.jpg (from https://www.flickr.com/photos/143601516@N03/28108832021) | CC BY 2.0 | **Yes**: "Photo: Blogtrepreneur, CC BY 2.0" near the picture or on `/resources` | `.../photos/contract-lamplight-{2400,1200}.*` | Cropped to 3:2, graded. |
| "Reading room of the Bibliothèque Sainte-Geneviève in 2016" (photograph) | John Towner (Unsplash upload) | https://commons.wikimedia.org/wiki/File:Reading_room_of_the_Biblioth%C3%A8que_Sainte-Genevi%C3%A8ve_in_2016.jpg | CC0 1.0 | No | `.../photos/reading-room-arches-{2400,1200}.*` | Graded. |
| "Impressive library collection" (photograph) | Mike Wilson (Unsplash upload) | https://commons.wikimedia.org/wiki/File:Impressive_library_collection_(Unsplash).jpg | CC0 1.0 | No | `.../photos/library-hall-night-{2400,1200}.*` | Graded. |
| "Account-book of Thomas Mister" (photograph of a 1766 manuscript) | Wellcome Collection, image L0050229 | https://commons.wikimedia.org/wiki/File:Account-book_of_Thomas_Mister_Wellcome_L0050229.jpg | CC BY 4.0 | **Yes**: "Wellcome Collection, CC BY 4.0" | `.../photos/account-book-1766-{1600,800}.*` | Graded, resized (portrait). |
| "Minskie gubernskie vedomosti" no. 44, 1895, p. 6: statement of accounts of the Minsk Commercial Bank (scan) | Minsk provincial printing office; digital reproduction Museum of the National Bank of the Republic of Belarus | https://commons.wikimedia.org/wiki/File:Minskie-gubernskie-vedomosti--1895-44-6.jpg | Public domain (age) | No (credited anyway) | `.../photos/printed-accounts-1895-{1600,800}.*` | Cropped to the balance-sheet column (4:5), graded. |
| "Reading Glasses" (photograph) | James Sutton (Unsplash upload) | https://commons.wikimedia.org/wiki/File:Reading_Glasses_(Unsplash).jpg | CC0 1.0 | No | `.../photos/glasses-on-page-{1600,800}.*` | Graded. |
| "Getting cozy with a book" (photograph) | Alice Hampson (Unsplash upload) | https://commons.wikimedia.org/wiki/File:Getting_cozy_with_a_book_(Unsplash).jpg | CC0 1.0 | No | `.../photos/hand-turning-page-{1600,800}.*` | Graded. |
| "Plan a lifetime adventure" (photograph) | Glenn Carstens-Peters (Unsplash upload) | https://commons.wikimedia.org/wiki/File:Plan_a_lifetime_adventure_(Unsplash).jpg | CC0 1.0 | No | `.../photos/hand-checklist-{1600,800}.*` | Graded. |
| "Archive storage" (photograph) | Samuel Zeller (Unsplash upload) | https://commons.wikimedia.org/wiki/File:Archive_storage_(Unsplash).jpg | CC0 1.0 | No | `.../photos/archive-aisle-{1600,800}.*` | Graded. |
| "Boston Public Library, Boston, United States" (photograph) | Sanwal Deen (Unsplash upload) | https://commons.wikimedia.org/wiki/File:Boston_Public_Library,_Boston,_United_States_(Unsplash).jpg | CC0 1.0 | No | `.../photos/card-catalogue-{1600,800}.*` | Graded. |
| "20170922-OSEC-LSC-0197" (photograph, Houston Food Bank warehouse) | U.S. Department of Agriculture | https://commons.wikimedia.org/wiki/File:20170922-OSEC-LSC-0197_(36625258914).jpg | Public domain (US federal government work) | No (credited anyway) | `.../photos/warehouse-racking-{1600,800}.*` | Right edge cropped off to remove wall posters and a sign; graded. USDA/TEFAP box labels remain (government programme marks, not retail brands). |
| "Starting line" (photograph) | Kolleen Gladden (Unsplash upload) | https://commons.wikimedia.org/wiki/File:Starting_line_(Unsplash).jpg | CC0 1.0 | No | `.../photos/running-track-{1600,800}.*` | Graded. |
| Magic UI component sources (flickering-grid, scroll-based-velocity, particles, dock, lens, marquee, text-reveal, scroll-progress) | Magic UI | https://github.com/magicuidesign/magicui | MIT (file `assets-src/redesign/components/magicui/LICENSE.md`) | Keep the notice with any copied source | `assets-src/redesign/components/magicui/*.tsx.txt` (reference copies, not wired in yet) | None yet. |
| Motion-Primitives component sources (tilt, text-scramble, image-comparison, scroll-progress) | ibelick | https://github.com/ibelick/motion-primitives | MIT (file `assets-src/redesign/components/motion-primitives/LICENCE.md`) | Keep the notice with any copied source | `assets-src/redesign/components/motion-primitives/*.tsx.txt` (reference copies, not wired in yet) | None yet. |

### Where each asset is used since phase 2 (6 December 2026)

| Asset | Page and role | Visible credit |
|---|---|---|
| "Legal Contract & Signature - Warm Tones" (`contract-lamplight`) | `/experiments` hero, hanging figure beside the headline | "Photo: Blogtrepreneur, CC BY 2.0" in the caption and on `/resources` |
| "Account-book of Thomas Mister" (`account-book-1766`) | `/results` hero, portrait plate | "Wellcome Collection, CC BY 4.0" in the caption and on `/resources` |
| "Reading room of the Bibliothèque Sainte-Geneviève" (`reading-room-arches`) | `/methodology` hero, right half (16:9 figure on phones) | Caption (John Towner, CC0) |
| "Archive storage" (`archive-aisle`) | `/resources` hero, framed plate | Caption (Samuel Zeller, CC0) |
| Minsk Commercial Bank statement, 1895 (`printed-accounts-1895`) | Home, "What a 10-K is": now a hanging figure beside the filing sizes instead of a background behind them | Caption |
| Fireplace HDRI (256), Dark Wood, Paper 001 normal and roughness | Home pipeline scene (`story/FilingScene.tsx`): environment light, desk, paper relief on the chunks | `/resources` |
| Presentation (`/presentation/`, phase 3) | Slide 1 `desk-lamp-night` (fallback for the 3D desk); 3 `printed-accounts-1895`; 5 `hand-turning-page` (fallback); 7 `contract-lamplight`; 8 `warehouse-racking` and `running-track` (Costco and Nike, no logos); 11 `hand-checklist`; 15 `glasses-on-page`; 17 `account-book-1766`; 18 `library-hall-night`. 3D desk (`deck/DeskScene.tsx`): wooden table, desk lamp, round spectacles, stationery supplies, fireplace HDRI (256), dark wood | On the slide: "Photo: Blogtrepreneur, CC BY 2.0" (slide 7) and "Wellcome Collection, CC BY 4.0" (slide 17); the rest on `/resources` |
| Magic UI Animated Beam (adapted again) | `/methodology` architecture connections, measured with a ResizeObserver | `/resources` |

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
| *Redesign candidates, 6 December 2026:* | | | |
| Poly Haven Metal Office Desk, Steel Frame Shelves 01, Tea Set 01, Vintage Wooden Drawer 01, Wooden Bookshelf Worn | https://polyhaven.com/a/metal_office_desk (and siblings) | CC0 1.0 | Downloaded and kept in `assets-src/redesign/models-polyhaven/`, not shipped: modern office or kitchen props off the "reading room" direction, or large furniture the scene does not need. |
| Rawpixel CC0 photographs (magnifying glass on newspaper, stock tables with a pen, paper stacks, old books, running track) | https://www.rawpixel.com (via Openverse) | CC0 1.0 | Only 1024 px previews are downloadable without an account; too small for 1600/2400 px. Several are Pexels re-hosts. |
| StockSnap CC0 photographs (writing, notepads, reading lamp) | https://stocksnap.io (via Openverse) | CC0 1.0 | Openverse links to 960 px previews; the photo pages answer HTTP 403 to automated requests. |
| Pexels originals of the rawpixel re-hosts (e.g. photo 943093, magnifier on newspaper) | https://www.pexels.com | Pexels License | Pages blocked automated access (HTTP 403); not pursued further. |
| "Elementary My Dear Watson", magnifier over printed tables, by Mike Finn | https://commons.wikimedia.org/wiki/File:Elementary_My_Dear_Watson_-_Flickr_-_muffinn.jpg | CC BY 2.0 | Good light, but the table under the lens is the periodic table of elements: wrong subject, and it reads instantly. |
| "Newsstand" by Philip Strong | https://commons.wikimedia.org/wiki/File:Newsstand_(Unsplash).jpg | CC0 1.0 | "The Wall Street Journal" masthead and rack sign are legible: a trademark. |
| The Portico Library Reading Room, by Michael D Beckwith | https://commons.wikimedia.org/wiki/File:The_Portico_Library_Reading_Room.jpg | CC0 1.0 | Fine, but a 41 MB portrait original and a domestic, cluttered room; the Sainte-Geneviève and library-hall pictures do the job better. |
| SLUB Dresden reading room; State Library Victoria; Chantilly library | Wikimedia Commons | CC BY 2.5 / CC0 / CC0 | Bright daylight interiors (SLUB, Victoria) or a third library interior with the same role (Chantilly). |
| MET and Museums Victoria account-book ledgers (open, on grey) | Wikimedia Commons, https://collections.museumsvictoria.com.au/items/260701 | CC0 / CC BY 4.0 | Catalogue shots on a grey sweep; the Thomas Mister book on black is more dramatic and covers the same idea. |
| Other library, glasses and book photographs (Unsplash uploads on Commons) | Wikimedia Commons | CC0 1.0 | Looked at in contact sheets: people's faces, readable book titles (e.g. Tennyson), bright white desks with laptops, or redundant with the chosen set. |
| USDA warehouse photos with workers; "Warehouse filled with stacked pallets" by Shixart1985 | Wikimedia Commons | Public domain / CC BY 2.0 | Identifiable people; the CC BY one is portrait and colder than the chosen USDA racking shot. |
| Public-domain engravings (counting house, scales, ledger ornaments) | The Met, Smithsonian, Wikimedia Commons | CC0 / PD | Not searched in depth after the photograph set filled the slots; nothing on the contact sheets reached the bar. The illustrations folder is empty on purpose. |
| LottieFiles, Rive (re-checked for the redesign) | https://lottiefiles.com , https://rive.app/marketplace | Per file | Same verdict as above: each adds a runtime (lottie-web about 250 KB, Rive WASM about 150 KB+) for effects the installed Motion library and three.js already cover. |
| Sketchfab and Spline (re-checked) | https://sketchfab.com , https://spline.design | Per model / scene | Sketchfab downloads need the owner's login; Spline needs an account and its runtime. Five downloadable CC BY Sketchfab models are listed below for the owner. |

## Sources that could not be reached by automation

- Unsplash: browser check, HTTP 401. Not needed.
- SVG Repo: security checkpoint, HTTP 429. Replaced by Simple Icons.
- Spline's old community URL (`spline.design/community`) returned 404; `community.spline.design` loaded.
- Icons8's licence page returned 403 to curl and loaded in the browser.

Everything else (Poly Haven API, ambientCG API, Magic UI registry, GitHub raw files, unpkg, Kenney, Quaternius,
Poly Pizza, Sketchfab, itch.io, LottieFiles, Rive, Pexels, unDraw, Aceternity UI, React Bits) answered normally.

Redesign pass (6 December 2026):

- Pexels and StockSnap photo pages: HTTP 403 to automated requests. Skipped.
- Rawpixel: full-size downloads need an account; only 1024 px previews. Skipped.
- Openverse thumbnail proxy failed (HTTP 400) for most Wikimedia images; thumbnails were taken from Commons instead.
- Wikimedia Commons API: rate-limited (HTTP 429) after bursts; worked with pauses. Openverse, Poly Haven and the
  Sketchfab search API answered normally.

## Owner to fetch (needs a Sketchfab login; all downloadable, CC BY 4.0, credit the author)

| Model | Author | URL | Triangles | Why |
|---|---|---|---|---|
| Banker Lamp | metagrundierung | https://sketchfab.com/3d-models/banker-lamp-9c97e41b7e4345ecb3796500e036eae7 | 8,122 | A green-shade banker's lamp is the archetypal reading-room light; lighter than the arm lamp. |
| 1920's Hotel Leather Ledger | Nicholas Record | https://sketchfab.com/3d-models/1920s-hotel-leather-ledger-fdeed37ffb9e4cdfa40e44a5f2ca5c53 | 86 | A closed ledger prop, nearly free in weight. |
| Paper Stack | Vivify Productions | https://sketchfab.com/3d-models/paper-stack-e8b337d31a5a44eaa7265c2dbc63fc1c | 18,792 | A neat stack of printed sheets for "the filing" on the desk. |
| Pile Of Papers | dev.mansaf | https://sketchfab.com/3d-models/pile-of-papers-1c869363f677412aaafe0acc777b1392 | 220,208 | Messier archive pile; heavy, would need simplifying. |
| Old Filing Cabinet | Mik Santos | https://sketchfab.com/3d-models/old-filing-cabinet-89729ff6718840d6a10e5ea20d6904ce | 3,642 | Archive / retrieval stage backdrop. |

Check each page's licence before use (the search API reported CC Attribution for all five).

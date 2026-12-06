# Redesign asset manifest ("The reading room")

Shipped files live in `public/assets/redesign/` (URL prefix `/assets/redesign/`). Untouched originals are in
this folder (`assets-src/redesign/`). Licences were read on each asset's own page on 6 December 2026; full
credit rows are in `website/ASSET_CREDITS.md`. Status: complete (models, HDRIs, textures, 13 photographs).

## 3D models (GLB)

**All GLBs are meshopt-compressed with WebP textures. The loader needs the decoder:**

```ts
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);   // drei: useGLTF(url, false, true) also wires meshopt
```

All models are Y-up, in metres (real-world scale, as photoscanned), origin at the base of the object on its
footprint (y min = 0 except where noted). Previews: `assets-src/redesign/previews/<name>.png`, contact sheet
`previews/glb-sheet.png`, measured stats `previews/stats.json`. All CC0 1.0 from Poly Haven (licence:
https://polyhaven.com/license). Credit line format: "<Name> by <author>, Poly Haven, CC0".

| File | Bytes | Triangles | Size W x H x D (m) | What it is | Suggested use | Author / page | Colour notes |
|---|---|---|---|---|---|---|---|
| `models/wooden-table.glb` | 232,188 | 950 | 1.80 x 0.55 x 0.66 | Long low antique wooden table, turned legs | The desk surface of the hero still life; scale camera so only the top and front edge show | Ethan Place, https://polyhaven.com/a/WoodenTable_01 | Warm honey-brown wood, worn top |
| `models/desk-lamp.glb` | 502,116 | 19,630 | 0.20 x 0.89 x 0.61 (y min -0.09) | Articulated arm desk lamp; separate `desk_lamp_arm_01_light` material for the bulb/shade interior | The key light: put a SpotLight at the shade, amber `#F2A531`; emissive on the light material | Yann Kervran, Kuutti Siitonen, https://polyhaven.com/a/desk_lamp_arm_01 | Saturated orange-red enamel; may want material colour pushed toward dark ink/brass to suit palette |
| `models/office-notepads.glb` | 73,052 | 89 | 1.10 x 0.02 x 0.66 (spread layout) | 11 flat paper notepads / sticky pads laid out in a grid | Pick individual sheets (one mesh; split by UV or use as a scattered paper layer) | Ulan Cabanilla, https://polyhaven.com/a/office_notepads | Cream and yellow paper |
| `models/round-spectacles.glb` | 147,952 | 8,412 | 0.16 x 0.05 x 0.15 (y centred) | Round wire spectacles with glass material | Reading-glasses prop resting on the filing | Sean Buckley, https://polyhaven.com/a/round_spectacles | Dark metal frame, tinted glass |
| `models/vintage-stapler.glb` | 133,352 | 4,096 | 0.21 x 0.10 x 0.05 | 1950s stapler | Small desk prop | Mateusz Sadek, https://polyhaven.com/a/vintage_stapler | Green enamel + chrome (green echoes ledger green) |
| `models/clipboard.glb` | 168,856 | 4,172 | 0.23 x 0.04 x 0.34 | Hardboard clipboard with steel clip | Holder for a filing page texture (lay a plane with real 10-K text on it) | ProgrammerOnCoffee, https://polyhaven.com/a/clipboard | Brown hardboard |
| `models/magnifying-glass.glb` | 120,012 | 5,377 | 0.13 x 0.27 x 0.03 (stands upright as authored; lay flat by rotating X -90deg) | Magnifying glass, wooden handle, glass lens material | "Retrieval" metaphor: slide across the page; lens over the evidence row | Nazar Borodavka, https://polyhaven.com/a/magnifying_glass_01 | Dark brass rim, wood handle |
| `models/binder-notebook.glb` | 146,696 | 12,041 | 0.58 x 0.03 x 0.20 (two pieces side by side) | Leather binder notebooks, open and closed | Desk dressing | DaDrood, https://polyhaven.com/a/binder_notebook | Dark brown leather, cream pages |
| `models/stationery-supplies.glb` | 100,964 | 3,585 | 0.30 x 0.16 x 0.08 (y min -0.07) | Pencils, pens, eraser and a brass pencil cup | Desk dressing near the lamp | Mateusz Sadek, https://polyhaven.com/a/stationery_supplies | Mixed; brass cup catches amber light |
| `models/archive-box.glb` | 166,912 | 15,334 | 0.39 x 0.34 x 0.52 | Taped, worn cardboard box | "The filings arrive" / archive section | Rahul Chaudhary, https://polyhaven.com/a/cardboard_box_01 | Kraft brown |
| `models/mantel-clock.glb` | 185,484 | 15,452 | 0.34 x 0.16 x 0.13 | Wooden mantel clock with glass | Optional: "fiscal year" / latency section | Yann Kervran, Rico Cilliers, https://polyhaven.com/a/mantel_clock_01 | Dark walnut, cream dial |
| `models/book-set.glb` | 341,076 | 20,134 (simplified) | 0.55 x 0.24 x 0.16 | Row of leather-bound encyclopedia volumes | Background shelf dressing | John Malcolm, https://polyhaven.com/a/book_encyclopedia_set_01 | Tan leather spines, gold bands |

Total 3D: 12 GLBs, about 2.2 MB. Textures inside are 1024 px for table, lamp, notepads, clipboard, magnifier;
512 px for the rest. Unused originals kept but not shipped: metal_office_desk, steel_frame_shelves_01,
tea_set_01, vintage_wooden_drawer_01, wooden_bookshelf_worn (off-direction or redundant).

## HDRIs (Radiance .hdr, load with three's `HDRLoader` then PMREM)

| File | Bytes | Size | What it is | Use | Page |
|---|---|---|---|---|---|
| `hdri/fireplace-1k.hdr` | 1,529,229 | 1024x512 | Warm interior lit by a fireplace: low-key, amber | The night desk: reflections + soft fill. Lazy-load after first paint | Greg Zaal, https://polyhaven.com/a/fireplace |
| `hdri/fireplace-256.hdr` | 103,633 | 256x128 | Same, downscaled (ImageMagick, still RGBE) | Default env map for reflections; enough for small props | |
| `hdri/monochrome-studio-02-256.hdr` | 103,363 | 256x128 | Neutral grey studio with soft boxes, downscaled | Paper (light) sections: neutral reflections | Grzegorz Wronkowski, https://polyhaven.com/a/monochrome_studio_02 |

All CC0 (Poly Haven). Prefer the 256 versions; the 1k only if a large reflective surface needs it. The studio 1k
(1.56 MB) is kept in `assets-src/redesign/hdri/` but not shipped, to keep the 3D library near 4 MB.

## Textures (WebP, 1024 unless stated; tileable)

| File | Bytes | Use | Source / licence |
|---|---|---|---|
| `textures/dark-wood-{diff,nor-gl,rough}-1024.webp` | 125,546 / 8,878 / 105,202 | Desk top override (darker than the table's own) | Dark Wood, Poly Haven, CC0, https://polyhaven.com/a/dark_wood |
| `textures/brown-leather-{albedo,nor-gl}-1024.webp`, `brown-leather-rough-512.webp` | 168,928 / 124,894 / 73,494 | Desk blotter / leather pad under the filing | Brown Leather, Rob Tuytel, Poly Haven, CC0, https://polyhaven.com/a/brown_leather |
| `textures/paper001-{color,normal,rough}-1024.webp` | 18,670 / 121,548 / 100,006 | White printing paper (colour is 1024x600) for filing pages in 3D | Paper 001, ambientCG, CC0, https://ambientcg.com/view?id=Paper001 |
| `textures/paper006-{color,rough}-1024.webp` | 88,382 / 57,854 | Kraft / manila paper (folders, envelopes) | Paper 006, ambientCG, CC0, https://ambientcg.com/view?id=Paper006 |
| `textures/paper-grain-384.webp` | 15,128 | Seamless neutral-grey (mean 50%) paper grain for CSS: `background: url(...) repeat; mix-blend-mode: multiply/soft-light; opacity: .25-.5` on the paper surface | Derived from Paper 006 (high-pass, greyscale), CC0 |

Paper 006's normal map is flat (no information) and was not shipped.

## Photographs

Use through `<Photo name="..." alt="..." />` (registry `src/lib/photos.ts`, generated by
`node scripts/photo-index.mjs`; re-run it after adding or removing files). Every file is
`photos/<slug>-<width>.{avif,webp}`. Heroes have 2400 and 1200 px widths, supporting pictures 1600 and 800.
All have been given one light grade (saturation 80%, red +3.5%, blue -8%, soft sigmoidal contrast), so
they sit together warm and slightly faded; `<Photo grade>` adds the site's CSS grade on top. Untouched
originals: `assets-src/redesign/photos/<slug>-original.jpg` (the four over 3 MB are git-ignored).
Contact sheet: `previews/photo-sheet.jpg`. No visible logos; no identifiable faces.

| Slug | Role | Size (largest) | Bytes (avif L / webp L / avif S / webp S) | What it shows | Suggested use | Focal point | Colour | Licence | Credit line |
|---|---|---|---|---|---|---|---|---|---|
| `desk-lamp-night` | hero | 2400x1600 | 92,633 / 168,622 / 25,192 / 41,182 | Brass table lamp lit in darkness beside a stack of old books and a silver jug; most of the frame is near-black | Night hero: headline on the black left/bottom; the lamp is the "signal amber" | Lamp shade, centre-right (about 62% x, 40% y) | Near-black with warm gold | CC0 1.0 (Unsplash upload, pre-2017 licence) | "Vintage lamp and books" by Jez Timms, CC0, via Wikimedia Commons |
| `contract-lamplight` | hero | 2400x1600 | 77,685 / 118,140 / 31,440 / 46,122 | Fountain pen on printed contract pages under a single pool of light, vignetted | "What the model reads": paper under a lamp; the word CONTRACT is legible | Pen nib and lit area, centre (50%, 45%) | Cream centre, blue-grey teal edges | CC BY 2.0 | "Legal Contract & Signature - Warm Tones" by Blogtrepreneur (www.blogtrepreneur.com), CC BY 2.0, via Wikimedia Commons |
| `reading-room-arches` | hero | 2400x1600 | 167,731 / 359,706 / 61,309 / 133,612 | Iron-arched reading room of the Bibliothèque Sainte-Geneviève, Paris; tiny distant readers | Section opener for "the corpus" / methods; full-bleed | Vanishing point of the arches, centre (50%, 55%) | Stone cream, iron grey, warm wood | CC0 1.0 | "Reading room of the Bibliothèque Sainte-Geneviève in 2016" by John Towner, CC0, via Wikimedia Commons |
| `library-hall-night` | hero | 2400x1350 (16:9) | 168,181 / 382,274 / 54,688 / 121,402 | Long galleried library hall with lit lamps and a skylight grid, low-key | Night section opener; scroll-scrubbed zoom down the hall | Far end of the hall, centre (50%, 55%) | Black and amber gold | CC0 1.0 | "Impressive library collection" by Mike Wilson, CC0, via Wikimedia Commons |
| `account-book-1766` | supporting | 1600x1988 (portrait) | 147,884 / 270,268 / 53,014 / 98,310 | A 1766 handwritten account book: two pages of entries with pounds/shillings/pence columns, on black | "Columns of figures": next to the extraction step; crop with `ratio` to a strip of figures | Right-hand figure columns (80% x) | Parchment yellow on black | CC BY 4.0 | "Account-book of Thomas Mister" (1766), Wellcome Collection (L0050229), CC BY 4.0, via Wikimedia Commons |
| `printed-accounts-1895` | supporting | 1600x2000 (portrait) | 198,180 / 497,774 / 54,119 / 138,112 | Printed "Statement of accounts of the Minsk Commercial Bank, 1 June 1895" (Assets/Liabilities) from a provincial gazette, Cyrillic | The 19th-century 10-K: a balance sheet in print. Pairs with the filing explorer | Title block and Assets table, upper-left (30%, 25%) | Aged newsprint, sepia | Public domain (age) | "Minskie gubernskie vedomosti" no. 44, 1895, p. 6; digital reproduction Museum of the National Bank of the Republic of Belarus; public domain, via Wikimedia Commons |
| `glasses-on-page` | supporting | 1600x1067 | 10,386 / 20,242 / 4,847 / 8,100 | Reading glasses resting on a printed page, very shallow focus, mostly soft cream | Paper section background under text; extremely light | Hinge of the glasses, centre-right (60%, 45%) | Pale cream, grey-black frame | CC0 1.0 | "Reading Glasses" by James Sutton, CC0, via Wikimedia Commons |
| `hand-turning-page` | supporting | 1600x1067 | 29,826 / 52,008 / 11,968 / 19,838 | Hands turning the pages of a book in side light; no face | Human-review / "reading the filing" | Fingers and page edge, left-centre (35%, 55%) | White pages, dark warm surround | CC0 1.0 | "Getting cozy with a book" by Alice Hampson, CC0, via Wikimedia Commons |
| `hand-checklist` | supporting | 1600x1065 | 21,195 / 35,018 / 9,764 / 15,280 | A hand ticking boxes on a checklist in a notebook | Scoring / evaluation rubric section | Pen tip on the ticked box (65%, 60%) | Cream paper, teal-grey shadow | CC0 1.0 | "Plan a lifetime adventure" by Glenn Carstens-Peters, CC0, via Wikimedia Commons |
| `archive-aisle` | supporting | 1600x1067 | 46,625 / 85,432 / 19,582 / 36,366 | Archive aisle between grey shelves of boxes and binders, bright end | "The filings": corpus / storage / retrieval | Vanishing point, centre (50%, 50%) | Cool grey turned neutral-warm | CC0 1.0 | "Archive storage" by Samuel Zeller, CC0, via Wikimedia Commons |
| `card-catalogue` | supporting | 1600x978 | 82,237 / 250,138 / 24,250 / 58,974 | Wall of wooden card-catalogue drawers with brass pulls, Boston Public Library | Retrieval / chunk index metaphor (drawers = chunks); click-to-open interaction backdrop | Whole grid; the one lighter drawer centre (50%, 45%) | Oak brown, brass | CC0 1.0 | "Boston Public Library, Boston, United States" by Sanwal Deen, CC0, via Wikimedia Commons |
| `warehouse-racking` | supporting | 1600x1067 | 79,528 / 229,696 / 25,495 / 59,080 | Low-angle view of tall pallet racking with shrink-wrapped boxes (a food bank warehouse); no retailer branding | Nod to Costco (warehouse club) without logos | Racking diagonal from bottom-left to top-right | Warm sodium light, blue/orange steel | Public domain (US government work, USDA) | "20170922-OSEC-LSC-0197" (Houston Food Bank warehouse), U.S. Department of Agriculture, public domain, via Wikimedia Commons |
| `running-track` | supporting | 1600x1067 | 61,197 / 111,760 / 13,808 / 23,878 | Red running-track lanes with white lane numbers 9, 10, 11 | Nod to Nike (sport) without logos | Numerals, centre (50%, 60%) | Brick red and white (strongest colour in the set: grade "low" or duotone on night sections) | CC0 1.0 | "Starting line" by Kolleen Gladden, CC0, via Wikimedia Commons |

Totals: 13 photographs, 52 files, about 4.9 MB across all sizes (AVIF alone about 1.6 MB). Hero 2400 AVIF:
78-168 KB (all under the 220 KB target).

## Not shipped / notes for the owner

- Illustrations folder is empty: no public-domain engraving was good enough to justify a slot (see
  ASSET_CREDITS.md, rejected list).
- Sketchfab (CC BY, downloadable but needs a login, so not fetched): see "Owner to fetch" in ASSET_CREDITS.md.
- Component sources in `components/magicui` and `components/motion-primitives` are MIT (licence files beside
  them). None is wired in yet; they are there for the frontend lead to adapt.

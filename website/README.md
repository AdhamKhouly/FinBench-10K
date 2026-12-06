# FinBench-10K website

Static research site for FinBench-10K: "From financial filings to financial intelligence".
Next.js (App Router, TypeScript strict, static export), Tailwind CSS, Motion, and two React Three Fiber scenes.
Design system and component rules: [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md); art direction: [DESIGN_DIRECTION.md](DESIGN_DIRECTION.md).
There is no backend and no API call at run time.

| Route | What it is |
|---|---|
| `/` | Scroll-driven story: 3D still-life hero, the plausible-numbers problem, filing sizes, four context strategies, the 3D pipeline with real retrieved chunks, findings and frontier, two case files, limits |
| `/filings` | Filing explorer: each question on its page of the frozen 10-K, find-the-number, expected answer and derivation, results by experiment (`?q=C03` deep link) |
| `/experiments` | Experiment Explorer: E0 to E4, context sizes, measured results, real saved answers (`?e=E3` deep link) |
| `/results` | Results dashboard with filters, computed from the canonical runs |
| `/methodology` | Pipeline stepper, the three n8n workflows, scoring layers, definitions |
| `/presentation` | Presentation Mode: HTML slides, narration, captions, transcript, notes (`?slide=7` deep link) |
| `/resources` | Downloads, source filings, reproduction commands, AI disclosure, licences |

## Run

```bash
cd website
npm install
npm run dev          # syncs the data, then serves http://localhost:3000
```

## Build

```bash
npm run build        # runs scripts/sync-data.mjs first (prebuild), then writes the static site to out/
npm run start        # serves out/ on http://localhost:4173
```

## Where the numbers come from

No result is typed into a component. `scripts/sync-data.mjs` copies the verified files into the site:

| Source in the repository | Synced to | Used for |
|---|---|---|
| `results/final/metrics.json`, `canonical_runs.json` | `src/data/` | Every figure, chart and example answer |
| `frozen/MANIFEST.json` | `src/data/filings.json` (public SEC facts only) | Filing sizes, dates, EDGAR links |
| `frozen/costco_fy2026.txt` | `src/data/filing_excerpt.json` | The income-statement rows on the home page |
| `frozen/*.txt`, `data/answer_key.csv` (question id, evidence quotes, line hints, formulas only), `docs/ANSWER_KEY_AUDIT.md` | `src/data/filing_explorer.json` | 13 to 24 real lines around each evidence quote for all 8 questions; the three "revenue" rows |
| `frozen/*.txt` + `metrics.json` retrieval | `src/data/retrieval_chunks.json` | Text of the chunks retrieved for C01 and C03, and the missed segment rows |
| `workflows/WF-*.json` | `src/data/workflows.json` (node names and types only, no credentials or parameters) | Methodology page |
| `docs/diagrams/WF-*.png`, `docs/screenshots/n8n-*.png` | `public/diagrams/`, `public/n8n/` | Methodology page (shown only if present) |
| `presentation/deck.json` | `src/data/deck.json` | Slides |
| `presentation/narration_manifest.json`, `audio/`, `captions/`, `transcripts/` | `src/data/narration.json`, `public/narration/` | Narration, captions, transcript |
| `presentation/FinBench-10K.pptx`, `.pdf`, `report/FinBench-10K_Report.pdf`, `_Memo.pdf` | `public/downloads/`, `src/data/downloads.json` | Download links (only for files that exist) |

The script refuses to copy text that contains a spreadsheet link, an e-mail address, a cloud project id or a
university web address. A source that is missing never deletes an existing synced copy, so the synced files
can be committed and the site builds without the rest of the repository.

When filters are combined on the dashboard, figures are recomputed in the browser by `src/lib/aggregate.ts`,
which follows the definitions in `tools/build_final_results.py`. `npm run test:data` checks that code against
every slice published in `metrics.json` (2,520 values in 90 slices).

After the results, deck, audio or documents change: `npm run sync`, review the diff in `src/data/` and
`public/`, then rebuild.

## Test

```bash
npm run lint
npm run typecheck
npm run test:data                 # aggregation against metrics.json (Node test runner)
npm run build
npx playwright install            # once, to get Chromium, Firefox and WebKit
npx playwright test               # runs against out/ on port 4173, five browser projects
npm run screenshots               # with `npm run start` running; writes docs/screenshots/website-*.png
```

Results of the last run are in [QA.md](QA.md).

## Deploy to Vercel

Nothing has been deployed. When the owner approves:

1. Commit `website/`, including `src/data/` and `public/` (the synced copies).
2. In Vercel, import the GitHub repository and set **Root Directory** to `website`. Framework preset: Next.js.
   Build command `npm run build`, output directory left at the default (the project uses `output: 'export'`).
3. Optional: set `NEXT_PUBLIC_SITE_URL` to the public address (used for canonical links, the sitemap and
   the social image). Without it the Vercel production URL is used.
4. Deploy a preview first and check `/presentation` (audio, captions) and `/results` on a phone.

On Vercel the build clones the whole repository, so the sync step refreshes the data from `../results` and
`../presentation`. If only `website/` is available, the committed copies are used.

No environment variables or secrets are needed. Do not add any.

## Structure

```
scripts/sync-data.mjs        data and asset sync (prebuild)
scripts/screenshots.mjs      page screenshots for docs/
scripts/review.mjs           viewport-by-viewport captures for visual review
scripts/shot.mjs             one targeted capture (element, pipeline step, phone, reduced motion), WebGL on
scripts/shot-transition.mjs  frames of a slide change
src/app/                     routes, metadata, sitemap, robots, og.png
src/components/              header, charts, explorer, dashboard, story (3D + SVG fallback), presentation
src/lib/                     typed data access, formatting, aggregation
src/data/                    synced JSON (generated, committed)
public/                      synced audio, captions, downloads, diagrams (generated, committed)
tests/unit/                  aggregation check
tests/e2e/                   Playwright tests
```

## Accessibility and motion

Skip link, landmarks, visible focus, labelled controls and table fallbacks for every chart. With
`prefers-reduced-motion`, or without WebGL, the home page shows a static drawing of the pipeline instead of
the 3D scene, and slide builds appear at once. The 3D code is fetched only when its section is near the
viewport. Narration never starts without a click, and there is one shared audio element, so two clips cannot
play at once.

Assets and licences: [ASSETS.md](ASSETS.md). Third-party assets and adapted component source, with what was
rejected and why: [ASSET_CREDITS.md](ASSET_CREDITS.md). Originals are kept in `assets-src/`, which is not shipped.

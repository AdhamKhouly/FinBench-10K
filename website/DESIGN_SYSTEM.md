# FinBench-10K design system

How the direction in [DESIGN_DIRECTION.md](DESIGN_DIRECTION.md) (a modern university AI and financial-analytics
project, 6 December 2026) is built. Read that file and [CONTENT_GUIDE.md](CONTENT_GUIDE.md) first; this file is
the what and where.

## 1. Tokens (`src/app/globals.css`)

**Surfaces.** Two classes set every surface-aware variable for everything inside them. Wrap each section in
one of them (or use `<Paper>` / `<Night>` from `ds.tsx`). Alternate them down a page: the change of surface is
the section break. `<body>` is `.night`. No background texture.

| Variable | `.night` | `.paper` | Utility |
|---|---|---|---|
| `--surface` / `-2` / `-3` | `#0b0f14` / `#121821` / `#19212c` | `#f5f7fa` / `#eceff4` / `#e1e6ed` | `bg-surface`, `bg-surface-2`, `bg-surface-3` |
| `--fg` | `#e8edf3` (16.3:1) | `#0e1621` (16.9:1) | `text-fg` |
| `--fg-soft` | `#b8c2ce` (10.7:1) | `#34404e` (9.8:1) | `text-soft` |
| `--fg-muted` | `#8e9aa9` (6.7:1) | `#566270` (5.8:1) | `text-muted` |
| `--line` / `--line-strong` | `#253041` / `#4f5f74` | `#d3d9e1` / `#0e1621` | `border-rule`, `border-[var(--line-strong)]` |
| `--good` (verdict: correct) | `#5fd0a0` (10.1:1) | `#126b42` (6.1:1) | `text-good` |
| `--bad` (verdict: wrong, missing) | `#ff8f80` (8.7:1) | `#b03224` (5.9:1) | `text-bad` |
| `--signal-text` (the accent as text) | `#8fb0ff` (9.0:1) | `#2a55c9` (6.0:1) | `text-signal` |
| `--good-fill` / `--bad-fill` (bars, dots) | `#3fb883` / `#e0533f` | `#1f8a57` / `#d0453a` | `bg-[var(--good-fill)]` |
| `--sheet` (a report page) | `#ffffff` | `#ffffff` | `.sheet` |

Contrast ratios are against `--surface`; all text pairs also pass 4.5:1 on `--surface-2`.

**Fixed colours** (`@theme static`, the same on both surfaces):

| Token | Value | Use |
|---|---|---|
| `--color-accent` / `--color-accent-deep` | `#6f9bff` / `#2a55c9` | The one accent: interaction and the AI flow. Fill on night / text and fill on paper. |
| `--color-amber` / `--color-amber-deep` | same values as the accent | **Legacy names.** Many components use `bg-amber`, `border-amber`, `text-amber`; they now render the accent. New code should say `accent`. |
| `--color-highlight` | `#f5b83d` | The highlighter on report evidence only (`.needle`, `.hl`, `.row-pick[data-state=right]`, the 3D answer row). Ink on it: `--color-paper-ink`. |
| `--color-green` / `-night`, `--color-vermilion` / `-night` | `#16774a` / `#5fd0a0`, `#c0392b` / `#ff8f80` | Verdicts where the surface is fixed. |
| `--color-night*`, `--color-paper*`, `--color-sheet`, `--color-paper-ink` | as the surfaces | A white sheet on a night section, and similar. |

Rules: one accent (cobalt). Amber only as a highlighter on report text. Green and red only where a result is
judged, always with a label or icon. Radii: 6 px on buttons and pictures, 8 px on panels, 4 px on small cells.
Hairlines instead of boxes where a rule will do.

**Type.** `next/font` in `layout.tsx`: Instrument Sans (`--font-instrument`) for `--font-display` and
`--font-sans`; IBM Plex Mono (`--font-plex-mono`) for `--font-mono`. The old names `--font-fraunces`,
`--font-schibsted`, `--font-newsreader`, `--font-plex-sans` are aliases of Instrument Sans.

| Class | Use | Size |
|---|---|---|
| `.display-xl` | The one hero line | clamp(2.5rem, 6.2vw, 5.9rem), weight 560 |
| `.display-l` | Section headline | clamp(2.05rem, 4.3vw, 3.9rem) |
| `.display-m` | Sub-section, page intro on inner pages | clamp(1.7rem, 2.9vw, 2.6rem) |
| `.display-s` | Card and figure titles | clamp(1.3rem, 1.8vw, 1.6rem), weight 550 |
| `.numeral` + `.numeral-xl` / `.numeral-l` | Big figures (tabular lining, weight 500) | up to 9.5rem |
| `.lede`, `.body`, `.small` | Intro paragraph, body (17 px), captions | |
| `.label` | Letterspaced mono section marker. `<Label n="03">What a 10-K is</Label>` | 0.7rem |
| `.fig` | Mono, tabular: any figure copied from a report | |
| `.link`, `.go` | Underlined link (accent underline); "go and look" link with a rule that lengthens | |

Headings: sentence case, no accented word.

**Figures.** `font-variant-numeric: tabular-nums` only where figures line up in columns: `.fig`, `td.fig`,
`.table-set td`, `.numeral`.

**Grid.** `.wrap` (max 84rem, fluid margins) and `.grid-12` (12 columns; children default to full width, place
them with `lg:col-span-*` / `lg:col-start-*`). Asymmetry is the default: headline in 7 columns, lede in 4
starting at 9 (`lg:col-span-4 lg:col-start-9 lg:self-end`). `.section-pad` for vertical rhythm; `.screen` for a
section that should fill a viewport.

**Motion.** `--ease-out` for everything; 400–900 ms. `.reveal` via `<Reveal>` moves and clips, never fades
(contrast stays AA mid-animation). `prefers-reduced-motion` collapses every transition and animation globally;
components that tell a story by scrolling (Handover, PipelineStory) render stills instead.

## 2. Components

| File | What | Notes |
|---|---|---|
| `components/ds.tsx` | `Paper`, `Night`, `Label`, `Rule`, `Chip`, `BigNumeral`, `Figure`, `Go` | Server components. `Chip kind="measured" \| "illustration"` is the only badge allowed. |
| `components/ui.tsx` | `Provenance` (= Chip), `PageIntro`, `Section` | The older pages' wrappers, restyled on the tokens. |
| `components/Photo.tsx` | `<Photo name alt />` | Registry `lib/photos.ts` (generated by the asset agent's `scripts/photo-index.mjs`; do not edit). AVIF + WebP `srcset`, intrinsic `width`/`height` (no layout shift), blurred WebP placeholder as the frame background, `loading="lazy"` unless `priority`. `grade`: `warm` (default), `low` (under text on night), `duotone` (ink on paper). `fill` to cover a positioned parent, `ratio` to crop, `position` for focal point, `drift` for a slow scroll parallax (skipped with reduced motion). A missing name renders an empty graded frame, so check `PHOTOS[name]` before using an optional photo. |
| `components/Reveal.tsx` | Scroll reveal | Content is server-rendered in place; only below-the-fold elements are tucked away after hydration. |
| `components/filing/FilingPage.tsx` | A stretch of the frozen filing set as a page | Line numbers, table rows aligned in shared columns, prose wraps. `marks={{ n: 'right' \| 'wrong' \| 'evidence' \| 'dim' }}`, `highlightEvidence`, `onPick` turns numeric rows into buttons. Use it wherever filing text appears. |
| `components/filing/FilingExplorer.tsx` | `/filings` | Company radio, question index, find-the-number, expected answer, derivation, results by experiment. Deep link `?q=C03`. |
| `components/FilingSheet.tsx` | The typeset income statement (`data-needle` row) | Hero fallback. |
| `.table-set` (CSS) | Typeset table | Rules above and below, mono right-aligned figures, no boxes. Always the fallback for a chart. |
| `components/home/*` | Home sections | `HeroStage` + `HeroScene` (3D), `PlausibleNumbers`, `TenK`, `Handover`, `Frontier`, `CaseFiles`. |
| `components/story/*` | Pipeline story | `PipelineStory` (scroll-driven, chunk panel with real retrieved text), `FilingScene` (3D), `PipelineFigure` (SVG fallback, `data-testid="pipeline-static"`). |

## 3. The 3D stage (`components/stage3d/`)

Every 3D scene goes through two files:

- `Stage3D.tsx` (client, no three.js): renders the server-side `fallback` and decides when to mount the scene.
  The fallback is all a visitor sees without WebGL, with reduced motion (`still`, default true), without
  JavaScript, and until the scene's first frames are drawn; then it cross-fades out (stays in the DOM).
  `mount="near"` mounts within `margin` of the viewport; `mount="idle"` (above the fold) waits for the first
  pointer/scroll/key/touch or 6 s after load, then an idle callback, so three.js never lands in the
  Lighthouse blocking window. `children` is a render prop receiving `{ active, onReady }`.
- `StageCanvas.tsx` (import only from a module loaded with `next/dynamic({ ssr: false })`): `<StageCanvas>`
  caps DPR at 1.75, pauses the frame loop while `active` is false (off screen), and calls `onReady` after 3
  frames. Loaders: `loadGLB`/`useGLB` (GLTFLoader + MeshoptDecoder, cached per URL; every shipped GLB is
  meshopt-compressed), `useTexture`, `Environment` (HDR via HDRLoader + PMREM, applied after mount).

Pattern (see `home/HeroStage.tsx`):

```tsx
const Scene = dynamic(() => import('./Scene'), { ssr: false, loading: () => null });
<Stage3D label="What the scene shows" fallback={<StaticPicture />} mount="near">
  {({ active, onReady }) => <Scene active={active} onReady={onReady} />}
</Stage3D>
```

Scene rules: a clean studio. A dark floor drawn in code (the night surface plus a faint grid, Lambert material so a
bright key light leaves no sheen), one soft neutral key light with soft shadows, the CC0 Studio Small 03 HDRI
(`public/assets/3d/studio-small-03-256.hdr`) at moderate intensity for reflections, fog to the night colour placed
just behind the subject. White pages drawn from the report data with `story/sceneTextures.ts` (`drawStatement`,
`drawCover`, `drawCard`, `drawFloor`). The accent marks the AI flow; amber only the answer row on a page; green
the verdict. No GLB props are shipped any more (`useGLB` stays available in `StageCanvas.tsx`). Provide buttons
for anything that can be dragged. Label scenes **Illustration** unless every element is data.

Pictures: `<Photo name alt />` with names from `src/lib/photos.ts` (generated; see ASSETS.md for the three
scripts). Add `className="photo-doc"` for a report page preview (white page, hairline, shadow, top-aligned crop)
and `photo-contain` to letterbox a wide screenshot. `grade` still accepts `"low"` (slightly dimmed) and
`"duotone"` (greys); the default shows the picture as it is. Current names: `report-costco-income-statement`,
`report-costco-segment-note`, `report-nike-ebit`, `report-costco-cover`, `report-nike-cover`, `report-covers`,
`n8n-benchmark-runner`, `n8n-evaluation`, `costco-warehouse`, `running-shoes-wall`, and (presentation only)
`warehouse-racking`, `running-track`. No picture currently needs a visible licence credit; captions still name
the source. Credits: `ASSET_CREDITS.md` and the list on `/resources`.

## 4. Page rules

1. One idea per screen; each section a different composition from the one before; alternate paper/night.
2. Every number from `src/data/` through `lib/data.ts`, `lib/explorer.ts`, `lib/runs.ts` (server side; pass
   small props to client components, never import `canonical_runs.json` into a client component).
3. **Measured** / **Illustration** chips on every figure. E2 is never an accuracy mark: show it as runs
   completed (1 of 24), a service-capacity limit.
4. Interactions are buttons or radios with visible focus; every chart has a `.table-set` fallback; every
   scroll-driven piece has a reduced-motion still (`useReducedMotionPref`).
5. Test ids the suites rely on: `headline-E*` (Ticker), `[data-needle]`, `pipeline-reduced`,
   `pipeline-static`, `hero-stage`, `hero-fallback`, `plausible`, `filing-explorer`, `chunk-panel`.
6. Cut text: a sentence and a figure beat a paragraph.

## 5. Phase 2 pages and pieces (6 December 2026)

Each inner page is its own composition on the same tokens. Night hero with a picture placed differently on each
page (a report page right on `/experiments`, a report page left on `/results`, an n8n screenshot on the right half of
`/methodology`, a framed screenshot on `/resources`), then sections alternating paper and night.

| File | What | Notes |
|---|---|---|
| `lib/lab.ts` | Server-side builder for the laboratory | Turns canonical runs into small `LabQuestion` / `LabRun` objects (answer text, values with saved component status, evidence quotes clipped to 260 characters, tokens, latency, cost, `ScoreCase`). E2 becomes `LabAttempt` (completed or not, HTTP code, attempts), never an outcome. |
| `components/lab/Bench.tsx` | `/experiments` "Compare AI responses" | Question picker (radios), expected answer from the key, four columns E0/E1/E3/E4 with tokens read to scale, repeat pips, the recorded answer and saved outcome; the chosen run goes "under the glass" (full answer, evidence, run facts, scoring sheet). `data-bench-run`, `data-focus`, `bench-e2`. |
| `components/ScoreWalkthrough.tsx` | The scoring sheet | Controlled: `current` is a `ScoreCase`; replays from the top when it changes; plays once when first seen; finished result with reduced motion, without JS and on the server. Presets are the five runs worth studying (`data-case-button`). |
| `components/ExperimentExplorer.tsx` | "The five set-ups" tabs | Typeset tab index, slivers of paper for context size (one per 1,000 tokens), measured figures as a definition list, E2 as execution reliability, the E3 retrieved-chunk inspector, specimens (`AnswerCard`). |
| `components/charts.tsx` | Results chart primitives | `ChartFrame` (title, chip, note, table fallback), `BarRows` (bar plus optional tick), `StackRows` (stacked parts), `Dumbbell` (with and without cache), `Legend`, `ChartDefs` (hatch pattern), `DataTable`. Marks are SVG scaled with CSS transforms (`transform-box: view-box`) so filter changes animate; rows are focusable with a CSS tooltip. |
| `components/ResultsDashboard.tsx` | `/results` | Filters (sticky from `md`), six parts with a finding as headline, accuracy-vs-cost scatter drawn at its measured width with a cache toggle, question grid with arrow-key navigation (one tab stop), reliability by attempt result. E2 is a hatched placeholder or a completion count only. |
| `components/ArchitectureExplorer.tsx` | `/methodology` | Ten parts in a CSS grid (container query at 700 px), connections measured with a ResizeObserver and routed orthogonally; `data-beam` for workflow/service hand-offs, `data-edge` for links from the inputs. Steps light the hand-offs and move marks along them (SMIL `animateMotion`; arrowheads only with reduced motion). Inspector bodies are rendered on the server from the real artifacts and passed in. |
| `components/filing/TableScroll.tsx` | Wide filing tables | A table wider than five columns scrolls in its own focusable box with a cue ("8 columns: scroll the table sideways") and a fading right edge; the page never scrolls sideways. |
| `data/artifacts.json` | Prompt and schema excerpts | Written by `scripts/sync-data.mjs`: the ANS_v2 system and user text, the opening and output fields of JUDGE_v2, field names, types and allowed values of both schemas, the docstring of `tools/build_final_results.py`. Passes the forbidden-string check; nothing from the answer key. |

CSS families added in `globals.css` (all on the existing tokens): `.lab-*` (recorded stamp, question picker, bench
columns, tabs, slivers), `.score-*` (scoring sheet), `.chart-*` (rows, tooltips, transitions), `.arch-*` (grid,
nodes, inspector), `.table-scroll*`.

The home pipeline scene (`story/FilingScene.tsx`) uses the studio language described in section 3: neutral key
light that follows the story, a dark grid floor, white chunks (paper normal maps removed), the model as a dark
glossy core with cobalt rings, the search sweep and chunk paths in cobalt, the missed passage outlined in red, and
the answer as a white card with green ticks and a green badge. Steps, chunk picking, labels, reduced-motion and
no-WebGL fallbacks are unchanged.

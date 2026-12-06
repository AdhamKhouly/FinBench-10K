# QA record

Run on 5 December 2026 on macOS (Apple silicon), Node 26.14.0, against the production build in `out/`
served locally with `serve` on port 4173. Nothing below was run against a deployed site: the site has not
been deployed.

## Static checks

| Check | Command | Result |
|---|---|---|
| Lint | `npm run lint` (ESLint 9, `eslint-config-next` core-web-vitals + TypeScript) | 0 errors, 0 warnings |
| Types | `npx tsc --noEmit` (strict, `noUncheckedIndexedAccess`) | 0 errors |
| Build | `npm run build` (Next.js 16.5.0, static export) | Passed; 12 static routes generated |
| Data | `npm run test:data` | 1 test passed: the dashboard's aggregation reproduces 2,520 values in 90 slices of `metrics.json` |

Cost fields are compared with a tolerance of 0.000002 because per-run costs are stored rounded to six
decimals; every other field must match exactly. The site shows costs to four decimals.

## Browser tests (Playwright 1.65.2)

`npx playwright test`: **150 tests, 142 passed, 8 skipped, 0 failed**, about 1.7 minutes.

| Project | Engine | Viewport |
|---|---|---|
| chromium | Chromium (headless) | Desktop Chrome, 1280 x 720 |
| firefox | Firefox (headless) | Desktop Firefox, 1280 x 720 |
| webkit | WebKit (headless) | Desktop Safari, 1280 x 720 |
| mobile-chrome | Chromium | Pixel 7 emulation |
| mobile-safari | WebKit | iPhone 13 emulation |

What the 30 tests per project cover:

- Every route returns 200, has one `h1`, and logs no console error or uncaught exception, including after scrolling to the bottom.
- No page scrolls sideways.
- Primary navigation reaches all six pages (through the menu button on the mobile projects).
- The skip link is the first focus stop; banner, main and footer landmarks exist.
- Home shows 12.5%, 100%, 83.3%, 100% and the highlighted revenue row.
- Reduced-motion emulation renders the static pipeline drawing, six listed steps and no canvas.
- With motion allowed, the 3D canvas mounts when WebGL is available (it was, in all three engines' headless builds); otherwise the drawing is expected.
- All internal links, download links, images, the first audio file, `og.png`, `sitemap.xml`, `robots.txt` and the icon return 200.
- No page contains a spreadsheet link, an e-mail address or a `.edu` address.
- Experiment Explorer: tabs change the panel; E1 shows the $303,154 answer; E3 shows the C03 "does not contain" answer and the N02 wrong-basis labels; E2 shows "1 of 24 completed", HTTP 429 and no measured-results block.
- Results: the caveat is present; the accuracy chart's E2 row is a placeholder reading "1 of 24 completed" with no bar and no percentage; company, category, question and experiment filters change the grid and the figures (for example Nike: 3 questions, E3 8/9; Disclosure: E3 0/3); the empty state and reset work.
- Methodology: the stage stepper changes the detail panel.
- Presentation: next, previous, counter, progress bar, thumbnails, chapter buttons, URL update; keyboard (arrows, PageUp/PageDown, Space, Home/End, T, C, N, M); deep link `?slide=7`; touch swipe; fullscreen toggle; presenter notes; transcript text.
- Audio: nothing plays before a click; **for every one of the 18 slides** the audio element loads that slide's file, `currentTime` advances after clicking Play, and changing slide pauses it; there is exactly one `<audio>` element; captions show the first cue after Play; speed 1.5x, seek and restart work; continuous play advances to slide 2 and plays its clip.

Skipped tests (8), all by design:

| Test | Skipped on | Why |
|---|---|---|
| Touch swipe | chromium, firefox, webkit | Touch projects only |
| Keyboard control | mobile-chrome, mobile-safari | No hardware keyboard in the emulated devices |
| Skip link focus order | webkit, mobile-chrome, mobile-safari | WebKit does not Tab to links by default; touch devices have no Tab key |

No audio test was skipped: all 18 narration files were present.

## Lighthouse 13.7.0 (headless Chrome 158, local server)

| Preset | Page | Performance | Accessibility | Best practices | SEO | LCP | CLS | TBT |
|---|---|---:|---:|---:|---:|---|---|---|
| mobile | `/` | 100 | 100 | 100 | 100 | 0.9 s | 0 | 90 ms |
| mobile | `/results/` | 98 | 100 | 100 | 100 | 0.8 s | 0 | 160 ms |
| mobile | `/presentation/` | 100 | 100 | 100 | 100 | 0.9 s | 0 | 20 ms |
| desktop | `/` | 100 | 100 | 100 | 100 | 0.3 s | 0 | 0 ms |
| desktop | `/results/` | 100 | 100 | 100 | 100 | 0.2 s | 0 | 0 ms |
| desktop | `/presentation/` | 100 | 100 | 100 | 100 | 0.2 s | 0 | 0 ms |

These are lab measurements on localhost with Lighthouse's simulated throttling, from one run each. They are
not field data and a deployed site will score differently (network distance, caching headers). An earlier
run in the same session gave 100 for mobile `/results/`; the score moves by a few points between runs.

Problems Lighthouse found on the first pass, and what was changed:

| Finding (first pass) | Fix |
|---|---|
| Home performance 71, total blocking time 2,350 ms: three.js loaded and compiled on page load | The 3D code is now fetched only when the pipeline section is within 800 px of the viewport |
| Home accessibility 97: dimmed step text at 4.24:1 contrast | Inactive steps are dimmed less |
| Presentation performance 89, LCP 3.7 s: the player was re-mounted after hydration to read `?slide=` | The player hydrates in place and reads the deep link afterwards |
| Presentation: thumbnail buttons' `aria-label` did not match their visible text | The visible text is now the accessible name |

## Visual review

Screenshots in `docs/screenshots/website-<page>.png` (1440 x 900 at 2x, full page except the presentation),
`website-<page>-mobile.png` (iPhone 13 viewport) and `website-<page>-mobile-full.png`. They are taken with
reduced motion so the full-page captures are stable; the home page therefore shows the static pipeline
drawing. All 18 slides were also captured and inspected at desktop and phone size, and the 3D scene was
inspected step by step with motion on. Defects found and fixed this way: narrow bars and unequal bar tracks
on chart slides, sideways page scroll on phones (wide tables and code inside grids, visually hidden text
inside scrolling tables), slide content overlapping the footer on phones, the 3D scene too small and
off-centre, a check mark drawn upside down.

## Real and mocked

- **Real:** all data (synced from `results/final/` and `frozen/`), the deck, the 18 MP3 files, the captions and the downloads. Audio playback was real playback in each headless engine (`currentTime` advancing), not a stub.
- **Mocked or emulated:** phones are Playwright device emulations, not hardware. Touch swipes are synthetic touch events. In the continuous-play test the clip is moved to 0.6 s before its end instead of waiting for it to finish.

## Not verified

- Real iPhone and Android devices, and real Safari. iPhone Safari has no element fullscreen; the player then fills the window instead. That fallback path was exercised only through emulation.
- Whether the native Fullscreen API engaged in headless browsers. The test checks that the player enters and leaves its fullscreen state, which passes through either the native API or the fallback.
- Audio as heard by a person: loudness, pronunciation and caption timing against the voice were not listened to. The test checks that captions appear and change with playback time.
- Screen readers (VoiceOver, NVDA). Accessibility was checked with Lighthouse/axe rules, keyboard use and markup review only.
- Legacy browsers and Windows.
- The site on Vercel. Open Graph and canonical URLs fall back to `http://localhost:4173` unless `NEXT_PUBLIC_SITE_URL` or Vercel's production URL is present at build time.
- The contents of the PPTX and PDF downloads. They are copied as they are; the sync script's check for links, e-mail addresses and project ids covers text and JSON files only.
- `docs/screenshots/n8n-*.png` did not exist at build time, so the methodology page shows the node diagrams rendered from the workflow files (labelled as not being editor screenshots) and a drawn stage diagram.

## Known limits

- Phones held upright get a taller slide (4:5) with stacked layouts; dense slides scroll inside the slide.
- Slide builds are timed (or follow narration progress), not stepped by key press: Next always moves to the next slide.
- The dashboard's experiment filter covers E0, E1, E3 and E4. E2 is always shown, as a completion count.

## Re-check after the 3D scene and motion polish (5 December 2026)

Scope of the change: the home page's pipeline scene (`src/components/story/`), its static fallback, and small
motion and hover refinements in `globals.css`. No route, data file or dependency changed. Same machine and
local server as above; the machine was under heavy load from other work during these runs.

| Check | Command | Result |
|---|---|---|
| Lint | `npm run lint` | 0 errors, 0 warnings |
| Types | `npx tsc --noEmit` | 0 errors |
| Data | `npm run test:data` | 1 test passed |
| Build | `npx next build` (does not run the `prebuild` sync; the synced data was left as it was) | Passed; 12 static routes |
| Browser tests | `npx playwright test`, all five projects | 150 tests: 142 passed, 8 skipped (the same eight as above), 0 failed, 1.9 minutes |

Lighthouse 13.7.0 on `/`, one run per row, in the order they were run:

| Preset | Performance | Accessibility | Best practices | SEO | LCP | CLS | TBT |
|---|---:|---:|---:|---:|---|---|---|
| mobile, run 1 | 80 | 100 | 100 | 100 | 0.9 s | 0 | 870 ms |
| desktop | 100 | 100 | 100 | 100 | 0.3 s | 0 | 0 ms |
| mobile, run 2 | 100 | 100 | 100 | 100 | not recorded | not recorded | 10 ms |
| mobile, run 3 | 100 | 100 | 100 | 100 | 0.9 s | 0 | 20 ms |

The first mobile run was taken seconds after the local server started, with the machine's load average above
80; its only failing audit was total blocking time. The two repeats did not reproduce it. The 3D code is still
fetched only when the pipeline section is within 800 px of the viewport, so it is not part of what Lighthouse
loads.

Scene review: screenshots of each of the six steps at 1440 x 900 (Chromium with SwiftShader, a software
renderer, so they show composition and lighting, not frame rate) and of the reduced-motion drawing are in
`tests/artifacts/` (`scene-step-1.png` to `scene-step-6.png`, `scene-reduced-motion.png`,
`scene-reduced-motion-m.png`). In-between positions and a 390 x 844 phone viewport were also inspected. Frame
rate on real GPUs was not measured.

## Production verification (5 December 2026)

Deployed with the Vercel CLI to the Hobby plan, no paid add-ons: https://finbench-10k.vercel.app. The checks
below ran against that URL after the final deployment (revised deck and narration, polished 3D scene).

| Check | Command | Result |
|---|---|---|
| Browser tests on production | `BASE_URL=https://finbench-10k.vercel.app npx playwright test` (Chromium, Firefox, WebKit, Pixel 7 and iPhone 13 emulation) | 150 tests: 142 passed, 8 skipped by design (touch on desktop, keyboard on mobile, skip-link order on WebKit and mobile), 0 failed |
| What those tests cover | | every route without console errors; navigation; experiment explorer incl. E2 as reliability only; dashboard filters; 3D scene present or static fallback; reduced-motion fallback; presentation next/previous/keyboard/deep link/touch swipe; fullscreen button and presenter view; transcript; captions following the narration; audio not starting by itself; every slide's audio loading, playing after a click and stopping on slide change; continuous play; all internal links, downloads (PPTX, slides PDF, report, memo) and audio files returning 200; no forbidden strings |
| Lighthouse 13.7 on production, one run each | mobile / desktop | `/` 97 / 100 performance; `/results/` 100 / 100; `/presentation/` 100 / 100. Accessibility, best practices and SEO 100 on all six runs |

Not verified on production: real phones and real Safari (emulation only), screen readers, native fullscreen in
a headed browser, frame rate of the 3D scene on a real GPU (headless Chromium used the software renderer), and
how the narration sounds to a listener.

## Re-check after the asset and component pass (6 December 2026)

Scope: one downloaded HDRI for the 3D scene, an inline icon set, technology marks, an animated workflow
diagram on the methodology page, counting headline figures on the home and results pages, a scoring
walkthrough on the experiments page, new slide transitions, card and headline effects. Sources and licences
are in `ASSET_CREDITS.md`. No npm dependency was added and no data file changed (`npm run build` ran the sync;
`git status` showed no change under `src/data/` or the synced `public/` folders). Run on the local production
build in `out/`, served by `serve` on port 4173. Nothing here was run against the deployed site, which still
has the previous version.

| Check | Command | Result |
|---|---|---|
| Lint | `npm run lint` | 0 errors, 0 warnings |
| Types | `npx tsc --noEmit` | 0 errors |
| Data | `npm run test:data` | 1 test passed |
| Build | `npm run build` | Passed; 12 static routes |
| Browser tests | `npx playwright test`, five projects | 195 tests (39 per project; 9 per project are new): see the runs below |

The full suite was run five times. Two runs had one failure each, both in WebKit, both different, neither
reproduced:

| Run | Result | Note |
|---|---|---|
| 1 | 186 passed, 8 skipped, 1 failed | WebKit, new scoring-walkthrough test: a console error was logged; its text was not captured. The same test then passed 3 times alone, 3 times in a `--repeat-each=3` run of the file, once in a WebKit-only run of the whole suite, and in every later full run. |
| 2 | 187 passed, 8 skipped, 0 failed | |
| 3 | 186 passed, 8 skipped, 1 failed | WebKit, existing link test: `page.goto('/resources/')` did not reach `load` in 90 s. The local server had been up for the whole session and screenshots were being taken shortly before; machine load average about 10. |
| 4 | 187 passed, 8 skipped, 0 failed | After restarting the local server |
| 5 | 187 passed, 8 skipped, 0 failed | |

The eight skips are the same as before (touch on desktop, keyboard on mobile, skip-link order on WebKit and
mobile). The two failures are recorded as unexplained flakes, not as fixed.

New tests (`tests/e2e/enhancements.spec.ts`), each on all five projects:

- Workflow diagram: the three node counts equal `node_count` in `src/data/workflows.json`; choosing "Ask the model" lights WF-B and Vertex AI with two beams and names the node `Call Vertex AI`, which the test confirms exists in the workflow file; a chosen step stays put (automatic stepping stops); "Evaluate" names `Call Judge (Vertex AI)`.
- Workflow diagram with reduced motion: no play button, no animated gradient, no automatic stepping, three static beams.
- Scoring walkthrough: starts running when first seen, ends on "Partially correct", 0.6, exactly two failed basis fields and four passed value fields for E3 N02 repeat 2; E1 C01 ends "Correct" with 1; E3 C03 "Wrongly declined" with 0; E0 C04 "Correctly declined" with no numeric score.
- Scoring walkthrough with reduced motion: the finished result is shown at once.
- Without JavaScript: the home headline figures, the results tiles, the scoring verdict and the workflow node counts are in the HTML.
- Results tiles: E3 83.3% and 20 of 24; E2 shows "1 of 24 completed" and "Not comparable" and no percent sign, also after filtering; Nike filter gives E3 88.9%, 8 of 9.
- Home headline figures end on 12.5%, 100%, 83.3%, 100% and the counter is at rest.
- Presentation: after each of four slide changes exactly one slide remains on the stage.
- The HDR file is served and is under 200 KB.

Lighthouse 13.7 (local server, simulated throttling), in the order run:

| Preset | Page | Performance | Accessibility | Best practices | SEO | LCP | CLS | TBT | Transfer |
|---|---|---:|---:|---:|---:|---|---|---|---:|
| mobile | `/` run 1 | 72 | 100 | 100 | 100 | 0.9 s | 0 | 2,190 ms | 522 KB |
| desktop | `/` | 100 | 100 | 100 | 100 | 0.2 s | 0 | 80 ms | 580 KB |
| mobile | `/results/` | 100 | 100 | 100 | 100 | 0.8 s | 0 | 10 ms | 456 KB |
| desktop | `/results/` | 100 | 100 | 100 | 100 | 0.2 s | 0 | 0 ms | 573 KB |
| mobile | `/methodology/` | 100 | 100 | 100 | 100 | 0.9 s | 0 | 30 ms | 445 KB |
| desktop | `/methodology/` | 100 | 100 | 100 | 100 | 0.2 s | 0 | 0 ms | 969 KB |
| mobile | `/presentation/` | 100 | 100 | 100 | 100 | 0.9 s | 0 | 10 ms | 474 KB |
| desktop | `/presentation/` | 100 | 100 | 100 | 100 | 0.2 s | 0 | 0 ms | 592 KB |
| mobile | `/` run 2 | 100 | 100 | 100 | 100 | 0.9 s | 0 | 40 ms | |
| mobile | `/` run 3 | 100 | 100 | 100 | 100 | 0.9 s | 0 | 50 ms | |
| mobile | `/` run 4 | 100 | 100 | 100 | 100 | 0.9 s | 0 | 10 ms | 522 KB |

The first mobile run on `/` scored 72, on total blocking time alone; it started seconds after the browser test
suites finished. Three repeats gave 100. As on 5 December, the score depends on what else the machine is doing;
72 was measured and is reported, and it was not reproduced.

Weight. Compared with the Lighthouse reports saved on 5 December, page transfer grew by 38 KB on `/` mobile
(484 to 522 KB), 50 KB on `/results/` mobile (406 to 456 KB) and 23 KB on `/presentation/` mobile (451 to
474 KB); the earlier reports predate a deck revision, so these are approximate. The HDR (105 KB) is not in
those figures: it is requested only after the 3D scene has mounted, which itself happens only near the
pipeline section. `public/assets/` holds that one file.

Visual review. Screenshots at 1440 x 900 and 390 x 844 were opened and inspected for every changed page and
each new component, in motion, at rest and with reduced motion. Kept in `tests/artifacts/assets/` (with the
earlier state in `tests/artifacts/assets/before/`): workflow diagram (step 3, reduced motion, phone), scoring
walkthrough (running, finished, reduced motion on a phone), results tiles (desktop, phone), 3D scene steps 4
and 5 and the core before and after, hero, findings, and four frames of a slide wipe.
`docs/screenshots/website-*.png` were retaken with `npm run screenshots`.

Found and changed during review: the scoring walkthrough showed the amber "wrong basis" boxes before their
check had run (verdict details are now revealed with each check); the first HDRI made the model core dull grey
(replaced); a paper normal map and environment light on the pages made no visible improvement (removed).

Not verified in this pass: frame rate of the 3D scene and of the slide wipe on a real GPU (screenshots use the
software renderer); the pointer spotlight and the border light by eye in Safari and Firefox (the tests run
there and log no errors, but only Chromium screenshots were inspected); `offset-path: rect()` support in
older browsers, where the border light is simply hidden; screen readers; real phones.

## 6 December 2026: phase-1 redesign ("The reading room"): design system, home, filing explorer

Scope: new design system (tokens, Fraunces / Schibsted Grotesk / IBM Plex Mono, 12-column grid, paper and
night surfaces, `<Photo>`, `<Reveal>`, shared 3D stage), the home page rebuilt as an eight-section story, a
new `/filings` route, and the other pages moved onto the tokens without redesign. Documented in
`DESIGN_SYSTEM.md`. No commit, no deploy. The presentation was not touched.

| Check | Command | Result |
|---|---|---|
| Lint | `npm run lint` | Passed, 0 problems |
| Types | `npx tsc --noEmit` | Passed |
| Data | `npm run test:data` | 1 test, passed |
| Build | `npm run build` (sync, then 13 static routes) | Passed; sync forbidden-string check passed on the two new data files |
| Browser tests | `npx playwright test`, five projects | 232 passed, 8 skipped (the usual touch / keyboard / WebKit skips), 0 failed |

New tests (`tests/e2e/redesign.spec.ts`, 8 per project, 40 in all): hero fallback with reduced motion (photo
and typeset statement shown, `data-3d=false`, no canvas, needle row 303,154); hero fallback with WebGL
refused; the plausible-numbers comparison (default on total revenue, net sales and the US segment row each
marked wrong on the page with their notes; the two recorded E0/E1 answers); pipeline chunk panel shows the
real retrieved text (chunk 4 holds `Total revenue | 303,154`) and the missed C03 rows (219,823); filing
explorer find-the-number (near rows answer back, the evidence row reveals `$303,154 million` and E3 3 of 3),
C02 derivation equals the synced calculation and 11.09%, C03 shows E3 0 of 3 and updates the URL, C04
"not in the filing" path shows the explanation, company switch lists N01-N03 and X01 with the EDGAR link.
One existing helper changed: `/filings/` added to `ROUTES` (so every route-level test covers it).

Lighthouse 13.7, local server, simulated throttling:

| Preset | Page | Performance | Accessibility | Best practices | SEO | LCP | CLS | TBT | Transfer |
|---|---|---:|---:|---:|---:|---|---|---|---:|
| mobile | `/` run 1 | 100 | 100 | 100 | 100 | 1.5 s | 0.004 | 50 ms | 486 KB |
| mobile | `/` run 2 | 100 | 100 | 100 | 100 | 1.5 s | 0.004 | 10 ms | 486 KB |
| desktop | `/` | 100 | 100 | 100 | 100 | 0.6 s | 0.005 | 0 ms | 922 KB |
| mobile | `/filings/` | 100 | 100 | 100 | 100 | 1.8 s | 0 | 20 ms | 396 KB |
| desktop | `/filings/` | 100 | 100 | 100 | 100 | 0.2 s | 0.001 | 0 ms | 582 KB |

Found by Lighthouse and fixed before those runs: the first home runs scored 82 mobile / 66 desktop on total
blocking time, because the hero scene mounted 0.6 s after load (three.js parse and shader compile, 2.5 s in
one task under the software renderer). The hero scene now waits for the first pointer, scroll, key or touch,
or 6 s; the photograph-and-statement fallback shows until then. Accessibility was 97: a `<dl>` held `<p>`
children and the pipeline step buttons had labels that did not contain their visible text. Both fixed.

Visual review. Screenshots with Chromium (`--use-gl=swiftshader`) at 1440 x 900, 1024 x 768, 390 x 844, with
reduced motion and with WebGL disabled, opened and critiqued section by section; final set in
`tests/artifacts/redesign/` (`home/`, `filings/`). Changed during review: the hero camera was too close and
the page sat under the headline (now an off-axis lens shift puts it right of the type, page at about a third
of the frame); props were sized by guess (now auto-fitted to real sizes from their bounding boxes); the pen
cup sat behind the headline (moved); the lamp's orange-red enamel was re-tinted to bronze-black; light
falloff and exposure lowered for a low-key still life; the problem section's two filing pages were trimmed to
the rows that matter; the C03 exhibit trimmed to the segment table; the N02 score was red although 2 of 3 were
correct; the 1895 statement behind "What a 10-K is" competed with the figures (overlay darkened); mobile
filing pages hid the figures off the right edge (columns now shrink and labels wrap); the mobile hero showed
an empty band before the scene (stage shortened, text tightened).

Not verified: frame rate on a real GPU; Safari and Firefox by eye (tests pass there); screen readers; real
phones. The desk lamp is in the hero scene but mostly outside the frame at rest (its light and silhouette
read; turning the scene shows more of it).

## 6 December 2026: phase-2 redesign: experiments, results, methodology, resources, phase-1 fixes

Scope: `/experiments` rebuilt as the experiment laboratory, `/results` as editorial results with hand-built SVG
charts, `/methodology` as an architecture explorer, `/resources` restyled, plus four fixes to phase 1 (home "What a
10-K is", the home pipeline 3D scene, wide filing tables on phones, the spacing of "Gemini 3.8"). Documented in
`DESIGN_SYSTEM.md` section 5. No commit, no deploy. The presentation (`src/components/{presentation,deck}`,
`src/app/presentation`) belongs to another agent and was not touched.

What each page became:

- `/experiments`: night hero ("Recorded on 5 December 2026 — no live model call", contract photograph with its CC BY
  credit), then the bench: pick one of 8 questions, see the expected answer from the key and the four recorded answers
  side by side (E0, E1, E3, E4) with tokens read drawn to scale, repeat pips and the saved outcome; choose a column or
  repeat to put that run under the glass (full answer, evidence quotes with verbatim count, tokens, latency, cost) and
  watch the scoring sheet grade it check by check from `components_json` and the saved fields. E2 appears only as a
  completion strip per question. Below: the five set-ups (tabs, context size as paper slivers, measured figures, E2 as
  execution reliability, the E3 retrieved-chunk inspector, specimens, configuration table).
- `/results`: caveat in the hero; sticky filters (experiment, company, category, question; sticky from `md` only);
  six parts, each with a finding as headline: accuracy tiles and bars, numeric accuracy; evidence (stacked) and
  consistency; accuracy against estimated cost (scatter with a with/without caching toggle, E4 hollow) with fixed
  E3-against-E1 comparisons, cost per call and per correct answer (dumbbells); tokens (input with cached share,
  output/thinking on its own scale) and latency (median bar, p90 tick); question-by-configuration grid (arrow keys,
  one tab stop) with outcome classes and error tags; reliability by attempt result (OK, 401, 429, 503). Tooltips on
  hover and focus, transforms animate between filter states, table fallback on every chart. E2 is never a bar.
- `/methodology`: an architecture explorer of ten parts (frozen filings, questions and key, prompts and schemas,
  WF-A, WF-B, WF-C, Vertex AI, Google Sheets run log, offline rebuild, summary and report). Each opens an inspector
  with the real artifact: ANS_v2 system and user text, JUDGE_v2 opening and output fields, ANSWER_SCHEMA_v2 fields and
  allowed values (new `src/data/artifacts.json` from `scripts/sync-data.mjs`, forbidden-string check passes), node
  lists from `workflows.json`, scoring layers and outcome classes with counts, call and attempt counts, the cleaning
  table, the rebuild script's own description. Five steps of a run light the hand-offs and move marks along them.
- `/resources`: archive photograph, documents as a typeset list, repository and docs, EDGAR filings, five
  reproduction commands, AI disclosure, complete licence table with the two required credit lines.

Fixes: (a) the 1895 statement now hangs as a figure beside the filing sizes on a plain night surface (it was a
background and the figures lost contrast); the section's `grid-12` was also being cancelled by `.screen`
(display: flex), now nested. (b) `FilingScene` uses the fireplace HDRI, one warm key light following the story with
soft shadows on a dark-wood desk, fog, Paper 001 relief on the chunks, brass and ink rings round a dark lens instead
of the glowing core and halo, and a paper answer slip with ledger-green ticks; steps, chunk picking, labels and
fallbacks unchanged. (c) tables wider than five columns in a filing page scroll in their own focusable box with a cue
and a fading edge (`TableScroll`); N03's 8-column table was the only one overflowing, at every width. (d) root cause
of "Gemini 3 . 8": `table { font-variant-numeric: tabular-nums }` gave the full stop a figure's width in Schibsted
Grotesk; tabular figures now apply only to mono cells, numerals and `.fig`.

| Check | Command | Result |
|---|---|---|
| Lint | `npm run lint` | Passed, 0 problems |
| Types | `npx tsc --noEmit` | Passed |
| Data | `npm run test:data` | 1 test, passed |
| Build | `npm run build` | Passed, 13 static routes |
| Browser tests | `npx playwright test`, five projects | 269 passed, 15 skipped, 11 failed on the full run. 2 of the 11 were mine (`no page scrolls sideways` on mobile-chrome and mobile-safari: the bench question picker's `<fieldset>` kept its default min-content width), fixed with `min-w-0`; after the fix `site`, `phase2` and `explore` specs on all five projects: 127 passed, 3 skipped, 0 failed. The other 9 are in the presentation and deck suites (`presentation.spec`, `deck.spec`, the slide-change test in `enhancements.spec`), which the presentation agent is rebuilding at the same time; not investigated here. |

Tests changed: `explore.spec.ts`, the methodology stepper test became "methodology inspector moves between parts of the
architecture" (same kind of checks: position "1 of 10", Vertex AI shows WF-B and Gemini 4 Argon, Next moves on). The
workflow-diagram and scoring-walkthrough tests in `enhancements.spec.ts` pass unchanged against the new markup.
New `tests/e2e/phase2.spec.ts` (6 per project): lab comparison across E0/E1/E3/E4 with question switch, glass
focus, repeat choice and E2 shown only as a completion count; model names not set in tabular figures; results
tooltip on focus, cost toggle moves E1 to $0.0632, grid arrow keys, E2 grid cells never right or wrong, filters
versus fixed reliability; architecture inspector artifacts (prompt text, schema field, scoring layers, rebuild
docstring, 259 rows) and step-3 edges; N03 wide table scrolls in its box at 390 px with no page overflow; the 1895
photo is a figure, not a background.

Lighthouse 13.7, local server, simulated throttling (experiments rerun after fixing two accessibility findings: a
red figure on a tinted cell at 4.33:1, and bench buttons whose aria-label did not contain their visible text):

| Preset | Page | Performance | Accessibility | Best practices | SEO | LCP | CLS | TBT | Transfer |
|---|---|---:|---:|---:|---:|---|---|---|---:|
| mobile | `/` | 99 | 100 | 100 | 100 | 1.5 s | 0 | 110 ms | 436 KB |
| desktop | `/` | 100 | 100 | 100 | 100 | 0.6 s | 0.005 | 0 ms | 815 KB |
| mobile | `/experiments/` | 100 | 100 | 100 | 100 | 1.7 s | 0.008 | 20 ms | 470 KB |
| desktop | `/experiments/` | 100 | 100 | 100 | 100 | 0.4 s | 0 | 0 ms | 659 KB |
| mobile | `/results/` | 97 | 100 | 100 | 100 | 2.5 s | 0 | 10 ms | 502 KB |
| desktop | `/results/` | 100 | 100 | 100 | 100 | 0.5 s | 0.001 | 0 ms | 670 KB |
| mobile | `/methodology/` | 98 | 100 | 100 | 100 | 2.3 s | 0 | 10 ms | 468 KB |
| desktop | `/methodology/` | 100 | 100 | 100 | 100 | 0.5 s | 0 | 0 ms | 681 KB |

Visual review: Chromium (`--use-gl=swiftshader`) at 1440 x 900, 1024 x 768, 390 x 844 and with reduced motion,
opened and critiqued. Changed during review: long bench questions were set too large (smaller display size); score
field cells broke "USD_millions" on phones (they stack below 640 px); the results filter bar covered 40% of a phone
screen (sticky only from `md`); the cost scatter's labels shrank to 5 px on phones (now drawn at its measured width);
the frontier's axis title collided with the E4 label; E2's one completed run showed a green square in the question
grid (now an outline, "returned an answer"); the methodology hero caption sat on the photograph; the pipeline desk was
saturated orange with a hard horizon (desaturated, deeper plane, stronger fog); a pressed `.btn` under the pointer lost
its amber fill and its ink text vanished (shared hover rule; pressed buttons now keep a lighter amber on hover). After
that last CSS change: build passed, lint clean, `phase2`/`explore`/`enhancements` on chromium and webkit 40 passed. Final set in
`tests/artifacts/redesign/{experiments,results,methodology,resources,fixes}/`.

Weak spots, not fixed: on the 4-column architecture layout the input connections into WF-B and WF-C share one gutter
and read as a bundle near WF-A; the inspector sits under the diagram below 1280 px, so a click scrolls to it; the
question picker on phones is a sideways strip with only a clipped last item as cue; the grid on phones scrolls in its
box (cue line above it); E3/E4 numerals count up when first seen, so mid-animation screenshots show 99%; frame rate of
the reworked 3D scene on a real GPU, Safari and Firefox by eye, screen readers and real phones were not checked.

## 6 December 2026: phase-3 redesign: the presentation (`/presentation/`)

What changed. The 18 slides were rebuilt as distinct full-stage compositions in the reading-room system
(`src/components/deck/`: one composition per slide id, `deck.module.css` and `stage.module.css` imported only by
the presentation; nothing added to `globals.css`). Slide order, ids, titles, chapters, reveal steps, notes,
narration MP3s, VTT captions and transcripts are unchanged. Every figure comes from `src/data/` through
`deck/facts.ts` (server side) or `deck.json`. The old `SlideView.tsx` is removed. One shared, lazily mounted
WebGL canvas (`deck/DeskScene.tsx`) sits behind slides 1, 4, 5, 6 and 10 and eases between states (desk, empty
desk, hand-over to the model's light, the filing cut into Costco's 281 chunks with the 8 retrieved for C01 lit at
their real positions, the pipeline with an answer form); it renders on demand (frames only while something is
easing), mounts only after the first interaction or 6 s idle and 1.2 s of rest on a slide next to the desk, and is
never mounted with reduced motion or without WebGL (the slides keep their photographic/SVG pictures). Slide changes
take 0.3 to 0.62 s and never block input: words cross-fade between desk slides (the camera travels), the new page
rises over the old when the surface changes, and wipes sideways otherwise; reduced motion gets a 0.18 s fade.
Interactions: slide 6 opens any of the 8 retrieved chunks to read its exact text (answer row marked); slide 11
steps through the six checks on an answer form; slide 12 gives each row's count on hover or focus. Thumbnails
draw their slide only when they come near the screen. Alignment notes for the PowerPoint:
`../presentation/WEB_DECK_NOTES.md` (the PPTX and PDF were not regenerated).

Verification (all on the final build):

| Check | Result |
|---|---|
| `npm run lint` | 0 problems |
| `npx tsc --noEmit` | 0 errors |
| `npm run build` | 13 static routes |
| `npx playwright test`, five projects | 280 passed, 15 skipped (mobile-only or desktop-only cases), 0 failed (295) |
| New `tests/e2e/deck.spec.ts` | slide-6 chunk reader (open, swap, Esc, navigation still works); slide-11 check stepper (choice highlights its field and is not overwritten by the timed build); slide-12 hover/tap count and no E2 bar; shared canvas (Chromium with software WebGL: one canvas element survives desk to desk, desk to flat and back during quick key presses, chapter jumps and Home, and the chunk cards stay clickable over it); reduced motion creates no canvas |
| Lighthouse 13.7, `/presentation/`, mobile | performance 100, accessibility 100, best practices 100, SEO 100; LCP 1.6 s, CLS 0.001, TBT 40 ms, 491 KB |
| Lighthouse 13.7, `/presentation/`, desktop | 100 / 100 / 100 / 100; LCP 0.4 s, CLS 0.001, TBT 0 ms, 721 KB |

Found and fixed during the pass: Lighthouse desktop first scored 82 (TBT 420 ms) from hydrating 18 full miniature
slides, now drawn only near the screen; three.js shader compilation during quick slide changes stalled exit
animations under software GL (now mounted only after a rest), and continuous rendering starved timers in parallel
tests (now on demand, with a fresh frame when the stage scrolls back into view); `sr-only` thumbnail labels with no
positioned ancestor widened the page to 3,039 px on phones; in CSS fullscreen on phones the stage's layers painted
over the transport bar; the amber mark on the 3D statement sat half a row low; the slide-3 needle was clipped by its
reveal wrapper; cost bars on slide 13 had no width; the 3D pipeline, hand-over and chunk shots were reframed so the
model's light, the cards and the answer form sit in the open half of the slide.

Visual review: every slide at 1440 x 900 and 390 x 844 (Chromium, `--use-gl=swiftshader`), plus mid-transition
frames, reduced motion and WebGL disabled, opened and critiqued. Contact sheets (before and after) and samples in
`tests/artifacts/redesign/presentation/`.

Weak spots, not fixed: on phones the 3D answer form on slide 10 is small and near the right edge, and slide 3 and
7 leave an empty band; the 3D cards are an exact map of chunk positions but not readable as text (the reader is);
frame rate and shader-compile pause on a real GPU and phone, Safari and Firefox by eye, and screen readers were not
checked.

## Redesign: production verification (6 December 2026)

After the reading-room redesign (phases 1 to 3), deployed to the existing Vercel project and checked against
https://finbench-10k.vercel.app.

| Check | Result |
|---|---|
| Lint, strict type check, data test, build | 0 problems, 0 errors, 1 of 1, 13 static routes |
| Playwright, local build, 5 projects (Chromium, Firefox, WebKit, Pixel 7, iPhone 13) | 280 passed, 15 skipped by design, 0 failed |
| Playwright against production, same 5 projects | 280 passed, 15 skipped by design, 0 failed |
| Lighthouse 13.7 on production, mobile performance | `/` 99, `/filings/` 99, `/experiments/` 99, `/results/` 99, `/methodology/` 99, `/presentation/` 100 |
| Lighthouse on production, desktop performance | 100 on all six pages |
| Lighthouse accessibility, best practices, SEO | 100 on all twelve runs; CLS at most 0.008 |
| Live 3D captures (software WebGL) of the hero and slides 1, 5, 6, 10, 12, 14, 16 | rendered, no page or console errors (`docs/screenshots/after/`) |

The 15 skips: touch tests on the three desktop projects, keyboard tests on the two phone projects, the Tab
focus test on WebKit and phones, and the two shared-canvas tests that run only on desktop Chromium (software
WebGL). No audio test was skipped. Not verified: frame rate on a real GPU, real phones, real Safari, screen readers.

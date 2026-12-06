# FinBench-10K: art direction for the redesign

One direction for the site and the presentation. Everyone working on the redesign follows this file.

## The idea: "The reading room"

A 10-K is paper. The research is about what a model can do with that paper. So the site looks like a
financial reading room photographed at night: real documents on a desk under a lamp, set in editorial
type, with the model's work shown as light moving across the page. Not a dashboard, not a neon AI demo.

References for feel, not for copying: the pacing of an Apple product page (one idea per screen, large
type, objects that move as you scroll), the density and confidence of Bloomberg Businessweek and the
Financial Times (serif headlines, hairline rules, big numerals, tables that look typeset), and the calm
explanatory figures of a DeepMind research post.

## Two rooms

The site alternates between two surfaces. The change of surface is the section break.

- **Paper** (light): warm paper `#F3EEE3`, ink text `#14110F`, hairline rules `#CFC6B4`. Used for
  explanation, reading, tables, the filing explorer, most of results. This is new: the old site was
  dark everywhere.
- **Night** (dark): near-black with a warm cast `#0C0B0A`, paper-white text `#F3EEE3`. Used for the
  cinematic stages: hero, the 3D pipeline, the model, the presentation.

## Colour

- **Signal amber** `#F2A531` is the one accent: the highlight on the evidence row, the light the model
  casts, the active state. Think the amber of a terminal and of a desk lamp. Use it sparingly.
- **Ledger green** `#2F7D5B` (on paper) / `#63C79A` (on night) means correct. **Vermilion** `#C8452C` means
  wrong or missing. These two appear only where a result is being judged.
- No purple, no blue-to-pink gradients, no glow halos behind headings. Gradients only as light falloff in
  3D scenes and photographs.

## Type

Self-hosted through `next/font`, all open licence. Choose and record the exact families in ASSETS.md:

- **Display serif** with character for headlines and big numerals (for example Instrument Serif, Fraunces
  or Newsreader Display). Headlines are large (clamp up to about 7rem on desktop), tight, sentence case.
- **Text grotesk** for body and UI (for example Inter Tight, Geist or IBM Plex Sans).
- **Mono** for figures taken from filings and for JSON (IBM Plex Mono or JetBrains Mono), tabular numerals.

Small caps or letterspaced mono labels for section markers ("01 / THE QUESTION"). No pill badges except the
two that carry meaning: **Measured** and **Illustration**.

## Layout

- A 12-column grid with wide margins. Asymmetry is welcome: a headline spanning 7 columns with a figure
  hanging off the right edge; a full-bleed photograph; a table that runs the full measure.
- Sharp corners or a 2px radius. Hairline rules instead of boxed cards. No grids of identical rounded cards.
- One idea per viewport on the story page. Body copy at most about 60 characters wide. Cut text hard:
  a sentence and a figure beat a paragraph.
- Every section has a different composition from the one before it.

## Imagery and 3D

- **Photography** is real and tactile: paper stacks, ledgers, printed tables, a desk lamp, hands turning a
  page, a reading room, a warehouse aisle or running track only if it helps name the two companies without
  showing logos. Treated consistently: warm, low-key, slightly desaturated, or duotone ink/paper. No stock
  photos of robots, glowing brains, handshakes or people pointing at screens.
- **3D** uses real assets where they exist (CC0 photoscanned props, HDRI lighting, paper textures) lit like
  a still life: one key light, soft shadows on a surface, shallow depth. The filing pages keep real text
  from the frozen filings. The model is light and structure, not a robot or brain.
- 3D must be interactive where that teaches something: drag to turn the filing, click a chunk to read it,
  click a pipeline stage to inspect it, scrub or replay an animation.

## Motion

- Scroll drives the story; nothing important autoplays out of view. Eased, unhurried, about 400 to 700 ms
  for interface transitions. Section changes can be cinematic (a page turning, the lamp dimming).
- Every animation explains: where the answer sits, what retrieval kept and missed, how a score is built.
- `prefers-reduced-motion`: everything is readable as stills, with the same information.

## Non-negotiables

- Every number comes from `src/data/` (synced from `results/final/`). No invented results. Illustrations
  are labelled **Illustration**; measured figures **Measured**.
- E2 (Gemini 4 Argon) is never drawn as an accuracy result: 1 of 24 runs completed, a service-capacity
  limit.
- Recorded experiments are labelled as recorded. The only live model call is the chat assistant's AI fallback
  (CHATBOT.md), which runs after a deterministic layer and is labelled as AI.
- No private data, emails, spreadsheet links, project ids.
- Accessibility: contrast AA on both surfaces, keyboard access to every interaction, focus visible, skip
  link, table fallbacks for charts, captions and transcript for narration.
- Performance: 3D and photographs lazy-loaded; Lighthouse mobile performance on `/` at least 90,
  accessibility 100; no layout shift.
- Existing behaviour and the existing Playwright tests keep working (update selectors only where the
  markup genuinely changed, never weaken a check).
- Assets: free and licensed for redistribution in a public repository, recorded in `ASSET_CREDITS.md`.

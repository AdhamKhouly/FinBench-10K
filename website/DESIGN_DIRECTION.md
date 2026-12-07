# FinBench-10K: art direction

One direction for the site and the presentation. It follows the "Visual direction" in
[CONTENT_GUIDE.md](CONTENT_GUIDE.md) and replaces the earlier "reading room" direction (antique ledgers, archive
photographs, a desk under a lamp), retired on 6 December 2026. How it is built: [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md).

## The idea: a modern university AI and financial-analytics project

Four graduate students explaining their benchmark to their professor and classmates. The site should feel like a
well-made research project from a good analytics programme: clean, calm, confident and data-forward. Not a SaaS
landing page, not a startup pitch, not a museum.

What carries the identity is the material itself: the real pages of the two annual reports, the numbers we
measured, and diagrams that explain how the pipeline works. Decoration only where it explains something.

## Two surfaces

The site alternates two surfaces; the change of surface is the section break.

- **Paper** (light): cool off-white `#F5F7FA`, ink `#0E1621`, hairlines `#D3D9E1`. Reading, tables, charts,
  the report explorer.
- **Night** (dark): blue-black `#0B0F14`, text `#E8EDF3`. Heroes, the 3D scenes, the presentation.

No texture on either surface (the paper grain is gone).

## Colour

- **Cobalt** is the one accent: links, focus, the active state, and the AI flow in diagrams and 3D (the search
  sweep, chunks moving to the model, the model node, the answer value). `#6F9BFF` as a fill and on night,
  `#2A55C9` as text or a fill on paper.
- **Amber** `#F5B83D` is only a highlighter on report text: the row that answers a question. Nowhere else.
- **Green** means correct, **red** means wrong or missing (`#126B42` / `#B03224` on paper, `#5FD0A0` / `#FF8F80`
  on night). Always with a word or an icon, never colour alone.
- No purple, no rainbow gradients, no glow halos behind headings.

Every text colour passes 4.5:1 on its surface (DESIGN_SYSTEM.md lists the pairs).

## Type

- **Instrument Sans** for headings and body: a modern, even sans with enough character for large headings.
  Headings in sentence case, weight about 560, tight tracking; body at 17 px (never below 16 px) with a
  comfortable line height.
- **IBM Plex Mono** for figures, JSON, IDs and small labels. Tabular figures where numbers line up.

## Pictures

In order of preference:

1. **Report page previews** rendered from our saved copies of the two Form 10-K reports: the page behind a
   question, with the answer row in the amber highlighter (captions say the highlight is ours).
2. **Our own screenshots**, such as the n8n workflows.
3. **Company context** photographs (a Costco warehouse, a wall of running shoes), small, CC0, captioned as context
   with no implied endorsement.

No robots, glowing brains, handshakes, people pointing at screens, or stock pictures that only fill space. If no
relevant picture fits a slot, the slot stays empty. Pictures are shown as they are, without a colour grade.

## 3D and motion

3D is used only where it explains the pipeline, in a clean studio: a dark floor with a faint measuring grid, white
pages, one soft neutral key light and a CC0 studio HDRI for reflections.

- **Home hero:** the two reports in a pile, Costco's open at its income statement with the answer row
  highlighted; chunks lift off the page, become points in an embedding space, the closest points flow into the
  model node, and a structured answer card comes out. Drag (or the two buttons) to turn it.
- **Home pipeline:** the same story, step by step as the visitor scrolls, with the real retrieved chunks.
- **Presentation:** the same objects, changing state with each slide.

Every scene has a static fallback (reduced motion, no WebGL, before it loads), is labelled **Illustration**, and
pauses off screen. Animations explain or direct attention; loops are slow and quiet.

## Labels

Recorded data is labelled **Measured** or **Recorded data**; drawings are **Illustration**. Model answers on the
site are our recorded runs, never live requests, and the pages say so.

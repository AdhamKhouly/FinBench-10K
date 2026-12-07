# QA record

Checked on 6 December 2026, after the rewrite from 18 to 15 slides (new story order, new wording, new
narration, new PowerPoint design, new web compositions), and again after slide 7 was added (16 slides).

Three kinds of evidence are kept apart below:

- **Read from the files** by a script (package XML, audio measurements, number checks).
- **Looked at:** rendered PowerPoint pages (LibreOffice) and browser screenshots of the web deck, viewed
  by the person running the checks (an AI assistant), not by a team member.
- **Not verified:** anything that needs a person to listen, or to look at PowerPoint itself.

## Latest change: 16 slides

- New slide 7, "How we did the project, step by step" (`how-we-did-it`, `visual.type` `steps`): eight
  numbered steps condensed from `docs/HOW_WE_DID_IT.md`, revealed two at a time, with speaker notes,
  narration (39.96 s) and glossary entries for SEC EDGAR, fingerprint (SHA-256) and git commit. New drawing
  function `s_steps` in `build_deck.py`; new web composition `SSteps` (`slides/Method.tsx`), one column on
  a phone held upright. `check_numbers()` now also checks the 8 questions and 104 planned tests on it.
- Slides 7 to 15 became 8 to 16. Their audio, transcripts and captions were renamed, not re-synthesized,
  except slide 8 ("How we built it"), whose opening now links back to slide 7 and was re-synthesized
  (41.69 s). The review sample now uses slides 1, 6, 10 and 13 (the same content as before).
- Limits slide: "the 26 questions we planned" (the planned target), instead of "20 to 30".
- Total narration 646.27 s (10 min 46 s). `verify_deck.py` output below is from this build; the rest of
  this file describes the 15-slide revision, with slide numbers from 7 on now one higher.
- The 3D-canvas Playwright test no longer assumes the pipeline slide directly follows the RAG slide.

## What changed in the 15-slide revision

- New arc, one idea per slide: the question; why reports are hard (Costco's revenue-like lines, Nike's
  missing "operating income"); the data; 8 questions vs 104 planned tests; the five experiments; how RAG
  works (with the C03 miss); how we built it (n8n, Vertex AI, Google Sheets); how we scored; accuracy; cost
  and response time; what went wrong with RAG (C03, N02); what went wrong running the tests (E2 429, 401
  token expiries); what we learned; limits and next steps (proposals); conclusion.
- Voice: first person plural, plain words, the terminology table in `../website/CONTENT_GUIDE.md`. No
  "canonical", "oracle", "frozen", "upper bound", "abstention" or "latency" in visible text.
- Integrity: "no confident errors" now appears only as "no answer stated a wrong figure", always with the
  misses spelled out: three refusals on C03 and one partially correct answer on N02 (right numbers, wrong
  accounting label, scored 0.6), counted separately. Results are called provisional on every data slide
  (footer) and on the accuracy and limits slides.
- `deck.json` rewritten; `visual.type` now selects the drawing function in both `build_deck.py` and the
  web deck, so slides are no longer tied to slide numbers.
- Narration regenerated with Kokoro (local). Slides 16 to 18 removed: their audio, transcripts and captions
  were deleted here and in `website/public/narration/`. `make_narration.py` now deletes such leftovers
  and writes `audio/review_sample.mp3` (slides 1, 6, 9, 12).
- PowerPoint design changed from warm paper and serif headings to cool neutrals, a cobalt accent and
  Avenir Next throughout, to match the site's direction.

## Read from the files

1. **Numbers.** `build_deck.py` runs `check_numbers()` before building and the build passed. It compares
   `deck.json` with `results/final/metrics.json` and `frozen/MANIFEST.json`: accuracy and correct/completed
   counts for E0, E1, E3, E4; mean tokens, cost per response, median and p90 response time; all 32 cells of
   the per-question grid; 104 planned, 81 completed, 80 Flash tests; planned tests per experiment; the
   question IDs and the unanswerable one; 95% / 81% / 35% reductions; 0 confident errors; E3's 3 false
   abstentions and 1 partial; E2's 23 final HTTP 429s; 151 HTTP 401 attempts; 18 judge calls; $1.34
   total; k = 8, 1,000-character chunks, 281 / 504 chunks; Nike EBIT 3,850 non-GAAP; both filings' token
   and character counts and year-ends; answer key status pending verification.
   Checked by hand against `docs/FINDINGS.md` (not automated): 16.7 points; "about a fifth" of the cost
   ($0.0066 / $0.0350 = 0.19); "about a twentieth of the text" (3,902 / 77,439 = 0.050); about $0.08 for
   judge calls; net sales 297,247 + membership fees 5,907 = total revenue 303,154; the N02 figures 3,108;
   (50); 792; 3,850; filing dates 7 October and 15 July 2026.
   On the website, every figure is read from `src/data/` through `facts.ts`.
2. **Package validity.** `~/.claude/skills/pptx/scripts/office/validate.py FinBench-10K.pptx`: "All
   validations PASSED!".
3. **Speaker notes.** On 16 of 16 slides (45 to 64 words).
4. **Transcripts and captions.** `transcripts/slide-NN.txt` equals the `narration` text in `deck.json` on
   all 16 slides, and the caption cues joined together equal it too. The website's `narration.json` has 16
   entries, each with audio, captions and a transcript; a Playwright test now checks this.
5. **Audio measurements.** In `AUDIO_REVIEW.md`: -16.9 to -16.4 LUFS, true peak at most -1.6 dBFS, 0.37 s
   or more of silence before the first word and 0.65 s or more after the last, no gap longer than 1.12 s,
   135 to 164 words per minute, word error rate 2.50% (Whisper base.en), mostly intended spoken forms.
6. **Downloads.** `website/public/downloads/FinBench-10K.pptx` and `FinBench-10K-Slides.pdf` are
   byte-identical to `FinBench-10K.pptx` and `FinBench-10K.pdf` here (copied by `npm run sync`).

### Output of `verify_deck.py`

author: Adham Elkhouly, Ashwin Pillanda Ravindra, Sanjay Kumar, Xiaoquan Dai
lastModifiedBy: Adham Elkhouly, Ashwin Pillanda Ravindra, Sanjay Kumar, Xiaoquan Dai
slides: 16; size 13.333 x 7.500 in

| Slide | Transition | Click steps | Animated objects | Native charts | Tables | Notes words | Audio part | Audio rel | Media rel | Audio s | Mean dB | Max dB |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | fade spd=med | 1 | 2 | 0 | 0 | 55 | media1.mp3 | audio | media | 35.65 | -17.3 | -1.7 |
| 2 | fade spd=med | 3 | 24 | 0 | 0 | 55 | media2.mp3 | audio | media | 43.79 | -17.5 | -1.8 |
| 3 | push/l spd=med | 3 | 10 | 0 | 0 | 54 | media3.mp3 | audio | media | 41.38 | -17.4 | -1.8 |
| 4 | fade spd=med | 1 | 9 | 0 | 1 | 53 | media4.mp3 | audio | media | 40.03 | -17.4 | -1.8 |
| 5 | fade spd=med | 4 | 24 | 0 | 0 | 56 | media5.mp3 | audio | media | 37.96 | -17.1 | -1.8 |
| 6 | fade spd=med | 4 | 34 | 0 | 0 | 116 | media6.mp3 | audio | media | 53.60 | -17.4 | -1.8 |
| 7 | fade spd=med | 3 | 24 | 0 | 0 | 58 | media7.mp3 | audio | media | 39.96 | -17.3 | -1.8 |
| 8 | fade spd=med | 4 | 35 | 0 | 0 | 84 | media8.mp3 | audio | media | 50.65 | -17.2 | -1.8 |
| 9 | fade spd=med | 5 | 25 | 0 | 0 | 61 | media9.mp3 | audio | media | 38.36 | -17.3 | -1.9 |
| 10 | push/l spd=med | 2 | 6 | 1 | 0 | 57 | media10.mp3 | audio | media | 39.09 | -17.2 | -1.7 |
| 11 | fade spd=med | 2 | 5 | 3 | 0 | 56 | media11.mp3 | audio | media | 37.56 | -17.4 | -1.9 |
| 12 | fade spd=med | 2 | 10 | 0 | 1 | 59 | media12.mp3 | audio | media | 38.22 | -17.5 | -1.9 |
| 13 | fade spd=med | 3 | 31 | 0 | 0 | 64 | media13.mp3 | audio | media | 43.51 | -17.3 | -1.6 |
| 14 | push/l spd=med | 4 | 16 | 0 | 0 | 45 | media14.mp3 | audio | media | 39.34 | -17.4 | -1.8 |
| 15 | fade spd=med | 1 | 10 | 0 | 0 | 56 | media15.mp3 | audio | media | 36.51 | -17.1 | -1.7 |
| 16 | fade spd=med | 3 | 9 | 0 | 0 | 51 | media16.mp3 | audio | media | 30.66 | -17.0 | -1.9 |

total narration: 646.26 s (10 min 46 s)
checks: all passed

## Looked at

- **PowerPoint pages.** `render.sh` (LibreOffice) produced 15 pages; all were viewed after the final
  build. The first render had a clipped axis label (slide 9), a step label running into its description
  (slide 7), cramped notes (slide 8) and repeated text (slide 12); all were fixed and re-rendered. (Slide
  numbers in this paragraph are from the 15-slide deck.) After the latest change the render has 16 pages;
  the new slide 7 and the limits slide were viewed, and step 4's label was shortened so it no longer runs
  into its description. In the
  final render no text overflows, overlaps or is cut off.
- **Web deck.** Screenshots of the stage at 1440 px (all 15 slides) and 390 px (nine slides), with reduced
  motion so every slide is fully built. Fixed after the first pass: the RAG step text spacing, the RAG risk
  box overlapping the chunk cards, the hint hidden behind it, and the missing separator in kickers. On a
  phone held upright each slide becomes one column that scrolls inside the stage.

## Not verified: needs a person

- **How the narration sounds** (naturalness, pacing, the team names). Checklist in `AUDIO_REVIEW.md`.
- **PowerPoint itself.** The AppleScript checks (`ppt_check.applescript`, `ppt_show.applescript`) were not
  re-run for this revision: whether PowerPoint opens the deck without a repair prompt, whether clicking the
  speaker icon plays the audio, and how PowerPoint (not LibreOffice) lays out the text.
- **The 3D scene with the new slides.** The scene (`DeskScene.tsx`) belongs to another workstream. The web
  deck uses it behind slides 1, 6 and 8 (`desk`, `chunks`, `pipeline`); the Playwright test with software
  WebGL checks that one canvas survives navigation, not how it looks.
- **The underlying results.** The limits in `docs/FINDINGS.md` still apply: 8 questions, an answer key
  awaiting manual verification, an AI judge not validated against human labels.

## Things the team should look at

- Slide 2 uses real figures from Costco's report (net sales 297,247; US revenue 219,823) as examples of
  plausible wrong answers. The model did not give them.
- Slide 3 states the documented reason for choosing Costco and Nike and nothing else.
- Slide 9 lists "correct format" as a check. In the scoring it is measured (100% valid
  JSON in every experiment) but earns no points; the slide says so.
- Slide 13 calls the 401 failures expired access tokens and says they were retried and never scored, as
  in `docs/FINDINGS.md` (151 of 176 failed attempts).
- Slide 15's right column is a plan, not finished work.
- The narration rounds on purpose ("about 303 billion dollars", "about a fifth", "about a dollar
  thirty-four"); exact figures are on the slides.
- The exported PDF is about 8 MB because LibreOffice carries the embedded audio into it.

# QA record

Checked on 7 December 2026, after the talk was rebuilt as 13 narrated main slides plus 14 backup slides for
questions (27 in all).

Three kinds of evidence are kept apart below:

- **Read from the files** by a script (package XML, audio measurements, number checks).
- **Looked at:** rendered PowerPoint pages (LibreOffice) and browser screenshots of the web deck, viewed
  by the person running the checks (an AI assistant), not by a team member.
- **Not verified:** anything that needs a person to listen, or to look at PowerPoint itself.

## What changed in this revision

- **Story.** The main slides now follow the research story: one question, the business problem, the
  research design, five ways to test (an open-book exam), how we checked answers, accuracy, why RAG wasn't
  perfect (C03 search miss against N02 labelling slip), the incomplete larger-model comparison, efficiency,
  the trade-off, what businesses should do, limitations, takeaway. Technical set-up moved to backup slides.
- **New slides.** `the-trade-off` (`visual.type` `tradeoff`), `what-businesses-should-do` (`takeaways`),
  and the backup slides: screenshots, WF-A / WF-B / WF-C settings, cosine similarity, chunking, all eight
  questions, reference answers, JSON format, metrics, retries and cleanup, pricing (`table`, `screenshots`
  and `steps`). The RAG and pipeline slides are now backup slides 19 and 14.
- **Removed from the deck:** "Our data" and "How we did the project, step by step" (both covered by the
  research-design slide and the repository docs) and "What we learned" (folded into the trade-off, business
  and conclusion slides).
- **Narration.** Rewritten for all 13 main slides and re-synthesized. Backup slides have speaker notes but
  no narration; `make_narration.py` skips slides marked `appendix` and removed the old files 14 to 16.
- **Number checks.** `check_numbers()` now also checks every figure on the trade-off slide, the 259 / 153 /
  23 / 2 row counts, the 151 / 24 / 1 failed attempts by error, and that narrated slides come first.
- **Web deck.** New compositions `STradeoff`, `STable`, `SScreenshots` (`slides/Extra.tsx`). Backup slides
  are the "Appendix" chapter; continuous play stops at slide 13; a backup slide says "Backup slide for
  questions: no narration". Old narration files for removed slides were deleted from `website/public/`.

## Timing

| | Seconds |
|---|---:|
| Narration, slides 1 to 13 (sum of the 13 audio files, measured with `ffprobe`) | 525.75 |
| Allowance for 12 slide changes (transition plus starting the next clip), 1.5 s each | 18.00 |
| **Whole talk** | **about 544 (9 min 4 s)** |

The web player's slide change takes under 0.7 s and overlaps the next clip's 0.35 s lead-in, so continuous
play on the website runs close to the narration total. Click-by-click builds play during the narration.

## Read from the files

1. **Numbers.** `build_deck.py` runs `check_numbers()` before writing anything; it passed.
2. **Package.** `verify_deck.py` (below): 27 slides, a transition on every slide, notes on every slide (36
   to 83 words), audio parts with the right relationship types on slides 1 to 13 and none on 14 to 27, every
   embedded clip identical to `audio/slide-NN.mp3`.
3. **Audio.** `audio_check.py`: loudness, peaks, silences, pace and a Whisper word error rate of 1.54%
   (`AUDIO_REVIEW.md`).
4. **Website.** `narration.json` has 13 entries (one per main slide), each with audio, captions and a
   transcript. Deck and presentation Playwright tests pass on all five projects.

### Output of `verify_deck.py`

```
author: Adham Elkhouly, Ashwin Pillanda Ravindra, Sanjay Kumar, Xiaoquan Dai
lastModifiedBy: Adham Elkhouly, Ashwin Pillanda Ravindra, Sanjay Kumar, Xiaoquan Dai
slides: 27; size 13.333 x 7.500 in

| Slide | Transition | Click steps | Animated objects | Native charts | Tables | Notes words | Audio part | Audio rel | Media rel | Audio s | Mean dB | Max dB |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | fade spd=med | 1 | 2 | 0 | 0 | 45 | media1.mp3 | audio | media | 29.12 | -17.5 | -1.6 |
| 2 | fade spd=med | 3 | 24 | 0 | 0 | 53 | media2.mp3 | audio | media | 46.48 | -17.3 | -1.7 |
| 3 | push/l spd=med | 1 | 9 | 0 | 1 | 55 | media3.mp3 | audio | media | 45.36 | -17.3 | -1.9 |
| 4 | fade spd=med | 4 | 24 | 0 | 0 | 69 | media4.mp3 | audio | media | 50.89 | -17.4 | -1.8 |
| 5 | fade spd=med | 5 | 25 | 0 | 0 | 53 | media5.mp3 | audio | media | 36.67 | -17.2 | -1.8 |
| 6 | push/l spd=med | 2 | 6 | 1 | 0 | 55 | media6.mp3 | audio | media | 46.86 | -17.4 | -1.7 |
| 7 | fade spd=med | 2 | 10 | 0 | 1 | 65 | media7.mp3 | audio | media | 51.43 | -17.3 | -1.7 |
| 8 | fade spd=med | 2 | 28 | 0 | 0 | 65 | media8.mp3 | audio | media | 33.54 | -17.5 | -1.8 |
| 9 | fade spd=med | 2 | 5 | 3 | 0 | 48 | media9.mp3 | audio | media | 46.56 | -17.4 | -1.9 |
| 10 | fade spd=med | 4 | 26 | 0 | 0 | 58 | media10.mp3 | audio | media | 31.15 | -17.2 | -1.8 |
| 11 | push/l spd=med | 3 | 12 | 0 | 0 | 61 | media11.mp3 | audio | media | 45.83 | -17.3 | -1.7 |
| 12 | fade spd=med | 1 | 10 | 0 | 0 | 36 | media12.mp3 | audio | media | 35.46 | -17.2 | -1.9 |
| 13 | fade spd=med | 2 | 6 | 0 | 0 | 43 | media13.mp3 | audio | media | 26.40 | -17.6 | -1.9 |
| 14 | push/l spd=med | 4 | 35 | 0 | 0 | 64 | - | - | - | - | - | - |
| 15 | fade spd=med | 0 | 0 | 0 | 0 | 52 | - | - | - | - | - | - |
| 16 | fade spd=med | 0 | 0 | 0 | 1 | 55 | - | - | - | - | - | - |
| 17 | fade spd=med | 0 | 0 | 0 | 1 | 56 | - | - | - | - | - | - |
| 18 | fade spd=med | 0 | 0 | 0 | 1 | 50 | - | - | - | - | - | - |
| 19 | fade spd=med | 4 | 34 | 0 | 0 | 83 | - | - | - | - | - | - |
| 20 | fade spd=med | 3 | 24 | 0 | 0 | 54 | - | - | - | - | - | - |
| 21 | fade spd=med | 0 | 0 | 0 | 1 | 50 | - | - | - | - | - | - |
| 22 | fade spd=med | 0 | 0 | 0 | 1 | 48 | - | - | - | - | - | - |
| 23 | fade spd=med | 0 | 0 | 0 | 1 | 48 | - | - | - | - | - | - |
| 24 | fade spd=med | 0 | 0 | 0 | 1 | 42 | - | - | - | - | - | - |
| 25 | fade spd=med | 0 | 0 | 0 | 1 | 50 | - | - | - | - | - | - |
| 26 | fade spd=med | 0 | 0 | 0 | 1 | 54 | - | - | - | - | - | - |
| 27 | fade spd=med | 0 | 0 | 0 | 1 | 43 | - | - | - | - | - | - |

total narration: 525.75 s (8 min 46 s)
checks: all passed
```

## Looked at

- **PowerPoint pages.** All 27 rendered pages were viewed. Fixed after the first render: the E4 card title
  running into its description (slide 4), a recommendation running into its evidence line (slide 11), a
  verdict wrapping on the trade-off slide, the three screenshots overflowing the page (slide 15) and the
  reference-answers table overflowing (slide 23, now one row per question).
- **Web deck.** Screenshots at 1440 px and 390 px of slides 4, 8, 10, 11, 15, 17 and 23, with reduced
  motion. Fixed: spacing on the trade-off slide, and its three cards now stack on a phone held upright.

## Not verified: needs a person

- **How the narration sounds**, and whether slide 10 is too fast. Checklist in `AUDIO_REVIEW.md`.
- **The real length of the talk with a live presenter.** The 1.5 s per slide change is an allowance.
- **PowerPoint itself.** The AppleScript checks were not re-run for this revision: whether PowerPoint opens
  the deck without a repair prompt, whether clicking the speaker icon plays the audio, and how PowerPoint
  (not LibreOffice) lays out the text.
- **The 3D scene** behind slides 1, 14 and 19 (`desk`, `pipeline`, `chunks`): the Playwright test with
  software WebGL checks that one canvas survives navigation, not how it looks.

## Things the team should look at

- Slide 2 uses real figures from Costco's report (net sales 297,247; US revenue 219,823) as examples of
  plausible wrong answers. The model did not give them.
- Slide 11's recommendations are informed by the results, not tested; the slide and narration say so.
- Slide 12's right column is a plan, not finished work.
- The backup WF-B slide says the exact `max_model_calls` value used for the main run was not saved.
- The narration rounds on purpose ("about 303 billion dollars", "about a fifth", "about a dollar
  thirty-four"); exact figures are on the slides.
- The exported PDF is larger than a plain PDF because LibreOffice carries the embedded audio into it.

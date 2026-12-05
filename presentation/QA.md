# QA record

Checked on 5 December 2026. Everything below was observed from files on disk. Nothing was opened in
Microsoft PowerPoint or Keynote, and nobody listened to the audio.

## What was checked, and how

1. **Numbers.** `build_deck.py` runs `check_numbers()` before building. It compares `deck.json` with
   `results/final/metrics.json` for: accuracy and correct/completed counts for E0, E1, E3, E4; mean input
   tokens; cost per call; median and p90 latency; all 32 cells of the per-question grid; E2 = 1 of 24; 104
   planned and 80 completed Flash runs; the 95%, 81% and 97.6% reductions; zero confident errors. The build
   passed. Other figures in the text (for example 16.7 points, HTTP 429 on 23 runs, 281 and 504 chunks, the
   two real model answers quoted on slides 4 and 5) were checked by hand against `docs/FINDINGS.md`,
   `metrics.json` and `canonical_runs.json` while writing. That hand check is not automated.
2. **Rendered slides.** The PPTX was converted with LibreOffice 26.8 (`render.sh`) and all 18 page images in
   `rendered/` were looked at, over four build-and-inspect rounds. Fixed along the way: theme shadows on
   every shape, an overlap on slide 3, wrapped labels on slide 10, old-style numerals that made "0" read as
   "o". In the final render no text overflows, overlaps or is cut off, and chart labels are readable.
3. **Package validity.** `~/.claude/skills/pptx/scripts/office/validate.py FinBench-10K.pptx` reports
   "All validations PASSED".
4. **Speaker notes.** Present on 18 of 18 slides (51 to 64 words each), read back from the notes parts.
5. **Transitions.** Each of the 18 slide XML files contains one `<p:transition spd="med">` element, placed
   after `<p:clrMapOvr>`: `<p:fade/>` on 14 slides and `<p:push dir="l"/>` on slides 4, 7, 12 and 17 (the
   first slide of a new chapter). There is no Morph transition anywhere in the deck.
6. **Animations.** Each slide has a `<p:timing>` tree with click-triggered Fade entrances (preset 10,
   0.5 s): 43 click steps in total, 1 to 5 per slide. Objects in one step appear together. Every animation
   target id was checked to exist on its slide. Charts fade in as whole objects; there is no bar-by-bar chart
   build.
7. **Charts and tables.** Native chart parts: 1 on slide 12 (accuracy), 3 on slide 13 (tokens, cost, median
   and p90 latency). Native tables: slide 8 (questions) and slide 14 (per-question grid). The pipeline,
   chunk diagram, experiment cards and the 24-run grid are native shapes.
8. **Audio files.** `ffprobe` and `ffmpeg volumedetect` on all 18 MP3s: MP3, mono, 44.1 kHz, 112 kbps; every
   file is longer than 5 s and none is silent (mean -17.2 to -17.7 dB, peak -1.6 to -1.9 dB). Total 523.6 s.
9. **Embedded audio.** Each slide has a picture shape with `<a:audioFile r:link>` (relationship type
   `.../relationships/audio`) and `<p14:media r:embed>` (type `.../2007/relationships/media`), both pointing
   at `ppt/media/mediaN.mp3`, plus a `<p:audio>` node and a click-to-play sequence in the timing tree. The 18
   embedded parts are byte-identical to `audio/slide-NN.mp3`.
10. **Captions.** One WebVTT cue per sentence. Start and end times come from the sample counts of the
    separately synthesized sentences and the inserted silences.

## Output of `verify_deck.py`

slides: 18; size 13.333 x 7.500 in

| Slide | Transition | Click steps | Animated objects | Native charts | Tables | Notes words | Audio part | Audio rel | Media rel | Audio s | Mean dB | Max dB |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | fade spd=med | 1 | 2 | 0 | 0 | 54 | media1.mp3 | audio | media | 29.61 | -17.3 | -1.9 |
| 2 | fade spd=med | 2 | 10 | 0 | 0 | 60 | media2.mp3 | audio | media | 30.31 | -17.5 | -1.9 |
| 3 | fade spd=med | 3 | 9 | 0 | 0 | 51 | media3.mp3 | audio | media | 30.72 | -17.4 | -1.9 |
| 4 | push/l spd=med | 2 | 7 | 0 | 0 | 56 | media4.mp3 | audio | media | 25.53 | -17.7 | -1.9 |
| 5 | fade spd=med | 2 | 9 | 0 | 0 | 54 | media5.mp3 | audio | media | 28.20 | -17.5 | -1.8 |
| 6 | fade spd=med | 3 | 31 | 0 | 0 | 56 | media6.mp3 | audio | media | 31.83 | -17.4 | -1.8 |
| 7 | push/l spd=med | 1 | 4 | 0 | 0 | 54 | media7.mp3 | audio | media | 25.74 | -17.2 | -1.9 |
| 8 | fade spd=med | 2 | 4 | 0 | 1 | 54 | media8.mp3 | audio | media | 29.25 | -17.7 | -1.8 |
| 9 | fade spd=med | 4 | 24 | 0 | 0 | 64 | media9.mp3 | audio | media | 27.46 | -17.5 | -1.6 |
| 10 | fade spd=med | 4 | 35 | 0 | 0 | 56 | media10.mp3 | audio | media | 30.61 | -17.3 | -1.7 |
| 11 | fade spd=med | 5 | 25 | 0 | 0 | 60 | media11.mp3 | audio | media | 32.09 | -17.5 | -1.8 |
| 12 | push/l spd=med | 2 | 5 | 1 | 0 | 58 | media12.mp3 | audio | media | 28.65 | -17.5 | -1.9 |
| 13 | fade spd=med | 2 | 5 | 3 | 0 | 59 | media13.mp3 | audio | media | 27.37 | -17.6 | -1.9 |
| 14 | fade spd=med | 2 | 10 | 0 | 1 | 57 | media14.mp3 | audio | media | 30.91 | -17.5 | -1.8 |
| 15 | fade spd=med | 2 | 8 | 0 | 0 | 60 | media15.mp3 | audio | media | 30.06 | -17.2 | -1.9 |
| 16 | fade spd=med | 2 | 5 | 0 | 0 | 61 | media16.mp3 | audio | media | 29.27 | -17.4 | -1.9 |
| 17 | push/l spd=med | 1 | 10 | 0 | 0 | 59 | media17.mp3 | audio | media | 28.78 | -17.3 | -1.7 |
| 18 | fade spd=med | 3 | 9 | 0 | 0 | 54 | media18.mp3 | audio | media | 27.24 | -17.3 | -1.9 |

total narration: 523.62 s (8 min 44 s)
checks: all passed

## What could NOT be verified

- **Playback in PowerPoint.** Transitions, click animations and audio were verified as XML and package
  parts only. Whether PowerPoint plays them as intended, or asks to repair the file on opening, was not
  tested. The audio and animation XML was written by hand to match what PowerPoint itself saves; python-pptx
  has no API for either. Open the deck in PowerPoint once, run the slide show, click a speaker icon, and
  re-save. The separate files in `audio/` are the fallback.
- **How the narration sounds.** Levels and durations were measured; nobody listened. Pronunciation of the
  team's names (the TTS input writes "Xiaoquan" as "Shao-chwen"), of "Costco" and "Nike",
  and of the spelled-out numbers should be checked by ear.
- **Appearance in PowerPoint.** The PDF and PNGs come from LibreOffice, which lays out text and charts a
  little differently. Headless LibreOffice on this Mac could not see the system fonts, so `render.sh` gives it
  a private profile with copies of Georgia, Avenir Next and Menlo. The speaker icon renders as LibreOffice's
  own media placeholder in the PDF, not the icon stored in the PPTX.
- **The conditional number format on slide 12** (`[=100]0"%";0.0"%"`, so the label reads 100% and 83.3%)
  rendered correctly in LibreOffice; not seen in PowerPoint.
- **The n8n screenshot path on slide 10.** No screenshot existed, so that branch of the build never ran.
- **The underlying results.** This QA covers the deck. The limits in `docs/FINDINGS.md` still apply: 8
  questions, an answer key without human sign-off, an LLM judge not validated against human labels.

## Things the team should look at

- Slide 2 uses two real figures from Costco's filing (net sales 297,247 and United States segment revenue
  219,823) as examples of plausible wrong answers. They illustrate the risk. They are not answers the model
  gave: the model made no confident errors.
- Slide 3 quotes the filing sizes given in the project brief (about 54,000 and 95,000 tokens). Those two
  figures are not in `docs/FINDINGS.md`.
- "About 5x cheaper" and "a fifth of the price" are $0.0350 / $0.0066 = 5.3, rounded.
- `deck.json` narration writes some figures as digits ("303 billion", "10-K"); `make_narration.py` spells
  them out for the TTS engine.
- The exported PDF is about 8 MB because LibreOffice carries the embedded audio into it.

# QA record

Checked on 5 December 2026, after the plain-language revision (see `CONCEPT_AUDIT.md`).

Three kinds of evidence are kept apart below:

- **Read from the files** by a script (package XML, audio measurements).
- **Reported by Microsoft PowerPoint itself** (16.115.3 for Mac), driven by AppleScript. PowerPoint opened
  the deck, listed its objects, ran the slide show and started each audio clip.
- **Not verified:** anything that needs a person to look at PowerPoint's screen or listen. Nobody has
  listened to the narration. No sound was heard by anyone or anything during these checks.

## What changed in this revision

- Every technical term is now explained in plain words on the slide where it first appears, or before.
  55 terms audited, 49 changed. Table in `CONCEPT_AUDIT.md`.
- All 18 narrations rewritten for speech: short sentences, at most three quantities each, 76 to 108 words.
- All audio, transcripts, captions and the manifest regenerated. Narration is now 675.76 s (11 min 16 s);
  it was 523.6 s (8 min 44 s). The extra time is the explanations.
- Four pronunciation inputs that were wrong in the previous build were fixed ("Nike" was read as one
  syllable, "AI" as "uh eye", "Xiaoquan" spelled out "C-H", "Adham" lost its h). See `AUDIO_REVIEW.md`.
- `deck.json`: same 18 slides, same `id`, `n`, `chapter` and `visual.type`, same visual data shape, same
  numbers. Added two optional fields: `glossary` on slides 1 to 16 (not drawn in the PowerPoint) and
  `visual.measure_notes` on slide 7 (drawn as a caption under each measure). Slide 2's first card has two
  `lines` where it had one; the other two cards already had two.
- PPTX core properties: `lastModifiedBy` was python-pptx's template default ("Steve Canny"). It is now the
  four team names, the same as the author field. `verify_deck.py` checks it.
- Layout changes for the added text: slide 3 (filing bars moved down), slide 8 (table rows slightly
  shorter, note moved up), slide 10 (footnote moved up), slide 12 (side text smaller).

## Read from the files

1. **Numbers.** `build_deck.py` runs `check_numbers()` before building. It compares `deck.json` with
   `results/final/metrics.json` for: accuracy and correct/completed counts for E0, E1, E3, E4; mean input
   tokens; cost per call; median and p90 latency; all 32 cells of the per-question grid; E2 = 1 of 24; 104
   planned and 80 completed Flash runs; the 95%, 81% and 97.6% reductions; zero confident errors. The build
   passed. A separate comparison of the old and new `deck.json` confirmed that every number inside every
   `visual` block is unchanged. Figures that appear only in prose (16.7 points, 23 runs with HTTP 429, 281
   and 504 chunks, "about a twentieth of the text" = 3,902 / 77,439, "about a fifth" = $0.0066 / $0.0350)
   were checked by hand against `docs/FINDINGS.md`. That hand check is not automated.
2. **Rendered slides.** The PPTX was converted with LibreOffice (`render.sh`) and all 18 page images in
   `rendered/` were looked at after the final build. The added text caused overflow or overlap on slides
   3, 6, 8, 9, 10 and 12 in the first render; each was fixed and re-rendered. In the final render no text
   overflows, overlaps or is cut off.
3. **Package validity.** `~/.claude/skills/pptx/scripts/office/validate.py FinBench-10K.pptx` reports
   "All validations PASSED".
4. **Speaker notes.** Present on 18 of 18 slides (53 to 67 words).
5. **Transitions, animations, charts, tables, embedded audio.** See the `verify_deck.py` table below. The 18
   embedded audio parts are byte-identical to `audio/slide-NN.mp3`.
6. **Transcripts and captions.** `transcripts/slide-NN.txt` equals the `narration` text in `deck.json` on
   all 18 slides, and the caption cues joined together equal it too.
7. **Audio measurements.** Duration, loudness, peaks, silences, words per minute and a speech-recognition
   word error rate, per slide, are in `AUDIO_REVIEW.md`. Summary: -17.0 to -16.5 LUFS, true peak at most
   -1.6 dBFS, 0.38 s or more of silence before the first word and 0.66 s or more after the last, no gap
   longer than 1.10 s, 136 to 159 words per minute, word error rate 1.09% (Whisper base.en) and 0.63%
   (small.en) with no finance or AI term misheard by both models.

### Output of `verify_deck.py`

author: Adham Elkhouly, Ashwin Pillanda Ravindra, Sanjay Kumar, Xiaoquan Dai
lastModifiedBy: Adham Elkhouly, Ashwin Pillanda Ravindra, Sanjay Kumar, Xiaoquan Dai
slides: 18; size 13.333 x 7.500 in

| Slide | Transition | Click steps | Animated objects | Native charts | Tables | Notes words | Audio part | Audio rel | Media rel | Audio s | Mean dB | Max dB |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | fade spd=med | 1 | 2 | 0 | 0 | 62 | media1.mp3 | audio | media | 39.35 | -17.5 | -1.6 |
| 2 | fade spd=med | 2 | 10 | 0 | 0 | 58 | media2.mp3 | audio | media | 36.49 | -17.6 | -1.9 |
| 3 | fade spd=med | 3 | 9 | 0 | 0 | 53 | media3.mp3 | audio | media | 39.90 | -17.6 | -1.9 |
| 4 | push/l spd=med | 2 | 7 | 0 | 0 | 53 | media4.mp3 | audio | media | 38.37 | -17.4 | -1.9 |
| 5 | fade spd=med | 2 | 9 | 0 | 0 | 54 | media5.mp3 | audio | media | 36.26 | -17.5 | -1.9 |
| 6 | fade spd=med | 3 | 31 | 0 | 0 | 56 | media6.mp3 | audio | media | 37.64 | -17.6 | -1.8 |
| 7 | push/l spd=med | 1 | 8 | 0 | 0 | 54 | media7.mp3 | audio | media | 36.48 | -17.7 | -1.8 |
| 8 | fade spd=med | 2 | 4 | 0 | 1 | 61 | media8.mp3 | audio | media | 42.64 | -17.4 | -1.8 |
| 9 | fade spd=med | 4 | 24 | 0 | 0 | 64 | media9.mp3 | audio | media | 39.22 | -17.4 | -1.9 |
| 10 | fade spd=med | 4 | 35 | 0 | 0 | 59 | media10.mp3 | audio | media | 39.70 | -17.0 | -1.8 |
| 11 | fade spd=med | 5 | 25 | 0 | 0 | 60 | media11.mp3 | audio | media | 40.43 | -17.4 | -1.7 |
| 12 | push/l spd=med | 2 | 5 | 1 | 0 | 58 | media12.mp3 | audio | media | 33.54 | -17.5 | -1.6 |
| 13 | fade spd=med | 2 | 5 | 3 | 0 | 59 | media13.mp3 | audio | media | 36.45 | -17.5 | -1.8 |
| 14 | fade spd=med | 2 | 10 | 0 | 1 | 57 | media14.mp3 | audio | media | 37.65 | -17.4 | -1.7 |
| 15 | fade spd=med | 2 | 8 | 0 | 0 | 67 | media15.mp3 | audio | media | 36.12 | -17.4 | -1.8 |
| 16 | fade spd=med | 2 | 5 | 0 | 0 | 62 | media16.mp3 | audio | media | 39.74 | -17.5 | -1.9 |
| 17 | push/l spd=med | 1 | 10 | 0 | 0 | 59 | media17.mp3 | audio | media | 35.91 | -17.4 | -1.6 |
| 18 | fade spd=med | 3 | 9 | 0 | 0 | 54 | media18.mp3 | audio | media | 29.87 | -17.5 | -1.9 |

total narration: 675.76 s (11 min 16 s)
checks: all passed

## Reported by PowerPoint itself

Scripts: `ppt_check.applescript` and `ppt_show.applescript` (run with `osascript <script> <full path to the
PPTX>`). Each runs inside `with timeout`. PowerPoint was not running beforehand; it was started by the
script and quit afterwards. The deck was closed without saving, and its SHA-256 was the same before and
after.

**Opening.** `open` returned in normal time and the next command read the presentation. No repair dialog
blocked it and the scripting did not hang. (A repair prompt would have stopped the script at that point.
Nobody watched the screen, so a non-blocking banner cannot be ruled out.)

**Objects PowerPoint lists** (`ppt_check.applescript`):

| What | PowerPoint reports |
|---|---|
| Slides | 18 |
| Media shapes | 18, one per slide, each named "Narration slide N", `shape type media`, `media type sound` |
| Effects in each slide's main animation sequence | 2, 10, 9, 7, 9, 31, 8, 4, 24, 35, 25, 5, 5, 10, 8, 5, 10, 9 (total 216). Equal, slide by slide, to the "Animated objects" column above. First effect on every slide: `animation type fade` |
| Sequences in each slide's timeline | 1 on every slide (the click-to-play sequence for the audio icon). PowerPoint counts it but would not list the effect inside it through scripting ("The object you are trying to access does not exist") |
| Transitions | `fade` on 14 slides, `push left` on slides 4, 7, 12 and 17 |
| Speaker notes | text on all 18 notes pages (53 to 67 words; PowerPoint's word count differs by one or two from the script's on a few slides) |

**Slide show** (`ppt_show.applescript`). `run slide show` started a show (`slide show state running`,
position 1). The script then sent `go to next slide` until each slide was reached. The number of commands
needed was click steps + 1 for every slide, which means PowerPoint stepped through every click animation
before advancing. On each of the 18 slides the script asked PowerPoint for the audio shape's player
(`get player from`), sent `play player`, read the state and position twice 0.7 s apart, and sent
`stop player`:

```
slides=18
slide_show_started: position=1 state=slide show state running
slide 1: next_commands=0 show_position=1 player state playing at 420 ms, then player state playing at 1128 ms; after stop: player state stopped
slide 2: next_commands=2 show_position=2 player state playing at 619 ms, then player state playing at 1328 ms; after stop: player state stopped
slide 3: next_commands=3 show_position=3 player state playing at 626 ms, then player state playing at 1334 ms; after stop: player state stopped
slide 4: next_commands=4 show_position=4 player state playing at 644 ms, then player state playing at 1352 ms; after stop: player state stopped
slide 5: next_commands=3 show_position=5 player state playing at 630 ms, then player state playing at 1339 ms; after stop: player state stopped
slide 6: next_commands=3 show_position=6 player state playing at 625 ms, then player state playing at 1334 ms; after stop: player state stopped
slide 7: next_commands=4 show_position=7 player state playing at 614 ms, then player state playing at 1322 ms; after stop: player state stopped
slide 8: next_commands=2 show_position=8 player state playing at 621 ms, then player state playing at 1329 ms; after stop: player state stopped
slide 9: next_commands=3 show_position=9 player state playing at 625 ms, then player state playing at 1333 ms; after stop: player state stopped
slide 10: next_commands=5 show_position=10 player state playing at 625 ms, then player state playing at 1334 ms; after stop: player state stopped
slide 11: next_commands=5 show_position=11 player state playing at 634 ms, then player state playing at 1342 ms; after stop: player state stopped
slide 12: next_commands=6 show_position=12 player state playing at 618 ms, then player state playing at 1326 ms; after stop: player state stopped
slide 13: next_commands=3 show_position=13 player state playing at 616 ms, then player state playing at 1325 ms; after stop: player state stopped
slide 14: next_commands=3 show_position=14 player state playing at 621 ms, then player state playing at 1330 ms; after stop: player state stopped
slide 15: next_commands=3 show_position=15 player state playing at 617 ms, then player state playing at 1326 ms; after stop: player state stopped
slide 16: next_commands=3 show_position=16 player state playing at 621 ms, then player state playing at 1330 ms; after stop: player state stopped
slide 17: next_commands=3 show_position=17 player state playing at 630 ms, then player state playing at 1338 ms; after stop: player state stopped
slide 18: next_commands=2 show_position=18 player state playing at 625 ms, then player state playing at 1334 ms; after stop: player state stopped
slide_show_exited; players_that_advanced=18
closed_without_saving; presentations_open=0
```

On 18 of 18 slides PowerPoint's player reported `playing` and its position moved forward by about 0.7 s
between the two readings, then `stopped`. So PowerPoint decodes and plays every embedded clip. The test ran
about 1.4 s of each clip through whatever output device the Mac had selected at the time; nobody was
listening for it.

**What this does not show.** The player was started by a scripting command, not by a mouse click on the
speaker icon. The click-to-play trigger exists in the file and PowerPoint counts its sequence, but nobody
clicked it. And a player position that advances is not the same as sound coming out of a speaker: output
device, volume and mute were not checked.

## Not verified: needs a person

- **That the narration is audible** in PowerPoint on the presentation machine, at a sensible volume.
- **That clicking the speaker icon** in a slide show starts and pauses the audio.
- **How the narration sounds:** naturalness, pacing, emphasis, and the pronunciation of the four team names
  ("Adham" is voiced "AD-ham", "Xiaoquan" roughly "shyow-chwen"; both are guesses). Checklist in
  `AUDIO_REVIEW.md`; two-and-a-half-minute sample in `audio/review_sample.mp3`.
- **How the slides look in PowerPoint.** The page images come from LibreOffice, which lays out text and
  charts a little differently. PowerPoint's own rendering was not captured or looked at. Headless
  LibreOffice on this Mac could not see the system fonts, so `render.sh` gives it a private profile with
  copies of Georgia, Avenir Next and Menlo. The speaker icon renders as LibreOffice's own media placeholder
  in the PDF.
- **The conditional number format on slide 12** (`[=100]0"%";0.0"%"`) rendered correctly in LibreOffice;
  not seen in PowerPoint.
- **The n8n screenshot path on slide 10.** No screenshot existed, so that branch of the build never ran.
- **The website.** It keeps its own copy of the deck data. That copy was not touched in this revision, so
  the site still shows the previous wording and audio until it is re-synced. The site does not draw
  `glossary` or `measure_notes`.
- **The underlying results.** This QA covers the deck. The limits in `docs/FINDINGS.md` still apply: 8
  questions, an answer key without human sign-off, an AI judge not validated against human labels.

## Things the team should look at

- Slide 2 uses two real figures from Costco's filing (net sales 297,247 and United States segment revenue
  219,823) as examples of plausible wrong answers. They are not answers the model gave: the model made no
  confident errors.
- Slide 3 quotes the filing sizes given in the project brief (about 54,000 and 95,000 tokens). Those two
  figures are not in `docs/FINDINGS.md`.
- Plain-words definitions written for this revision are not in `docs/FINDINGS.md` either, and should be
  read by someone who knows the subject: EBIT as "profit before interest and tax"; net sales as "revenue
  without the membership fees"; GAAP as "the official US accounting rulebook"; HTTP 429 as "too many
  requests"; a 10-K as the report "every company whose shares trade on the US stock market" files; the
  SEC as "the markets regulator".
- Slide 16 says the larger-model experiment could not run because the cloud service had no capacity for
  us, and that this is a limit of the service, not evidence about the model. It makes no claim about how
  the larger model reasons.
- The narration rounds on purpose: "about 303 billion dollars", "roughly 54 thousand tokens", "about a
  fifth" of the estimated cost (5.3 times), "about a twentieth of the text" (5.0%), "83 percent" (83.3%).
  The exact figures are on the slides.
- The accounting names in the question list on slides 8 and 14 (gross margin, operating income, net
  income) are not explained. The narration says some questions "depend on accounting labels".
- At 11 min 16 s of narration the deck runs longer than before. If there is a time limit, the narration on
  slides 9, 10 and 11 is the easiest to shorten.
- The exported PDF is about 10 MB because LibreOffice carries the embedded audio into it.

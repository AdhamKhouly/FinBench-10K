# FinBench-10K final presentation

Thirteen narrated slides for the timed talk, then fourteen backup slides for questions. Speaker notes on
every slide; one narration audio file per main slide.

**The deck text, the speaker notes and the narration are AI-assisted drafts.** The team (Adham Elkhouly,
Ashwin Pillanda Ravindra, Sanjay Kumar, Xiaoquan Dai) must review every slide against `docs/FINDINGS.md`,
edit the wording into their own, and present it themselves. The narration is a synthetic voice for rehearsal
and for the web version. It is not a recording of any team member and should not be submitted as one.

## The talk: 13 main slides, about 9 minutes

The main slides tell the research story: the problem, how we designed the test, what we found, the
trade-off, what it means for a business, and the limits. Technical set-up (n8n, embeddings, cosine
similarity, settings) is in the backup slides, not in the timed talk.

| # | Slide | Narration |
|---:|---|---:|
| 1 | One simple question | 29.1 s |
| 2 | The business problem: the right number, at a sensible cost | 46.5 s |
| 3 | Our research design: two reports, eight questions | 45.4 s |
| 4 | Five ways to test an AI: an open-book exam | 50.9 s |
| 5 | How we checked the answers | 36.7 s |
| 6 | Accuracy: the report made the difference | 46.9 s |
| 7 | Why RAG wasn't perfect: two different misses | 51.4 s |
| 8 | The larger model: a comparison we couldn't finish | 33.5 s |
| 9 | Efficiency: RAG read far less, and cost far less | 46.6 s |
| 10 | The trade-off: the cheapest option isn't the best one | 31.1 s |
| 11 | What should businesses do? | 45.8 s |
| 12 | Limitations, and what we'd do next | 35.5 s |
| 13 | More information improves accuracy. The right information improves efficiency. | 26.4 s |
| | **Total narration (measured from the audio files)** | **525.75 s** |

**Timing.** The narration files add up to 525.75 s (8 min 46 s). The audio does
not include moving between slides: in PowerPoint a fade or push transition (speed "med") plus the click that
starts the next clip; on the website the slide change (under 0.7 s) while the next clip loads. We allow
1.5 s for each of the 12 slide changes, 18 s in all, which gives about **544 s (9 min
4 s)** for the whole talk. Click-by-click builds play during the narration, so they add no time.
The talk stays under 10 minutes unless the slide changes take more than 6 s each.

## Backup slides (not narrated, not timed)

Shown only if someone asks. In PowerPoint they follow the conclusion; on the website they form the
"Appendix" chapter, and continuous play stops at slide 13.

| # | Slide |
|---:|---|
| 14 | Backup: the three n8n workflows |
| 15 | Backup: our workflows in the n8n editor |
| 16 | Backup: WF-A settings (prepare the documents) |
| 17 | Backup: WF-B settings (ask the AI) |
| 18 | Backup: WF-C settings (check the answers) |
| 19 | Backup: how our RAG search picks 8 passages |
| 20 | Backup: cosine similarity, in plain words |
| 21 | Backup: chunk size and overlap |
| 22 | Backup: all eight questions |
| 23 | Backup: our reference answers |
| 24 | Backup: the answer format (JSON) |
| 25 | Backup: how each metric is calculated |
| 26 | Backup: retries and data cleanup |
| 27 | Backup: pricing assumptions |

## What is here

| Path | What it is |
|---|---|
| `deck.json` | The single source for slide text, visuals data, speaker notes and narration. Edit this, then rebuild. |
| `FinBench-10K.pptx` | Editable 16:9 PowerPoint. Native text, shapes, tables and charts; notes on every slide; narration embedded. |
| `FinBench-10K.pdf` | LibreOffice export of the deck, for a quick look. Fonts and spacing can differ slightly from PowerPoint. |
| `rendered/slide-NN.png` | One image per slide from that PDF (used for visual QA). |
| `audio/slide-NN.mp3` | Narration, one file per main slide 1 to 13 (mono, 44.1 kHz, 112 kbps, loudness-normalized). Backup slides have none. |
| `audio/review_sample.mp3` | Slides 1, 6, 7 and 10 joined with one-second gaps, for a quick listening check. Written by `make_narration.py`. |
| `transcripts/slide-NN.txt` | The narration text as written. |
| `captions/slide-NN.vtt` | WebVTT captions, one cue per sentence, timed from the per-sentence audio. |
| `narration_manifest.json` | Slide-to-file map, durations, words per minute, total runtime, TTS engine, model, voice and licence. |
| `build_deck.py` | Builds the PPTX from `deck.json`, `../results/final/metrics.json` and `../frozen/MANIFEST.json`. One drawing function per `visual.type`. |
| `make_narration.py` | Synthesizes the narration, transcripts, captions, manifest and review sample for the main slides (it skips slides marked `appendix`), and deletes files left over from removed slides. `--only 3,8` redoes just those slides. |
| `audio_check.py` | Measures the audio: loudness, peaks, silences, words per minute, and a local Whisper word error rate. |
| `ppt_check.applescript`, `ppt_show.applescript` | Ask Microsoft PowerPoint what it sees in the deck, run the slide show and start each audio clip (not re-run for this revision). |
| `render.sh` | PPTX to PDF to PNG. |
| `verify_deck.py` | Reads the saved PPTX package and the audio files and prints what is really in them. |
| `QA.md` | What was checked, how, and what could not be checked. |
| `CONCEPT_AUDIT.md` | Every technical term: where it was first used, where it is now explained, and the fix. |
| `AUDIO_REVIEW.md` | Audio measurements, the word-error-rate table, and a listening checklist for the owner to fill in. |
| `assets/` | The small speaker icons used as the audio poster image. |
| `WEB_DECK_NOTES.md` | How the web version (`/presentation/`) differs from the PowerPoint. |

Not committed (see `.gitignore`): `.venv-tts/`, `tts-models/` (about 354 MB), `.lo-profile/`, `audio/_work/`.

## Rebuild

```sh
# 1. Deck (needs python-pptx, lxml, Pillow)
python3 presentation/build_deck.py          # stops if deck.json and metrics.json disagree on a number
sh presentation/render.sh                   # PDF + PNGs (needs LibreOffice and poppler)
python3 presentation/verify_deck.py         # transitions, animations, notes, media parts, audio levels

# 2. Narration (only if the narration text in deck.json changed)
/opt/homebrew/bin/python3.12 -m venv presentation/.venv-tts
presentation/.venv-tts/bin/pip install kokoro-onnx soundfile numpy
mkdir -p presentation/tts-models && cd presentation/tts-models
curl -LO https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.onnx
curl -LO https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin
cd ../.. && presentation/.venv-tts/bin/python presentation/make_narration.py   # needs ffmpeg
python3 presentation/build_deck.py          # re-embed the new audio

# 3. Audio checks (optional; downloads a Whisper model once, then runs locally)
presentation/.venv-tts/bin/pip install faster-whisper jiwer whisper-normalizer
presentation/.venv-tts/bin/python presentation/audio_check.py

# 4. PowerPoint's own view of the deck (optional; needs Microsoft PowerPoint; plays each clip for a second)
osascript presentation/ppt_check.applescript "$PWD/presentation/FinBench-10K.pptx"
osascript presentation/ppt_show.applescript  "$PWD/presentation/FinBench-10K.pptx"
```

`render.sh` starts LibreOffice, which cannot run inside a command sandbox.

Charts and the per-question grid read their values from `results/final/metrics.json`. The other figures are
typed once in `deck.json`; before it writes anything, `build_deck.py` checks them against `metrics.json` and
`frozen/MANIFEST.json`: every accuracy and count on the accuracy slide, every token, cost and latency value,
all 32 cells of the per-question grid, 104 planned / 81 completed / 80 Flash tests, planned tests per
experiment, the question list and the unanswerable question, the 95% / 81% / 35% comparisons, zero confident
errors, 3 false abstentions and 1 partial on E3, E2's 23 HTTP 429 endings, 151 HTTP 401 / 24 HTTP 429 / 1 HTTP
503 attempts, 259 sheet rows / 153 superseded / 2 pilot rows, 18 judge calls, the $1.34 total, the retrieval
settings, Nike's EBIT, every figure on the trade-off slide, and that narrated slides come first and backup
slides have no narration. The settings tables on the backup slides were copied from the workflow files
(see `docs/EXPERIMENT_GUIDE.md`).

## Narration

- **Engine:** Kokoro TTS through `kokoro-onnx`, run locally. No paid API, no cloud endpoint. No project text
  left this machine; the only download was the model itself, from the kokoro-onnx GitHub releases.
- **Model:** Kokoro-82M v1.0 (`kokoro-v1.0.onnx`, `voices-v1.0.bin`). Model weights Apache-2.0; `kokoro-onnx` MIT.
- **Voice:** `af_heart`, a stock synthetic American English voice that ships with the model, at speed 0.93.
  It is not a clone or imitation of a real person.
- **Script:** written in the team's voice ("we tested", "we found") for someone new to the subject. Short
  sentences, a question now and then, few numbers per slide; the exact figures stay on the slide. 56 to 132
  words per slide. Every sentence is also on screen as a caption, and the full text is in the transcript, so
  nothing is audio-only.
- **Pacing:** each sentence is synthesized separately. Silence: 0.35 s lead-in, 0.45 s between sentences,
  0.70 s after a question, 0.90 s before a sentence that carries a key finding (`KEY_CUES`), 0.60 s tail.
  Measured pace is 115 to 168 words per minute (slide 10 is the fastest).
- **Pronunciation:** the TTS input uses spoken forms ("ten K", "gap" for GAAP, "ee-bit" for EBIT, "rag",
  "jason" for JSON, "n eight n", "S E C", "Nikey" for Nike, "E zero", "four twenty-nine", "four oh one",
  "C oh three" and "N oh two" for question IDs, numbers in words).
  Two names have their phonemes set directly (Adham, Xiaoquan). Each form was checked against the phonemes
  the engine produces. The transcripts and captions keep the normal written form.
- **Total runtime:** 525.75 seconds of narration across 13 main slides, 26.4 to 51.4 seconds per slide.
- **Checked by measurement, not by ear.** Nobody has listened to it. `AUDIO_REVIEW.md` has the numbers and a
  checklist for a person to fill in. Start with `audio/review_sample.mp3`.

In PowerPoint the narration for a slide is the small speaker icon at the bottom right. It is set to play when
clicked, not automatically, so the team can present live without it. The PowerPoint AppleScript checks were
not re-run for this revision; `verify_deck.py` confirms 13 embedded audio parts with the right
relationships. Whether the sound is audible in PowerPoint, and whether a mouse click on the icon starts it,
still needs a person (`QA.md`).

## Plain-language definitions

The slides carry one short definition where a term first appears, and the narration explains it. Some slides
also have a `glossary` list in `deck.json` with the same definitions; the website shows
it under the slide ("New on this slide, in plain words"). The PowerPoint does not draw `glossary`.

## Design

Cool, restrained neutrals (near-white `F5F7FA` background, `111827` ink), one cobalt accent for the AI flow,
amber only as a highlighter on report text, green and red only for verdicts and always next to a tick, a
cross or a word. Two dark slides open and close the talk. All text is Avenir Next (headings bold, body
regular) and figures from the reports are Menlo; both ship with macOS. On a machine without them PowerPoint
substitutes a font and spacing shifts. The web version uses the site's own tokens and fonts
(`website/src/app/globals.css`).

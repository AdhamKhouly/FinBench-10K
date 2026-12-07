# FinBench-10K final presentation

A 16-slide deck with speaker notes and one narration audio file per slide.

**The deck text, the speaker notes and the narration are AI-assisted drafts.** The team (Adham Elkhouly,
Ashwin Pillanda Ravindra, Sanjay Kumar, Xiaoquan Dai) must review every slide against `docs/FINDINGS.md`,
edit the wording into their own, and present it themselves. The narration is a synthetic voice for rehearsal
and for the web version. It is not a recording of any team member and should not be submitted as one.

The deck is written for a viewer who has never seen an annual report, an AI evaluation or RAG, in the voice
of the four of us presenting our own work (see `../website/CONTENT_GUIDE.md`). It builds the story one idea
per slide: the question, why reports are hard, our data, what we measured, the five experiments, how RAG
works, the project step by step, how we built and scored it, the results, what went wrong, what we learned,
limits and next steps.
Every term is explained in plain words where it first appears; `CONCEPT_AUDIT.md` lists each one.

| # | Slide | One idea |
|---:|---|---|
| 1 | Can AI reliably answer financial questions? | The question, with the Costco revenue example |
| 2 | Why financial reports are hard for AI | Several revenue-like numbers at Costco; no "operating income" line at Nike |
| 3 | What data we used: two annual reports | Costco and Nike fiscal 2026 10-Ks, and the documented reason for choosing them |
| 4 | What we wanted to measure: 8 questions, asked many times | 8 unique questions; 104 planned tests are repeats |
| 5 | Our five experiments: same questions, different context | Descriptive names first, E0 to E4 second |
| 6 | How RAG works: search first, then answer | Cut, embed, find the closest, send; why a missed section causes a miss (C03) |
| 7 | How we did the project, step by step | Eight steps in order: plan, download, convert, questions, rules, build, run, write up |
| 8 | How we built it: three n8n workflows | WF-A, WF-B, WF-C; Vertex AI; Google Sheets |
| 9 | How we checked answers: six checks, almost all by code | Automated scoring system; AI judge only for 18 narrative checks |
| 10 | Accuracy: 1 of 8 without the report, 24 of 24 with it | Accuracy with denominators; E2 excluded; no wrong figures, misses explained |
| 11 | Cost and response time: RAG was much cheaper and faster | Estimates, not invoices |
| 12 | What went wrong with RAG: one search miss, one labelling slip | C03 refusals and the N02 partial answer |
| 13 | What went wrong running the tests | E2 capacity limit (429) and expired access tokens (401) |
| 14 | What we learned | Five takeaways, each with its evidence |
| 15 | Limitations, and what we'd improve next | Limits, and proposals (not done work) |
| 16 | Give the AI the right part of the report, and check its work | Conclusion |

## What is here

| Path | What it is |
|---|---|
| `deck.json` | The single source for slide text, visuals data, speaker notes and narration. Edit this, then rebuild. |
| `FinBench-10K.pptx` | Editable 16:9 PowerPoint. Native text, shapes, tables and charts; notes on every slide; narration embedded. |
| `FinBench-10K.pdf` | LibreOffice export of the deck, for a quick look. Fonts and spacing can differ slightly from PowerPoint. |
| `rendered/slide-NN.png` | One image per slide from that PDF (used for visual QA). |
| `audio/slide-NN.mp3` | Narration, one file per slide (mono, 44.1 kHz, 112 kbps, loudness-normalized). |
| `audio/review_sample.mp3` | Slides 1, 6, 10 and 13 joined with one-second gaps (2 min 41 s), for a quick listening check. Written by `make_narration.py`. |
| `transcripts/slide-NN.txt` | The narration text as written. |
| `captions/slide-NN.vtt` | WebVTT captions, one cue per sentence, timed from the per-sentence audio. |
| `narration_manifest.json` | Slide-to-file map, durations, words per minute, total runtime, TTS engine, model, voice and licence. |
| `build_deck.py` | Builds the PPTX from `deck.json`, `../results/final/metrics.json` and `../frozen/MANIFEST.json`. One drawing function per `visual.type`. |
| `make_narration.py` | Synthesizes the narration, transcripts, captions, manifest and review sample, and deletes files left over from removed slides. `--only 3,8` redoes just those slides. |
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
typed once in `deck.json`; before it writes anything, `build_deck.py` checks against `metrics.json` and
`frozen/MANIFEST.json`: every accuracy and count on the accuracy slide, every token, cost and latency value,
all 32 cells of the per-question grid, 104 planned / 81 completed / 80 Flash tests, planned tests per
experiment, the question list and the unanswerable question, the 95% / 81% / 35% comparisons, zero confident
errors, 3 false abstentions and 1 partial on E3, E2's 23 HTTP 429 endings, the 151 HTTP 401 attempts, 18
judge calls, the $1.34 total, the retrieval settings, Nike's EBIT, the filings' token and character counts
and year-ends, the 8 questions and 104 planned tests on the step-by-step slide, and that the answer key is
still pending manual verification.

The pipeline slide is drawn with native shapes. The rendered n8n workflow diagrams
(`docs/diagrams/WF-*.png`) are too wide to read on a slide; they are on the website's How It Works page.

## Narration

- **Engine:** Kokoro TTS through `kokoro-onnx`, run locally. No paid API, no cloud endpoint. No project text
  left this machine; the only download was the model itself, from the kokoro-onnx GitHub releases.
- **Model:** Kokoro-82M v1.0 (`kokoro-v1.0.onnx`, `voices-v1.0.bin`). Model weights Apache-2.0; `kokoro-onnx` MIT.
- **Voice:** `af_heart`, a stock synthetic American English voice that ships with the model, at speed 0.93.
  It is not a clone or imitation of a real person.
- **Script:** written in the team's voice ("we tested", "we found") for someone new to the subject. Short
  sentences, a question now and then, few numbers per slide; the exact figures stay on the slide. 81 to 108
  words per slide. Every sentence is also on screen as a caption, and the full text is in the transcript, so
  nothing is audio-only.
- **Pacing:** each sentence is synthesized separately. Silence: 0.35 s lead-in, 0.45 s between sentences,
  0.70 s after a question, 0.90 s before a sentence that carries a key finding (`KEY_CUES`), 0.60 s tail.
  Measured pace is 135 to 164 words per minute.
- **Pronunciation:** the TTS input uses spoken forms ("ten K", "gap" for GAAP, "ee-bit" for EBIT, "rag",
  "jason" for JSON, "n eight n", "S E C", "Nikey" for Nike, "E zero", "four twenty-nine", "four oh one",
  "C oh three" and "N oh two" for question IDs, numbers in words).
  Two names have their phonemes set directly (Adham, Xiaoquan). Each form was checked against the phonemes
  the engine produces. The transcripts and captions keep the normal written form.
- **Total runtime:** 623.59 seconds (10 min 24 s) across 16 slides, 30.7 to 43.8 seconds per slide.
- **Checked by measurement, not by ear.** Nobody has listened to it. `AUDIO_REVIEW.md` has the numbers and a
  checklist for a person to fill in. Start with `audio/review_sample.mp3`.

In PowerPoint the narration for a slide is the small speaker icon at the bottom right. It is set to play when
clicked, not automatically, so the team can present live without it. The PowerPoint AppleScript checks were
not re-run for the 15- or 16-slide revisions; `verify_deck.py` confirms 16 embedded audio parts with the right
relationships. Whether the sound is audible in PowerPoint, and whether a mouse click on the icon starts it,
still needs a person (`QA.md`).

## Plain-language definitions

The slides carry one short definition where a term first appears, and the narration explains it. Every slide
except the last three also has a `glossary` list in `deck.json` with the same definitions; the website shows
it under the slide ("New on this slide, in plain words"). The PowerPoint does not draw `glossary`.

## Design

Cool, restrained neutrals (near-white `F5F7FA` background, `111827` ink), one cobalt accent for the AI flow,
amber only as a highlighter on report text, green and red only for verdicts and always next to a tick, a
cross or a word. Two dark slides open and close the deck. All text is Avenir Next (headings bold, body
regular) and figures from the reports are Menlo; both ship with macOS. On a machine without them PowerPoint
substitutes a font and spacing shifts. The web version uses the site's own tokens and fonts
(`website/src/app/globals.css`).

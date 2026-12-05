# FinBench-10K final presentation

An 18-slide deck with speaker notes and one narration audio file per slide.

**The deck text, the speaker notes and the narration are AI-assisted drafts.** The team (Adham Elkhouly,
Ashwin Pillanda Ravindra, Sanjay Kumar, Xiaoquan Dai) must review every slide against `docs/FINDINGS.md`,
edit the wording into their own, and present it themselves. The narration is a synthetic voice for rehearsal
and for the web version. It is not a recording of any team member and should not be submitted as one.

The deck is written for a viewer who has never seen a company filing, an AI model or a benchmark. Every
term is explained in plain words where it first appears; `CONCEPT_AUDIT.md` lists each one.

## What is here

| Path | What it is |
|---|---|
| `deck.json` | The single source for slide text, visuals data, speaker notes and narration. Edit this, then rebuild. |
| `FinBench-10K.pptx` | Editable 16:9 PowerPoint. Native text, shapes, tables and charts; notes on every slide; narration embedded. |
| `FinBench-10K.pdf` | LibreOffice export of the deck, for a quick look. Fonts and spacing can differ slightly from PowerPoint. |
| `rendered/slide-NN.png` | One image per slide from that PDF (used for visual QA). |
| `audio/slide-NN.mp3` | Narration, one file per slide (mono, 44.1 kHz, 112 kbps, loudness-normalized). |
| `audio/review_sample.mp3` | Slides 1, 6, 12 and 16 joined with one-second gaps (2 min 33 s), for a quick listening check. |
| `transcripts/slide-NN.txt` | The narration text as written. |
| `captions/slide-NN.vtt` | WebVTT captions, one cue per sentence, timed from the per-sentence audio. |
| `narration_manifest.json` | Slide-to-file map, durations, words per minute, total runtime, TTS engine, model, voice and licence. |
| `build_deck.py` | Builds the PPTX from `deck.json` and `../results/final/metrics.json`. |
| `make_narration.py` | Synthesizes the narration, transcripts, captions and manifest. `--only 3,8` redoes just those slides. |
| `audio_check.py` | Measures the audio: loudness, peaks, silences, words per minute, and a local Whisper word error rate. |
| `ppt_check.applescript`, `ppt_show.applescript` | Ask Microsoft PowerPoint what it sees in the deck, run the slide show and start each audio clip. |
| `render.sh` | PPTX to PDF to PNG. |
| `verify_deck.py` | Reads the saved PPTX package and the audio files and prints what is really in them. |
| `QA.md` | What was checked, how, and what could not be checked. |
| `CONCEPT_AUDIT.md` | Every technical term: where it was first used, where it is now explained, and the fix. |
| `AUDIO_REVIEW.md` | Audio measurements, the word-error-rate table, and a listening checklist for the owner to fill in. |
| `assets/` | The small speaker icons used as the audio poster image. |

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
typed once in `deck.json`; `build_deck.py` checks the ones that feed charts, the grid and the headline
comparisons against `metrics.json` before it writes anything.

If `docs/screenshots/n8n-*.png` exists when the deck is built, slide 10 shows the first screenshot under the
pipeline boxes in place of the WF-A / WF-B / WF-C bars. None existed at build time, so slide 10 uses the
native-shape diagram.

## Narration

- **Engine:** Kokoro TTS through `kokoro-onnx`, run locally. No paid API, no cloud endpoint. No project text
  left this machine; the only download was the model itself, from the kokoro-onnx GitHub releases.
- **Model:** Kokoro-82M v1.0 (`kokoro-v1.0.onnx`, `voices-v1.0.bin`). Model weights Apache-2.0; `kokoro-onnx` MIT.
- **Voice:** `af_heart`, a stock synthetic American English voice that ships with the model, at speed 0.93.
  It is not a clone or imitation of a real person.
- **Script:** written to be spoken to someone new to the subject. Short sentences, a question now and
  then, at most three quantities per slide; the exact figures stay on the slide. 76 to 108 words per slide.
- **Pacing:** each sentence is synthesized separately. Silence: 0.35 s lead-in, 0.45 s between sentences,
  0.70 s after a question, 0.90 s before a sentence that carries a key finding, 0.60 s tail. Measured pace
  is 136 to 159 words per minute.
- **Pronunciation:** the TTS input uses spoken forms ("ten K", "gap" for GAAP, "ee-bit" for EBIT, "rag",
  "jason" for JSON, "n eight n", "S E C", "Nikey" for Nike, "E zero", "four twenty-nine", numbers in words).
  Two names have their phonemes set directly (Adham, Xiaoquan). Each form was checked against the phonemes
  the engine produces. The transcripts and captions keep the normal written form.
- **Total runtime:** 675.76 seconds (11 min 16 s) across 18 slides, 29.9 to 42.6 seconds per slide.
- **Checked by measurement, not by ear.** Nobody has listened to it. `AUDIO_REVIEW.md` has the numbers and a
  checklist for a person to fill in. Start with `audio/review_sample.mp3`.

In PowerPoint the narration for a slide is the small speaker icon at the bottom right. It is set to play when
clicked, not automatically, so the team can present live without it. PowerPoint 16.115 opened the deck
without a repair prompt, listed 18 sound shapes, and its player ran each clip when told to by script. Whether
the sound is audible, and whether a mouse click on the icon starts it, still needs a person (`QA.md`).

## Plain-language definitions

The slides carry one short definition where a term first appears, and the narration explains it. `deck.json`
also has an optional `glossary` list on slides 1 to 16 with the same definitions as data, and
`visual.measure_notes` on slide 7. The PowerPoint draws `measure_notes` but not `glossary`. Neither changes
the shape of the existing visual data.

## Design

Warm paper background, ink navy text, one rust accent. Three dark slides mark the opening, the research
question and the close. Headlines are Georgia; body text and all figures are Avenir Next (Georgia's
old-style numerals make a large "0" look like the letter "o"); filing excerpts are Menlo. All three ship with
macOS. On a machine without Avenir Next or Menlo, PowerPoint will substitute a font and the spacing will shift.

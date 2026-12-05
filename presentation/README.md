# FinBench-10K final presentation

An 18-slide deck with speaker notes and one narration audio file per slide.

**The deck text, the speaker notes and the narration are AI-assisted drafts.** The team (Adham Elkhouly,
Ashwin Pillanda Ravindra, Sanjay Kumar, Xiaoquan Dai) must review every slide against `docs/FINDINGS.md`,
edit the wording into their own, and present it themselves. The narration is a synthetic voice for rehearsal
and for the web version. It is not a recording of any team member and should not be submitted as one.

## What is here

| Path | What it is |
|---|---|
| `deck.json` | The single source for slide text, visuals data, speaker notes and narration. Edit this, then rebuild. |
| `FinBench-10K.pptx` | Editable 16:9 PowerPoint. Native text, shapes, tables and charts; notes on every slide; narration embedded. |
| `FinBench-10K.pdf` | LibreOffice export of the deck, for a quick look. Fonts and spacing can differ slightly from PowerPoint. |
| `rendered/slide-NN.png` | One image per slide from that PDF (used for visual QA). |
| `audio/slide-NN.mp3` | Narration, one file per slide (mono, 44.1 kHz, 112 kbps, loudness-normalized). |
| `transcripts/slide-NN.txt` | The narration text as written. |
| `captions/slide-NN.vtt` | WebVTT captions, one cue per sentence, timed from the per-sentence audio. |
| `narration_manifest.json` | Slide-to-file map, durations, total runtime, TTS engine, model, voice and licence. |
| `build_deck.py` | Builds the PPTX from `deck.json` and `../results/final/metrics.json`. |
| `make_narration.py` | Synthesizes the narration, transcripts, captions and manifest. |
| `render.sh` | PPTX to PDF to PNG. |
| `verify_deck.py` | Reads the saved PPTX package and the audio files and prints what is really in them. |
| `QA.md` | What was checked, how, and what could not be checked. |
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
```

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
- **Voice:** `af_heart`, a stock synthetic American English voice that ships with the model, at speed 0.95.
  It is not a clone or imitation of a real person.
- **Pacing:** each sentence is synthesized separately. Silence: 0.35 s lead-in, 0.45 s between sentences,
  0.85 s before a sentence that carries a key finding, 0.60 s tail.
- **Pronunciation:** the TTS input spells out numbers and terms ("ten K", "gap" for GAAP, "rag", "n eight n",
  "Vertex A I", "jason" for JSON). The transcripts and captions keep the normal written form.
- **Total runtime:** 523.6 seconds (8 min 44 s) across 18 slides, 25.5 to 32.1 seconds per slide.

In PowerPoint the narration for a slide is the small speaker icon at the bottom right. It is set to play when
clicked, not automatically, so the team can present live without it.

## Design

Warm paper background, ink navy text, one rust accent. Three dark slides mark the opening, the research
question and the close. Headlines are Georgia; body text and all figures are Avenir Next (Georgia's
old-style numerals make a large "0" look like the letter "o"); filing excerpts are Menlo. All three ship with
macOS. On a machine without Avenir Next or Menlo, PowerPoint will substitute a font and the spacing will shift.

# Narration audio review

Measured on 6 December 2026, after the 15-slide rewrite. **Nobody has listened to these files.** Everything below is a measurement
made by a program. None of it shows that the voice sounds natural, warm or well paced to a person. The
listening checklist at the end is for the owner to fill in.

Short sample for that listening pass: `audio/review_sample.mp3` (slides 1, 6, 9 and 12, one second of
silence between them, 2 min 41 s).

## How the audio was made

- Kokoro-82M v1.0 through `kokoro-onnx`, voice `af_heart`, speed 0.93, run locally. Synthetic stock voice.
- Each sentence is synthesized on its own and joined with silence: 0.35 s lead-in, 0.45 s between
  sentences, 0.70 s after a question, 0.90 s before a sentence that carries a key finding, 0.60 s tail.
- MP3, mono, 44.1 kHz, 112 kbps, `ffmpeg loudnorm` to a -16 LUFS target.

## What was measured

Reproduce with `.venv-tts/bin/python audio_check.py` (raw results in `audio/_work/audio_check.json`).

| Check | Tool | Pass rule | Result |
|---|---|---|---|
| Duration | `ffprobe` | every file over 5 s | 30.66 to 43.79 s; total 584.86 s (9 min 45 s) |
| Loudness | `ffmpeg ebur128` | within 1 LU of each other | -16.9 to -16.4 LUFS integrated |
| Peaks | `ffmpeg ebur128` true peak | below -1 dBFS (no clipping) | -1.9 to -1.6 dBFS |
| Start not clipped | `ffmpeg silencedetect` (-45 dB) | silence before the first word | 0.37 to 0.42 s on every file |
| End not clipped | same | silence after the last word | 0.65 to 0.74 s on every file |
| No dead air | same | no gap inside the speech over 1.5 s | longest gap 1.12 s (slide 2); 0 gaps over 1.5 s |
| Pace | words in the transcript / file duration | 135 to 165 words per minute | 135 to 164; mean 149 |
| Intelligibility | Whisper speech recognition (base.en), word error rate against the transcript | no misheard key term | 2.48% (37 of 1,494 words) |

Per slide:

| Slide | Duration s | Words | WPM | WPM without lead/tail | Loudness LUFS | True peak dBFS | Lead s | Tail s | Longest gap s | WER | Errors / words |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 35.65 | 81 | 136 | 141 | -16.7 | -1.7 | 0.38 | 0.72 | 1.00 | 4.8% | 4 / 83 |
| 2 | 43.79 | 108 | 148 | 152 | -16.8 | -1.6 | 0.39 | 0.68 | 1.12 | 1.8% | 2 / 112 |
| 3 | 41.38 | 97 | 141 | 145 | -16.9 | -1.8 | 0.42 | 0.69 | 0.99 | 3.1% | 3 / 98 |
| 4 | 40.03 | 90 | 135 | 139 | -16.9 | -1.7 | 0.42 | 0.65 | 1.04 | 6.5% | 6 / 93 |
| 5 | 37.96 | 98 | 155 | 160 | -16.7 | -1.8 | 0.41 | 0.74 | 1.04 | 0.0% | 0 / 106 |
| 6 | 39.88 | 99 | 149 | 153 | -16.7 | -1.8 | 0.38 | 0.67 | 1.07 | 0.0% | 0 / 102 |
| 7 | 42.92 | 105 | 147 | 151 | -16.8 | -1.8 | 0.42 | 0.67 | 1.04 | 1.8% | 2 / 108 |
| 8 | 38.36 | 105 | 164 | 169 | -16.6 | -1.8 | 0.38 | 0.66 | 1.08 | 1.9% | 2 / 106 |
| 9 | 39.09 | 99 | 152 | 156 | -16.7 | -1.6 | 0.40 | 0.67 | 1.07 | 0.0% | 0 / 101 |
| 10 | 37.56 | 89 | 142 | 147 | -16.8 | -1.9 | 0.41 | 0.72 | 1.10 | 4.6% | 4 / 87 |
| 11 | 38.22 | 96 | 151 | 155 | -16.7 | -1.8 | 0.38 | 0.74 | 1.06 | 5.9% | 6 / 101 |
| 12 | 43.51 | 103 | 142 | 146 | -16.7 | -1.6 | 0.41 | 0.66 | 1.06 | 0.0% | 0 / 107 |
| 13 | 39.34 | 105 | 160 | 165 | -16.8 | -1.8 | 0.39 | 0.66 | 1.01 | 3.8% | 4 / 106 |
| 14 | 36.51 | 96 | 158 | 163 | -16.7 | -1.7 | 0.41 | 0.67 | 1.00 | 0.0% | 0 / 98 |
| 15 | 30.66 | 81 | 159 | 164 | -16.4 | -1.9 | 0.37 | 0.70 | 1.02 | 4.7% | 4 / 86 |

What Whisper heard differently. Most are the intended spoken forms ("gap" for GAAP), numbers it writes as
digits, or the team names; none changes a figure or a finding:

| Slide | Change | Written | Heard by Whisper |
|---|---|---|---|
| 1 | insert | - | chiao |
| 1 | substitute | xiaoquan | chuan |
| 1 | insert | - | finn |
| 1 | substitute | finbench | bench |
| 2 | substitute | gaap | gap |
| 2 | substitute | gaap | gap |
| 3 | insert | - | u |
| 3 | substitute | us | s |
| 3 | substitute | in | and |
| 4 | insert | - | look |
| 4 | substitute | lookups | ups |
| 4 | insert | - | 100 and |
| 4 | substitute | 104 | 4 |
| 4 | substitute | asked | ask |
| 7 | insert | - | score |
| 7 | substitute | scores | is |
| 8 | substitute | did | do |
| 8 | substitute | gaap | gap |
| 10 | substitute | wait | weight |
| 10 | substitute | a | $1.34 |
| 10 | delete | dollar 34 | - |
| 11 | substitute | c | co |
| 11 | substitute | n | no |
| 11 | substitute | gaap | gap |
| 11 | substitute | gaap | gap |
| 11 | substitute | as | is |
| 11 | substitute | right | write |
| 13 | substitute | every 12nd | everyone 2nd |
| 13 | delete | gaap | - |
| 13 | substitute | gaap | gap |
| 15 | insert | - | it |
| 15 | substitute | its | is |
| 15 | delete | we are | - |

Pronunciation inputs were also checked by printing the phonemes the synthesizer's front end (espeak-ng)
produces, before any audio was made. That check caught four errors in the previous narration set-up:

| Written | Was sent as | Phonemes that produced | Now sent as | Phonemes now |
|---|---|---|---|---|
| Nike | "Nike" | nˈaɪk ("nyke", one syllable) | "Nikey" | nˈaɪki |
| AI | "A I" | ɐ ˈaɪ ("uh eye") | "AI" | ˌeɪˈaɪ |
| Xiaoquan | "Shao-chwen" | ʃˈaʊsˌiːˈeɪtʃwˈɛn (spells out "C-H") | phonemes set directly | ʃjˈaʊ tʃwˈɛn |
| Adham | "Adham" | ɐdˈæm ("a-DAM", no h) | phonemes set directly | ˈædhˌæm |

Other spoken forms in use, with their phonemes: 10-K "ten K" (tˈɛn kˈeɪ); GAAP "gap" (ɡˈæp; left alone it
is "gahp"); non-GAAP "non gap"; RAG "rag"; EBIT "ee-bit" (ˈiːbˈɪt; left alone it is "ebbit"); JSON "jason";
n8n "n eight n"; SEC "S E C" (left alone it is "seck"); E0 to E4 "E zero" to "E four"; 429 "four
twenty-nine"; 401 "four oh one"; C03 / N02 "C oh three" / "N oh two"; p90 "P ninety"; fiscal 2026 "fiscal twenty twenty-six"; dollar amounts and percentages are
written out in words ("three hundred and three billion dollars", "a dollar thirty-four"). Costco
(kˈɔstkoʊ), Ashwin (ˈæʃwɪn), Sanjay (sˈændʒeɪ), Gemini and Vertex AI are sent as written.

## What this does not tell you

- Whether the voice sounds natural, or flat, or robotic.
- Whether the pauses fall in the right places for meaning. The pause lengths are set by rule, not by ear.
- Whether the four team names are said the way their owners say them. "Adham" as "AD-ham" and "Xiaoquan"
  as roughly "shyow-chwen" are guesses. "Ashwin" and "Sanjay" use the synthesizer's defaults.
- Whether emphasis lands on the right word in the key-finding sentences.
- How it sounds through PowerPoint on a projector or a laptop speaker.

## Listening checklist for the owner

Listen to `audio/review_sample.mp3` first (2 min 41 s), then slide 1 and slide 11 in full. Write the slide
number and the words next to anything that fails.

| # | Check | Pass / Fail | Notes (slide, words) |
|---|---|---|---|
| 1 | **Naturalness:** does it sound like a person explaining, not a machine reading? Any robotic or garbled word? | | |
| 2 | **Pacing:** speed comfortable for a first-time listener? Pauses after questions and before key findings feel right, not too long? | | |
| 3 | **Team names (slide 1):** Adham, Ashwin, Sanjay, Xiaoquan each said the way that person says it? | | |
| 4 | **Terms and names:** Costco, Nike, "ten K", GAAP as "gap", EBIT as "ee-bit", RAG, "n eight n", Vertex AI, "E zero" to "E four", "C oh three", "four twenty-nine", "four oh one", dollar and percent figures? | | |
| 5 | **Emphasis:** in "No answer stated a wrong figure", "It didn't guess" and "Right numbers, wrong label", does the stress fall where you would put it? | | |
| 6 | **Volume:** even from slide to slide, loud enough in PowerPoint on the presentation machine, no distortion? | | |

To fix a word: edit the narration text in `deck.json`, or its spoken form in `SPOKEN` / `PHONEME_FIX` in
`make_narration.py`, then run `.venv-tts/bin/python make_narration.py --only <slide numbers>`,
`python3 build_deck.py` and `.venv-tts/bin/python audio_check.py`.

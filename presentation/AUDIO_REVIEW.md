# Narration audio review

Measured on 7 December 2026, after the talk was rewritten as 13 narrated main slides (backup slides 14 to
27 have no narration). Everything below is a measurement made by a program.

Short sample of four slides: `audio/review_sample.mp3` (slides 1, 6, 7 and 10, one second of silence
between them).

## How the audio was made

- Kokoro-82M v1.0 through `kokoro-onnx`, voice `af_heart`, speed 0.93, run locally. Synthetic stock voice.
- Each sentence is synthesized on its own and joined with silence: 0.35 s lead-in, 0.45 s between
  sentences, 0.70 s after a question, 0.90 s before a sentence that carries a key finding, 0.60 s tail.
- MP3, mono, 44.1 kHz, 112 kbps, `ffmpeg loudnorm` to a -16 LUFS target.

## What was measured

Reproduce with `.venv-tts/bin/python audio_check.py` (raw results in `audio/_work/audio_check.json`).

| Check | Tool | Pass rule | Result |
|---|---|---|---|
| Duration | `ffprobe` | every file over 5 s | 26.40 to 51.43 s; total 524.62 s (8 min 45 s) |
| Talk length | narration total + 1.5 s for each of 12 slide changes | 9:00 to 9:30, never over 10:00 | about 543 s (9 min 3 s) |
| Loudness | `ffmpeg ebur128` | within 1 LU of each other | -16.8 to -16.6 LUFS integrated |
| Peaks | `ffmpeg ebur128` true peak | below -1 dBFS (no clipping) | -1.9 to -1.6 dBFS |
| Start not clipped | `ffmpeg silencedetect` (-45 dB) | silence before the first word | 0.37 to 0.43 s on every file |
| End not clipped | same | silence after the last word | 0.65 to 0.72 s on every file |
| No dead air | same | no gap inside the speech over 1.5 s | longest gap 1.11 s; 0 gaps over 1.5 s |
| Pace | words in the transcript / file duration | about 135 to 165 words per minute | 115 to 168; mean 151. Slide 1 is slower (names and a long pause); slide 10 is the fastest (168, or 173 without lead and tail) |
| Intelligibility | Whisper speech recognition (base.en), word error rate against the transcript | no misheard key figure | 1.84% (25 of 1,360 words) |

Per slide:

| Slide | Duration s | Words | WPM | WPM without lead/tail | Loudness LUFS | True peak dBFS | Lead s | Tail s | Longest gap s | WER | Errors / words |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 29.12 | 56 | 115 | 120 | -16.8 | -1.6 | 0.38 | 0.72 | 1.07 | 5.5% | 3 / 55 |
| 2 | 46.48 | 121 | 156 | 160 | -16.8 | -1.6 | 0.41 | 0.68 | 1.03 | 0.0% | 0 / 124 |
| 3 | 45.36 | 110 | 146 | 149 | -16.8 | -1.9 | 0.37 | 0.68 | 0.99 | 0.0% | 0 / 111 |
| 4 | 50.89 | 132 | 156 | 159 | -16.8 | -1.7 | 0.41 | 0.66 | 1.04 | 0.0% | 0 / 143 |
| 5 | 36.67 | 97 | 159 | 163 | -16.7 | -1.7 | 0.38 | 0.67 | 1.02 | 3.1% | 3 / 98 |
| 6 | 46.86 | 118 | 151 | 155 | -16.7 | -1.7 | 0.39 | 0.68 | 1.08 | 0.8% | 1 / 122 |
| 7 | 51.43 | 132 | 154 | 157 | -16.7 | -1.7 | 0.40 | 0.66 | 1.11 | 2.8% | 4 / 142 |
| 8 | 33.54 | 90 | 161 | 166 | -16.8 | -1.8 | 0.41 | 0.69 | 1.04 | 0.0% | 0 / 95 |
| 9 | 46.56 | 114 | 147 | 151 | -16.8 | -1.8 | 0.43 | 0.69 | 1.02 | 5.4% | 6 / 111 |
| 10 | 31.15 | 87 | 168 | 173 | -16.7 | -1.8 | 0.38 | 0.65 | 1.00 | 1.1% | 1 / 90 |
| 11 | 45.83 | 119 | 156 | 159 | -16.8 | -1.7 | 0.39 | 0.66 | 1.07 | 0.0% | 0 / 122 |
| 12 | 34.33 | 84 | 147 | 152 | -16.8 | -1.9 | 0.43 | 0.68 | 0.64 | 7.1% | 6 / 85 |
| 13 | 26.40 | 57 | 130 | 135 | -16.8 | -1.9 | 0.38 | 0.70 | 1.02 | 1.6% | 1 / 62 |

What Whisper heard differently. Most are intended spoken forms ("gap" for GAAP, "C oh three"), numbers it
writes as digits, or the team names. On slide 5 it heard "Costco's" as "goes":

| Slide | Change | Written | Heard by Whisper |
|---|---|---|---|
| 1 | insert | - | chiao |
| 1 | substitute | xiaoquan | chuan |
| 1 | substitute | 297000000000 | $297000000000 |
| 5 | substitute | and | in |
| 5 | insert | - | cost |
| 5 | substitute | costcos | goes |
| 6 | substitute | mislabelled | mislabeled |
| 7 | substitute | c | co |
| 7 | substitute | c | co |
| 7 | substitute | n | no |
| 7 | substitute | gaap | gap |
| 9 | substitute | rag sent | rags send |
| 9 | substitute | wait | weight |
| 9 | substitute | a | $1.34 |
| 9 | delete | dollar 34 | - |
| 10 | delete | a | - |
| 12 | substitute | costs | cost |
| 12 | insert | - | whole |
| 13 | substitute | c | co |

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

## Changing a word

To fix a word: edit the narration text in `deck.json`, or its spoken form in `SPOKEN` / `PHONEME_FIX` in
`make_narration.py`, then run `.venv-tts/bin/python make_narration.py --only <slide numbers>`,
`python3 build_deck.py` and `.venv-tts/bin/python audio_check.py`.

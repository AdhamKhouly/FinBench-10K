# Narration audio review

Measured on 5 December 2026. **Nobody has listened to these files.** Everything below is a measurement
made by a program. None of it shows that the voice sounds natural, warm or well paced to a person. The
listening checklist at the end is for the owner to fill in.

Short sample for that listening pass: `audio/review_sample.mp3` (slides 1, 6, 12 and 16, one second of
silence between them, 2 min 33 s).

## How the audio was made

- Kokoro-82M v1.0 through `kokoro-onnx`, voice `af_heart`, speed 0.93, run locally. Synthetic stock voice.
- Each sentence is synthesized on its own and joined with silence: 0.35 s lead-in, 0.45 s between
  sentences, 0.70 s after a question, 0.90 s before a sentence that carries a key finding, 0.60 s tail.
- MP3, mono, 44.1 kHz, 112 kbps, `ffmpeg loudnorm` to a -16 LUFS target.

## What was measured

Reproduce with `.venv-tts/bin/python audio_check.py` (raw results in `audio/_work/audio_check.json`).

| Check | Tool | Pass rule | Result |
|---|---|---|---|
| Duration | `ffprobe` | every file over 5 s | 29.87 to 42.64 s; total 675.76 s (11 min 16 s) |
| Loudness | `ffmpeg ebur128` | within 1 LU of each other | -17.0 to -16.5 LUFS integrated |
| Peaks | `ffmpeg ebur128` true peak | below -1 dBFS (no clipping) | -1.9 to -1.6 dBFS |
| Start not clipped | `ffmpeg silencedetect` (-45 dB) | silence before the first word | 0.38 to 0.42 s on every file |
| End not clipped | same | silence after the last word | 0.66 to 0.76 s on every file |
| No dead air | same | no gap inside the speech over 1.5 s | longest gap 1.10 s (slide 7); 0 gaps over 1.5 s |
| Pace | words in the transcript / file duration | 135 to 160 words per minute | 136 to 159; mean 150 |
| Intelligibility | Whisper speech recognition, word error rate against the transcript | no misheard key term | 1.09% (base.en), 0.63% (small.en) |

Pace counts the words as written ("10-K" is one word, "54 thousand" is two), over the whole file including
pauses. Leaving out the lead-in and tail silence the range is 140 to 164.

## Word error rate (a proxy for mispronunciation)

The audio was transcribed with `faster-whisper` (models `base.en` and `small.en`, on this Mac's CPU; the
models were downloaded once, no audio or text was sent anywhere). The Whisper output and the transcript
were both passed through Whisper's English text normalizer, so "ten K" and "10-K", or "eighty-three
percent" and "83%", compare as equal. A low error rate shows that a speech recognizer can make out the
words. It does not show that the delivery is pleasant, and a recognizer can "hear" the right word from a
slightly wrong pronunciation.

| Slide | Seconds | Words | WPM | LUFS | Peak dBFS | Lead s | Tail s | Longest gap s | WER base.en | WER small.en |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 39.35 | 89 | 136 | -16.9 | -1.6 | 0.40 | 0.68 | 1.01 | 5.5% | 2.2% |
| 2 | 36.49 | 88 | 145 | -16.8 | -1.9 | 0.38 | 0.67 | 1.02 | 0.0% | 0.0% |
| 3 | 39.90 | 97 | 146 | -17.0 | -1.7 | 0.38 | 0.71 | 1.03 | 2.0% | 2.0% |
| 4 | 38.37 | 102 | 159 | -16.7 | -1.9 | 0.39 | 0.75 | 1.09 | 0.0% | 0.0% |
| 5 | 36.26 | 91 | 151 | -16.8 | -1.8 | 0.39 | 0.69 | 0.99 | 0.0% | 0.0% |
| 6 | 37.64 | 99 | 158 | -16.8 | -1.8 | 0.38 | 0.67 | 1.05 | 0.0% | 0.0% |
| 7 | 36.48 | 86 | 141 | -16.7 | -1.7 | 0.41 | 0.70 | 1.10 | 2.3% | 0.0% |
| 8 | 42.64 | 108 | 152 | -16.9 | -1.6 | 0.42 | 0.69 | 1.00 | 4.5% | 2.7% |
| 9 | 39.22 | 91 | 139 | -16.8 | -1.8 | 0.40 | 0.68 | 1.00 | 0.0% | 1.0% |
| 10 | 39.70 | 103 | 156 | -16.5 | -1.7 | 0.42 | 0.66 | 0.84 | 0.0% | 0.0% |
| 11 | 40.43 | 103 | 153 | -16.7 | -1.7 | 0.38 | 0.67 | 1.08 | 0.9% | 0.9% |
| 12 | 33.54 | 80 | 143 | -16.8 | -1.6 | 0.40 | 0.72 | 1.02 | 0.0% | 0.0% |
| 13 | 36.45 | 92 | 151 | -16.7 | -1.8 | 0.39 | 0.73 | 1.05 | 1.1% | 1.1% |
| 14 | 37.65 | 96 | 153 | -16.7 | -1.7 | 0.39 | 0.74 | 1.01 | 3.0% | 1.0% |
| 15 | 36.12 | 95 | 158 | -16.6 | -1.8 | 0.41 | 0.66 | 1.03 | 0.0% | 0.0% |
| 16 | 39.74 | 101 | 152 | -16.9 | -1.8 | 0.39 | 0.69 | 1.05 | 0.0% | 0.0% |
| 17 | 35.91 | 91 | 152 | -16.8 | -1.6 | 0.39 | 0.66 | 1.07 | 0.0% | 0.0% |
| 18 | 29.87 | 76 | 153 | -16.6 | -1.9 | 0.38 | 0.76 | 1.01 | 0.0% | 0.0% |
| **All** | **675.76** | **1,688** | **150** | | | | | | **1.09%** (19 / 1,739) | **0.63%** (11 / 1,739) |

The WER denominators count words after normalization, which is why they differ from the Words column.

### Every word Whisper heard differently

| Slide | Written | base.en heard | small.en heard | Reading |
|---|---|---|---|---|
| 1 | Adham | "at Ham" | Adham | A name. One model got it, one did not. **Needs a human ear.** |
| 1 | Xiaoquan | "Shiao Quan" | "Xiao Quan" | Same name split in two words. **Needs a human ear.** |
| 1 | FinBench | "Finnbench" | Finbench | Spelling of a made-up name. Not a pronunciation problem. |
| 3 | US | "U.S." | "U.S." | Same words, different spelling. |
| 7 | hand-picked | "handpicked" | hand-picked | Same word, different spelling. |
| 8 | We used two filings | "We use two" | "We use two" | The "d" of "used" runs into "two". Both models dropped it. Minor; a listener may hear "use". |
| 8 | lookups | "look-ups" | lookups | Same word, different spelling. |
| 8, 11, 14 | GAAP, non-GAAP | "GAP", "non-GAP" | "GAP", "non-GAP" (8, 11); GAAP (14) | Intended: GAAP is said "gap". |
| 9 | "could ever do." | matched | "could ever do. do." | small.en repeated a word at a segment boundary; base.en matched. Likely a recognizer artifact. |
| 13 | wait | "weight" | "weight" | Homophone. |
| 14 | Right numbers | "Write numbers" | "Write numbers" | Homophone. |

No finance or AI term was misheard by both models: Costco, Nike, 10-K, SEC, EBIT, RAG, JSON, n8n,
Vertex AI, Gemini, E0 to E4, 429, p90 and every number and percentage came back as written.

### Problems this check found, and the fix

Found on the earlier passes and fixed before the final files were made:

| Slide | What Whisper heard | Cause | Fix |
|---|---|---|---|
| 3 | "First Coast filing" (base.en); "Coast Coast Coast..." (small.en) for "Costco's filing comes to..." | The synthesizer garbled "Costco's" at the start of that sentence | Sentence now starts "The Costco filing comes to..."; both models transcribe it correctly |
| 8 | "Mickey's profit figure" (small.en) for "Nike's profit figure" | "Nike's" at the start of a sentence was unclear | Now "The profit figure Nike reports, EBIT, is one of those"; both models correct |
| 1 | "at him" for "Adham" (both models) | The second syllable was unstressed | Secondary stress added to the phonemes; small.en now hears "Adham" |
| 4 | "everyone one" for "every one. One..." | Awkward repeat across a sentence break | Reworded: "It declined all of them. One of our questions..." |
| 14 | "missus" for "misses" | Homophone at the start of the slide | Reworded: "Those lost points came from just two questions." |
| 12 | small.en dropped "answer" from "That's a wrong answer, delivered as if it were right" | The word before the comma was weak. This sentence defines "confident error" | Reworded: "That means a wrong answer delivered as if it were right."; both models correct |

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
twenty-nine"; p90 "P ninety"; fiscal 2026 "fiscal twenty twenty-six"; dollar amounts and percentages are
written out in words ("three hundred and three billion dollars", "eighty-three percent"). Costco
(kˈɔstkoʊ), Ashwin (ˈæʃwɪn), Sanjay (sˈændʒeɪ), Gemini and Vertex AI are sent as written.

## What this does not tell you

- Whether the voice sounds natural, or flat, or robotic.
- Whether the pauses fall in the right places for meaning. The pause lengths are set by rule, not by ear.
- Whether the four team names are said the way their owners say them. "Adham" as "AD-ham" and "Xiaoquan"
  as roughly "shyow-chwen" are guesses. "Ashwin" and "Sanjay" use the synthesizer's defaults.
- Whether emphasis lands on the right word in the key-finding sentences.
- How it sounds through PowerPoint on a projector or a laptop speaker.

## Listening checklist for the owner

Listen to `audio/review_sample.mp3` first (2.5 minutes), then slide 1 and slide 8 in full. Write the slide
number and the words next to anything that fails.

| # | Check | Pass / Fail | Notes (slide, words) |
|---|---|---|---|
| 1 | **Naturalness:** does it sound like a person explaining, not a machine reading? Any robotic or garbled word? | | |
| 2 | **Pacing:** speed comfortable for a first-time listener? Pauses after questions and before key findings feel right, not too long? | | |
| 3 | **Team names (slide 1):** Adham, Ashwin, Sanjay, Xiaoquan each said the way that person says it? | | |
| 4 | **Terms and names:** Costco, Nike, "ten K", GAAP as "gap", EBIT as "ee-bit", RAG, JSON, "n eight n", Vertex AI, "E zero" to "E four", "four twenty-nine", dollar and percent figures? | | |
| 5 | **Emphasis:** in "It didn't make up a single number", "Only the context changes" and "Right numbers, wrong label", does the stress fall where you would put it? | | |
| 6 | **Volume:** even from slide to slide, loud enough in PowerPoint on the presentation machine, no distortion? | | |

To fix a word: edit the narration text in `deck.json`, or its spoken form in `SPOKEN` / `PHONEME_FIX` in
`make_narration.py`, then run `.venv-tts/bin/python make_narration.py --only <slide numbers>`,
`python3 build_deck.py` and `.venv-tts/bin/python audio_check.py`.

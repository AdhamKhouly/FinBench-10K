#!/usr/bin/env python3
"""Synthesize one narration file per slide with Kokoro (local, open weights, Apache-2.0).

Run with the TTS venv:   .venv-tts/bin/python make_narration.py
Reads deck.json. Writes audio/slide-NN.mp3, transcripts/slide-NN.txt, captions/slide-NN.vtt
and narration_manifest.json. Each sentence is synthesized on its own, so the pauses and the
caption timings come from real per-sentence durations.
"""
import json
import os
import re
import subprocess
import sys

import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

HERE = os.path.dirname(os.path.abspath(__file__))
DECK = json.load(open(os.path.join(HERE, "deck.json"), encoding="utf-8"))
MODEL = os.path.join(HERE, "tts-models", "kokoro-v1.0.onnx")
VOICES = os.path.join(HERE, "tts-models", "voices-v1.0.bin")
VOICE, SPEED, LANG = "af_heart", 0.95, "en-us"
LEAD, GAP, KEY_GAP, TAIL = 0.35, 0.45, 0.85, 0.60  # seconds of silence

# A slightly longer pause is placed before sentences that carry a key finding.
KEY_CUES = [
    "The answer is printed", "So a confident wrong answer", "on one line of one table", "It did not invent",
    "This time it answered", "The risk is simple", "Only the context changes", "so the right answer is to decline",
    "E four is an oracle", "Then a scorer", "The number alone is not enough", "the model made zero confident errors",
    "The price of that saving", "It did not guess", "Right numbers, wrong label", "Retrieval's loss sits",
    "We cannot say", "But we should be clear", "And last,",
]

# Spoken forms used only for the TTS input. Transcripts and captions keep the written form.
SPOKEN = [
    ("FinBench-10K", "Fin Bench ten K"),
    ("10-K", "ten K"),
    ("fiscal 2026", "fiscal twenty twenty-six"),
    ("303 billion, 154 million dollars", "three hundred and three billion, one hundred and fifty-four million dollars"),
    ("297 billion dollars", "two hundred and ninety-seven billion dollars"),
    ("220 billion", "two hundred and twenty billion"),
    ("216 thousand", "two hundred and sixteen thousand"),
    ("54 thousand", "fifty-four thousand"),
    ("77 thousand", "seventy-seven thousand"),
    ("39 hundred", "thirty-nine hundred"),
    ("281 chunks", "two hundred and eighty-one chunks"),
    ("non-GAAP", "non gap"),
    ("GAAP", "gap"),
    ("RAG", "rag"),
    ("JSON", "jason"),
    ("n8n", "n eight n"),
    ("Vertex AI", "Vertex A I"),
    ("an AI model", "an A I model"),
    ("Xiaoquan", "Shao-chwen"),
]
ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split()
TENS = "twenty thirty forty fifty sixty seventy eighty ninety".split()


def words(n):
    if n < 20:
        return ONES[n]
    if n < 100:
        return TENS[n // 10 - 2] + ("-" + ONES[n % 10] if n % 10 else "")
    return ONES[n // 100] + " hundred" + (" and " + words(n % 100) if n % 100 else "")


def spoken(sentence):
    s = sentence
    for a, b in SPOKEN:
        s = s.replace(a, b)
    s = re.sub(r"\b\d{1,3}\b", lambda m: words(int(m.group())), s)
    assert not re.search(r"\d", s), f"digit left in TTS input: {s}"
    return s


def split_sentences(t):
    return [x.strip() for x in re.split(r"(?<=[.?!])\s+", t.strip()) if x.strip()]


def ts(sec):
    h, rem = divmod(sec, 3600)
    m, s = divmod(rem, 60)
    return f"{int(h):02d}:{int(m):02d}:{s:06.3f}"


def main():
    k = Kokoro(MODEL, VOICES)
    for d in ("audio", "audio/_work", "transcripts", "captions"):
        os.makedirs(os.path.join(HERE, d), exist_ok=True)
    manifest = []
    for sd in DECK["slides"]:
        n = sd["n"]
        tag = f"slide-{n:02d}"
        mp3 = os.path.join(HERE, "audio", tag + ".mp3")
        sents = split_sentences(sd["narration"])
        sr = 24000
        parts, cues, t = [], [], LEAD
        parts.append(np.zeros(int(LEAD * sr), dtype=np.float32))
        spoken_lines = []
        for i, sent in enumerate(sents):
            sp = spoken(sent)
            spoken_lines.append(sp)
            samples, sr_ = k.create(sp, voice=VOICE, speed=SPEED, lang=LANG)
            assert sr_ == sr
            samples = np.asarray(samples, dtype=np.float32).flatten()
            if i:
                gap = KEY_GAP if any(c in sent for c in KEY_CUES) else GAP
                parts.append(np.zeros(int(gap * sr), dtype=np.float32))
                t += int(gap * sr) / sr
            dur = len(samples) / sr
            cues.append((t, t + dur, sent))
            parts.append(samples)
            t += dur
        parts.append(np.zeros(int(TAIL * sr), dtype=np.float32))
        wav = os.path.join(HERE, "audio", "_work", tag + ".wav")
        sf.write(wav, np.concatenate(parts), sr)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-af",
                        "loudnorm=I=-16:TP=-1.5:LRA=11", "-ar", "44100", "-ac", "1", "-c:a", "libmp3lame",
                        "-b:a", "112k", mp3], check=True)
        open(os.path.join(HERE, "audio", "_work", tag + ".tts.txt"), "w").write("\n".join(spoken_lines) + "\n")
        open(os.path.join(HERE, "transcripts", tag + ".txt"), "w", encoding="utf-8").write(sd["narration"] + "\n")
        with open(os.path.join(HERE, "captions", tag + ".vtt"), "w", encoding="utf-8") as f:
            f.write("WEBVTT\n\n")
            for j, (a, b, sent) in enumerate(cues, 1):
                f.write(f"{j}\n{ts(a)} --> {ts(b)}\n{sent}\n\n")
        dur = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of",
                                             "default=nw=1:nk=1", mp3]).decode().strip())
        manifest.append({"slide": n, "id": sd["id"], "title": sd["title"], "audio": f"audio/{tag}.mp3",
                         "transcript": f"transcripts/{tag}.txt", "captions": f"captions/{tag}.vtt",
                         "duration_seconds": round(dur, 2), "sentences": len(sents)})
        print(tag, round(dur, 2), "s", len(sents), "sentences", flush=True)
    total = round(sum(m["duration_seconds"] for m in manifest), 2)
    out = {
        "engine": "Kokoro TTS via kokoro-onnx (runs locally, no network at synthesis time)",
        "model": "Kokoro-82M v1.0 (kokoro-v1.0.onnx + voices-v1.0.bin from the kokoro-onnx GitHub releases)",
        "voice": VOICE + " (stock synthetic American English voice shipped with the model; not a clone of any person)",
        "speed": SPEED,
        "licence": "Apache-2.0 (Kokoro-82M model weights); kokoro-onnx library MIT",
        "audio_format": "MP3, mono, 44.1 kHz, 112 kbps, loudness-normalized (ffmpeg loudnorm I=-16 LUFS, TP=-1.5 dB)",
        "pauses_seconds": {"lead_in": LEAD, "between_sentences": GAP, "before_key_finding": KEY_GAP, "tail": TAIL},
        "total_duration_seconds": total,
        "total_duration_readable": f"{int(total // 60)} min {int(round(total % 60))} s",
        "slides": manifest,
    }
    json.dump(out, open(os.path.join(HERE, "narration_manifest.json"), "w"), indent=2, ensure_ascii=False)
    print("total", total, "s")


if __name__ == "__main__":
    main()

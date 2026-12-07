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
VOICE, SPEED, LANG = "af_heart", 0.93, "en-us"
# seconds of silence: lead-in, between sentences, before a key-finding sentence, after a question, tail
LEAD, GAP, KEY_GAP, Q_GAP, TAIL = 0.35, 0.45, 0.90, 0.70, 0.60

# A longer pause is placed before sentences that carry a key finding.
KEY_CUES = [
    "Only one answers the question", "So our question was simple", "That gives 104 planned tests", "That isn't another AI model",
    "A number only counts", "With the whole report, it got all 24 right", "That last result tells us", "That's a search problem",
    "That's a reading problem", "That says nothing about how good", "RAG sent about 95 percent fewer", "So the cheapest option",
    "A confident wrong number", "Giving it the right information", "The challenge is making sure",
]

# Spoken forms used only for the TTS input. Transcripts and captions keep the written form.
# Checked against the phonemes Kokoro's front end (espeak-ng) produces; see AUDIO_REVIEW.md.
SPOKEN = [
    ("FinBench-10K", "Fin Bench ten K"),
    ("10-K", "ten K"),
    ("fiscal 2026", "fiscal twenty twenty-six"),
    ("2026", "twenty twenty-six"),
    ("non-GAAP", "non gap"),       # "GAAP" alone is read "gahp"
    ("GAAP", "gap"),
    ("RAG", "rag"),
    ("EBIT", "ee-bit"),            # "EBIT" alone is read "ebbit"
    ("JSON", "jason"),
    ("n8n", "n eight n"),
    ("SEC", "S E C"),              # "SEC" alone is read "seck"
    ("Nike", "Nikey"),             # "Nike" alone is read "nyke"
    ("429", "four twenty-nine"),
    ("401", "four oh one"),
    ("C03", "C oh three"), ("N02", "N oh two"), ("C04", "C oh four"),
    ("p90", "P ninety"),
    ("E0", "E zero"), ("E1", "E one"), ("E2", "E two"), ("E3", "E three"), ("E4", "E four"),
    ("Xiaoquan", "Shao chuwen"),   # placeholder spelling; the phonemes are replaced below
]
# Slides whose narration is joined into audio/review_sample.mp3 for a quick listening check.
REVIEW_SAMPLE = [1, 6, 7, 10]
# Names espeak-ng gets wrong whatever the spelling: replace the phonemes it produced.
PHONEME_FIX = [
    ("ʃˈaʊ tʃˈuːwən", "ʃjˈaʊ tʃwˈɛn"),   # Xiaoquan, roughly "shyow-chwen"
    ("ɐdˈæm", "ˈædhˌæm"),                # Adham, "AD-ham" (espeak drops the h)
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
    only = None  # optional:  make_narration.py --only 3,8   re-synthesizes just those slides
    if "--only" in sys.argv:
        only = {int(x) for x in sys.argv[sys.argv.index("--only") + 1].split(",")}
    # Backup (appendix) slides are shown on request during questions: they have no narration.
    for sd in [x for x in DECK["slides"] if not x.get("appendix")]:
        n = sd["n"]
        tag = f"slide-{n:02d}"
        mp3 = os.path.join(HERE, "audio", tag + ".mp3")
        sents = split_sentences(sd["narration"])
        nwords = len(sd["narration"].split())
        if only is not None and n not in only:
            dur = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of",
                                                 "default=nw=1:nk=1", mp3]).decode().strip())
            manifest.append({"slide": n, "id": sd["id"], "title": sd["title"], "audio": f"audio/{tag}.mp3",
                             "transcript": f"transcripts/{tag}.txt", "captions": f"captions/{tag}.vtt",
                             "duration_seconds": round(dur, 2), "sentences": len(sents), "words": nwords,
                             "words_per_minute": round(nwords / dur * 60)})
            continue
        sr = 24000
        parts, cues, t = [], [], LEAD
        parts.append(np.zeros(int(LEAD * sr), dtype=np.float32))
        spoken_lines = []
        for i, sent in enumerate(sents):
            sp = spoken(sent)
            ph = k.tokenizer.phonemize(sp, LANG)
            for a_, b_ in PHONEME_FIX:
                ph = ph.replace(a_, b_)
            spoken_lines.append(sp + "\t" + ph)
            samples, sr_ = k.create(ph, voice=VOICE, speed=SPEED, lang=LANG, is_phonemes=True)
            assert sr_ == sr
            samples = np.asarray(samples, dtype=np.float32).flatten()
            if i:
                prev = sents[i - 1]
                gap = KEY_GAP if any(c in sent for c in KEY_CUES) else (Q_GAP if prev.endswith("?") else GAP)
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
                         "duration_seconds": round(dur, 2), "sentences": len(sents), "words": nwords,
                         "words_per_minute": round(nwords / dur * 60)})
        print(tag, round(dur, 2), "s", len(sents), "sentences", flush=True)
    total = round(sum(m["duration_seconds"] for m in manifest), 2)
    out = {
        "engine": "Kokoro TTS via kokoro-onnx (runs locally, no network at synthesis time)",
        "model": "Kokoro-82M v1.0 (kokoro-v1.0.onnx + voices-v1.0.bin from the kokoro-onnx GitHub releases)",
        "voice": VOICE + " (stock synthetic American English voice shipped with the model; not a clone of any person)",
        "speed": SPEED,
        "licence": "Apache-2.0 (Kokoro-82M model weights); kokoro-onnx library MIT",
        "audio_format": "MP3, mono, 44.1 kHz, 112 kbps, loudness-normalized (ffmpeg loudnorm I=-16 LUFS, TP=-1.5 dB)",
        "pauses_seconds": {"lead_in": LEAD, "between_sentences": GAP, "before_key_finding": KEY_GAP,
                           "after_question": Q_GAP, "tail": TAIL},
        "total_duration_seconds": total,
        "total_duration_readable": f"{int(total // 60)} min {int(round(total % 60))} s",
        "slides": manifest,
    }
    json.dump(out, open(os.path.join(HERE, "narration_manifest.json"), "w"), indent=2, ensure_ascii=False)
    print("total", total, "s")
    # Files left over from slides that no longer exist.
    keep = {x["n"] for x in DECK["slides"] if not x.get("appendix")}
    for d, ext in (("audio", ".mp3"), ("transcripts", ".txt"), ("captions", ".vtt"), ("audio/_work", ".wav"), ("audio/_work", ".tts.txt")):
        for f in os.listdir(os.path.join(HERE, d)):
            m = re.fullmatch(r"slide-(\d+)" + re.escape(ext), f)
            if m and int(m.group(1)) not in keep:
                os.remove(os.path.join(HERE, d, f))
                print("removed stale", d + "/" + f)
    # A short sample for a listening check: a few slides joined with one second of silence.
    inputs, filt = [], []
    for i, n in enumerate(REVIEW_SAMPLE):
        inputs += ["-i", os.path.join(HERE, "audio", f"slide-{n:02d}.mp3")]
    k = len(REVIEW_SAMPLE)
    for i in range(k):
        filt.append(f"[{i}:a]apad=pad_dur=1[a{i}]" if i < k - 1 else f"[{i}:a]anull[a{i}]")
    filt.append("".join(f"[a{i}]" for i in range(k)) + f"concat=n={k}:v=0:a=1[out]")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *inputs, "-filter_complex", ";".join(filt), "-map", "[out]",
                    "-ar", "44100", "-ac", "1", "-c:a", "libmp3lame", "-b:a", "112k",
                    os.path.join(HERE, "audio", "review_sample.mp3")], check=True)
    print("review sample: slides", REVIEW_SAMPLE)


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""Objective checks on the narration audio. Nobody listens here: these are measurements only.

Run with the TTS venv:   .venv-tts/bin/python audio_check.py [--model base.en] [--no-asr]
Needs ffmpeg/ffprobe. The speech-recognition step needs faster-whisper, jiwer and whisper-normalizer
(pip-installed into .venv-tts; the model is downloaded once and runs locally on the CPU).

Per slide it reports: duration, integrated loudness and true peak (EBU R128), silences (lead-in, tail,
longest gap inside the speech), words per minute, and the word error rate of a Whisper transcription
against transcripts/slide-NN.txt. Writes audio/_work/audio_check.json and prints Markdown tables.
"""
import json
import os
import re
import subprocess
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
N = len([s for s in json.load(open(os.path.join(HERE, "deck.json"), encoding="utf-8"))["slides"] if not s.get("appendix")])  # narrated slides come first
MODEL = sys.argv[sys.argv.index("--model") + 1] if "--model" in sys.argv else "base.en"
ASR = "--no-asr" not in sys.argv


def ff(args):
    return subprocess.run(["ffmpeg", "-hide_banner", "-nostats"] + args + ["-f", "null", "-"],
                          capture_output=True, text=True).stderr


def measure(mp3):
    dur = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of",
                                         "default=nw=1:nk=1", mp3]).decode())
    e = ff(["-i", mp3, "-af", "ebur128=peak=true"])
    summ = e[e.rindex("Summary:"):]
    lufs = float(re.search(r"I:\s+(-?[\d.]+) LUFS", summ).group(1))
    lra = float(re.search(r"LRA:\s+(-?[\d.]+) LU", summ).group(1))
    peak = float(re.search(r"Peak:\s+(-?[\d.]+) dBFS", summ).group(1))
    s = ff(["-i", mp3, "-af", "silencedetect=noise=-45dB:d=0.15"])
    starts = [float(x) for x in re.findall(r"silence_start: (-?[\d.]+)", s)]
    ends = [float(x) for x in re.findall(r"silence_end: (-?[\d.]+)", s)]
    if len(ends) < len(starts):  # silence runs to the end of the file
        ends.append(dur)
    sil = [(max(a, 0.0), b) for a, b in zip(starts, ends)]
    lead = sil[0][1] if sil and sil[0][0] <= 0.05 else 0.0
    tail = dur - sil[-1][0] if sil and sil[-1][1] >= dur - 0.05 else 0.0
    inner = [b - a for a, b in sil if a > 0.05 and b < dur - 0.05]
    return {"duration": round(dur, 2), "lufs": lufs, "lra": lra, "true_peak_db": peak, "lead_silence": round(lead, 2),
            "tail_silence": round(tail, 2), "longest_inner_gap": round(max(inner), 2) if inner else 0.0,
            "inner_gaps_over_1_5s": sum(1 for g in inner if g > 1.5)}


def main():
    rows = []
    if ASR:
        import jiwer
        from faster_whisper import WhisperModel
        from whisper_normalizer.english import EnglishTextNormalizer
        norm = EnglishTextNormalizer()
        wm = WhisperModel(MODEL, device="cpu", compute_type="int8")
    for n in range(1, N + 1):
        tag = f"slide-{n:02d}"
        mp3 = os.path.join(HERE, "audio", tag + ".mp3")
        ref = open(os.path.join(HERE, "transcripts", tag + ".txt"), encoding="utf-8").read().strip()
        r = {"slide": n, **measure(mp3)}
        r["words"] = len(ref.split())
        r["wpm"] = round(r["words"] / r["duration"] * 60)
        speech = r["duration"] - r["lead_silence"] - r["tail_silence"]
        r["wpm_excluding_lead_and_tail"] = round(r["words"] / speech * 60)
        if ASR:
            # decode with ffmpeg (16 kHz mono float32) and hand Whisper the samples
            pcm = subprocess.run(["ffmpeg", "-v", "error", "-i", mp3, "-f", "f32le", "-ac", "1", "-ar", "16000", "-"],
                                 capture_output=True, check=True).stdout
            segs, _ = wm.transcribe(np.frombuffer(pcm, dtype=np.float32), language="en", beam_size=5,
                                    condition_on_previous_text=False)
            hyp = " ".join(s.text.strip() for s in segs)
            a, b = norm(ref), norm(hyp)
            out = jiwer.process_words(a, b)
            r["asr_text"] = hyp
            r["wer"] = round(out.wer, 4)
            r["ref_words"] = len(a.split())
            r["errors"] = out.substitutions + out.deletions + out.insertions
            diffs = []
            rw, hw = out.references[0], out.hypotheses[0]
            for ch in out.alignments[0]:
                if ch.type != "equal":
                    diffs.append({"type": ch.type, "written": " ".join(rw[ch.ref_start_idx:ch.ref_end_idx]),
                                  "heard": " ".join(hw[ch.hyp_start_idx:ch.hyp_end_idx])})
            r["diffs"] = diffs
        rows.append(r)
        print(tag, {k: v for k, v in r.items() if k not in ("asr_text", "diffs")}, flush=True)
    os.makedirs(os.path.join(HERE, "audio", "_work"), exist_ok=True)
    json.dump({"asr_model": MODEL if ASR else None, "slides": rows},
              open(os.path.join(HERE, "audio", "_work", "audio_check.json"), "w"), indent=1, ensure_ascii=False)

    print("\n| Slide | Duration s | Words | WPM | WPM without lead/tail | Loudness LUFS | True peak dBFS | Lead s | Tail s | Longest gap s |"
          + (" WER | Errors / words |" if ASR else ""))
    print("|---|---|---|---|---|---|---|---|---|---|" + ("---|---|" if ASR else ""))
    for r in rows:
        line = (f'| {r["slide"]} | {r["duration"]:.2f} | {r["words"]} | {r["wpm"]} | {r["wpm_excluding_lead_and_tail"]} | '
                f'{r["lufs"]:.1f} | {r["true_peak_db"]:.1f} | {r["lead_silence"]:.2f} | {r["tail_silence"]:.2f} | '
                f'{r["longest_inner_gap"]:.2f} |')
        if ASR:
            line += f' {r["wer"] * 100:.1f}% | {r["errors"]} / {r["ref_words"]} |'
        print(line)
    tot = sum(r["duration"] for r in rows)
    print(f"\ntotal {tot:.2f} s; mean WPM {round(sum(r['words'] for r in rows) / tot * 60)}")
    if ASR:
        e, w = sum(r["errors"] for r in rows), sum(r["ref_words"] for r in rows)
        print(f"overall WER {e / w * 100:.2f}% ({e} / {w} words), model {MODEL}")
        print("\n| Slide | Change | Written | Heard by Whisper |\n|---|---|---|---|")
        for r in rows:
            for d in r["diffs"]:
                print(f'| {r["slide"]} | {d["type"]} | {d["written"] or "-"} | {d["heard"] or "-"} |')


if __name__ == "__main__":
    main()

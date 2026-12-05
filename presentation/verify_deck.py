#!/usr/bin/env python3
"""Inspect the saved FinBench-10K.pptx package and the narration files, and print what is really there.

Usage:  python3 presentation/verify_deck.py     (prints a Markdown table; exit code 1 on any failed check)
"""
import json
import os
import re
import subprocess
import sys
import zipfile

from lxml import etree

HERE = os.path.dirname(os.path.abspath(__file__))
P = "{http://schemas.openxmlformats.org/presentationml/2006/main}"
A = "{http://schemas.openxmlformats.org/drawingml/2006/main}"
R = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"
C = "{http://schemas.openxmlformats.org/drawingml/2006/chart}"
deck = json.load(open(os.path.join(HERE, "deck.json"), encoding="utf-8"))
z = zipfile.ZipFile(os.path.join(HERE, "FinBench-10K.pptx"))
names = set(z.namelist())
ok = True


def fail(msg):
    global ok
    ok = False
    print("FAIL:", msg, file=sys.stderr)


core = etree.fromstring(z.read("docProps/core.xml"))
props = {etree.QName(e).localname: (e.text or "") for e in core}
print(f"author: {props.get('creator')}\nlastModifiedBy: {props.get('lastModifiedBy')}")
if props.get("lastModifiedBy") != ", ".join(deck["team"]):
    fail("lastModifiedBy is not the team")
pres = etree.fromstring(z.read("ppt/presentation.xml"))
prels = {r.get("Id"): r.get("Target") for r in etree.fromstring(z.read("ppt/_rels/presentation.xml.rels"))}
order = [prels[s.get(R + "id")] for s in pres.iter(P + "sldId")]
sz = pres.find(P + "sldSz")
print(f"slides: {len(order)}; size {int(sz.get('cx')) / 914400:.3f} x {int(sz.get('cy')) / 914400:.3f} in\n")
print("| Slide | Transition | Click steps | Animated objects | Native charts | Tables | Notes words | Audio part | Audio rel | Media rel | Audio s | Mean dB | Max dB |")
print("|---|---|---|---|---|---|---|---|---|---|---|---|---|")
tot = 0.0
for i, target in enumerate(order, 1):
    path = "ppt/" + target
    sld = etree.fromstring(z.read(path))
    tr = sld.find(P + "transition")
    trans = "none" if tr is None else (etree.QName(tr[0]).localname + ("/" + tr[0].get("dir") if tr[0].get("dir") else "") + f" spd={tr.get('spd')}")
    kids = [etree.QName(k).localname for k in sld]
    if tr is None or kids.index("transition") < kids.index("clrMapOvr"):
        fail(f"slide {i}: transition missing or misplaced")
    clicks = len(sld.findall(f".//{P}cTn[@nodeType='clickEffect'][@presetClass='entr']"))
    entr = sld.findall(f".//{P}cTn[@presetClass='entr']")
    ids = {e.get("id") for e in sld.iter(P + "cNvPr")}
    for t in sld.iter(P + "spTgt"):
        if t.get("spid") not in ids:
            fail(f"slide {i}: animation targets missing shape {t.get('spid')}")
    rels = etree.fromstring(z.read(path.replace("slides/", "slides/_rels/") + ".rels"))
    rl = {r.get("Id"): (r.get("Type").rsplit("/", 1)[-1], r.get("Target")) for r in rels}
    charts = sum(1 for t, _ in rl.values() if t == "chart")
    tables = len(sld.findall(f".//{A}tbl"))
    notes_t = [t for ty, t in rl.values() if ty == "notesSlide"]
    words = 0
    if notes_t:
        ns = etree.fromstring(z.read("ppt/notesSlides/" + os.path.basename(notes_t[0])))
        words = len(" ".join(t.text or "" for t in ns.iter(A + "t")).split())
    if words < 30:
        fail(f"slide {i}: notes missing")
    af = sld.find(f".//{A}audioFile")
    a_rel = m_rel = part = "-"
    if af is not None:
        ty, tg = rl[af.get(R + "link")]
        a_rel = ty
        part = os.path.basename(tg)
        if ty != "audio":
            fail(f"slide {i}: a:audioFile relationship type is {ty}")
        if "ppt/media/" + part not in names:
            fail(f"slide {i}: media part missing")
        emb = sld.find(".//{http://schemas.microsoft.com/office/powerpoint/2010/main}media")
        m_rel = rl[emb.get(R + "embed")][0] if emb is not None else "-"
        if sld.find(f".//{P}audio") is None:
            fail(f"slide {i}: no p:audio timing node")
        if z.read("ppt/media/" + part) != open(os.path.join(HERE, "audio", f"slide-{i:02d}.mp3"), "rb").read():
            fail(f"slide {i}: embedded audio differs from audio/slide-{i:02d}.mp3")
    mp3 = os.path.join(HERE, "audio", f"slide-{i:02d}.mp3")
    dur = mean = mx = "-"
    if os.path.exists(mp3):
        d = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", mp3]).decode())
        err = subprocess.run(["ffmpeg", "-hide_banner", "-i", mp3, "-af", "volumedetect", "-f", "null", "-"], capture_output=True, text=True).stderr
        mean = re.search(r"mean_volume: (-?[\d.]+)", err).group(1)
        mx = re.search(r"max_volume: (-?[\d.]+)", err).group(1)
        tot += d
        dur = f"{d:.2f}"
        if d <= 5 or float(mean) < -40:
            fail(f"slide {i}: audio too short or silent")
    print(f"| {i} | {trans} | {clicks} | {len(entr)} | {charts} | {tables} | {words} | {part} | {a_rel} | {m_rel} | {dur} | {mean} | {mx} |")
print(f"\ntotal narration: {tot:.2f} s ({int(tot // 60)} min {tot % 60:.0f} s)")
print("checks:", "all passed" if ok else "FAILED")
sys.exit(0 if ok else 1)

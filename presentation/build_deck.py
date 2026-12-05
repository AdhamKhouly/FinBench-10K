#!/usr/bin/env python3
"""Build presentation/FinBench-10K.pptx from deck.json and results/final/metrics.json.

Usage:  python3 presentation/build_deck.py
Charts and the per-question grid take their numbers from metrics.json; the text comes from
deck.json. check_numbers() stops the build if the two files disagree.
"""
import glob
import json
import os
import sys

from lxml import etree
from pptx import Presentation
from pptx.chart.data import CategoryChartData
from pptx.dml.color import RGBColor
from pptx.enum.chart import XL_CHART_TYPE, XL_LABEL_POSITION, XL_LEGEND_POSITION, XL_TICK_LABEL_POSITION
from pptx.enum.shapes import MSO_CONNECTOR, MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, MSO_AUTO_SIZE, PP_ALIGN
from pptx.opc.constants import RELATIONSHIP_TYPE as RT
from pptx.oxml.ns import qn
from pptx.util import Emu, Inches, Pt

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
DECK = json.load(open(os.path.join(HERE, "deck.json"), encoding="utf-8"))
M = json.load(open(os.path.join(ROOT, "results", "final", "metrics.json"), encoding="utf-8"))
OUT = os.path.join(HERE, "FinBench-10K.pptx")

# ---------------------------------------------------------------- identity
PAPER, CARD, INK, INK2, RULE = "F5F0E6", "FCFAF5", "14213D", "5A6072", "D8D0BF"
ACCENT, MUTE, MID, SOFT = "B4472B", "A39D8F", "5C6F91", "EBE4D5"
SERIF, SANS, MONO = "Georgia", "Avenir Next", "Menlo"
FLASH = ["E0", "E1", "E3", "E4"]
EXP_COLOR = {"E0": MUTE, "E1": INK, "E3": ACCENT, "E4": MID}
DATA_SLIDES = {4, 5, 6, 12, 13, 14, 15, 16}
DARK_SLIDES = {1, 7, 18}
PUSH_SLIDES = {4, 7, 12, 17}  # first slide of a new chapter

P_NS = "http://schemas.openxmlformats.org/presentationml/2006/main"
A_NS = "http://schemas.openxmlformats.org/drawingml/2006/main"
NSDECL = f'xmlns:p="{P_NS}" xmlns:a="{A_NS}"'


def rgb(h):
    return RGBColor.from_string(h)


# ---------------------------------------------------------------- number checks
def fmt_pct(x):
    v = round(x * 100, 1)
    return f"{v:g}"


def check_numbers():
    be = M["by_experiment"]
    s = {x["n"]: x for x in DECK["slides"]}
    acc = {x["label"][:2]: x for x in s[12]["visual"]["series"]}
    for e in FLASH:
        assert abs(acc[e]["value"] - round(be[e]["accuracy"] * 100, 1)) < 1e-9, ("accuracy", e)
        assert acc[e]["detail"] == f'{be[e]["n_correct"]} of {be[e]["n_completed"]}', ("detail", e)
    tok, cost, lat = s[13]["visual"]["panels"]
    for row in tok["series"]:
        assert row["value"] == be[row["label"]]["mean_input_tokens"], ("tokens", row)
    for row in cost["series"]:
        assert abs(row["value"] - round(be[row["label"]]["est_cost_per_call_usd"], 4)) < 1e-9, ("cost", row)
    for row in lat["series"]:
        b = be[row["label"]]
        assert abs(row["value"] - round(b["latency_median_ms"] / 1000, 1)) < 1e-9, ("median", row)
        assert abs(row["p90"] - round(b["latency_p90_ms"] / 1000, 1)) < 1e-9, ("p90", row)
    for row in s[14]["visual"]["rows"]:
        q = row[0].split()[0]
        for e, cell in zip(FLASH, row[1:]):
            b = M["by_experiment_question"][e][q]
            assert cell == f'{b["n_correct"]}/{b["n_completed"]}', ("grid", q, e)
    assert be["E2"]["n_completed"] == 1 and be["E2"]["n_planned"] == 24
    assert M["counts"]["planned_runs"] == 104 and M["counts"]["completed_flash_runs"] == 80
    c = M["comparisons"]
    assert fmt_pct(c["e3_vs_e1_input_token_reduction"]) == "95" and fmt_pct(c["e3_vs_e1_cost_per_call_reduction"]) == "81"
    assert fmt_pct(c["e4_vs_e1_input_token_reduction"]) == "97.6"
    assert sum(be[e]["confident_error_rate"] for e in FLASH) == 0


# ---------------------------------------------------------------- drawing helpers
class Ctx:
    """Per-slide state: the slide, whether it is dark, and the click-reveal groups."""

    def __init__(self, slide, dark):
        self.s, self.dark, self.groups = slide, dark, []
        self.fg = PAPER if dark else INK
        self.fg2 = "B9C0D0" if dark else INK2

    def reveal(self, *shapes):
        g = [x for x in shapes if x is not None]
        if g:
            self.groups.append(g)


def _apply_run(r, font, size, color, bold=False, italic=False, spc=None):
    f = r.font
    f.name, f.size, f.bold, f.italic = font, Pt(size), bold, italic
    f.color.rgb = rgb(color)
    rPr = r._r.get_or_add_rPr()
    for tag in ("a:latin", "a:ea", "a:cs"):
        el = rPr.find(qn(tag))
        if el is None:
            el = etree.SubElement(rPr, qn(tag))
        el.set("typeface", font)
    if spc is not None:
        rPr.set("spc", str(spc))


def text(c, x, y, w, h, paras, font=SANS, size=16, color=None, bold=False, italic=False, align="l",
         anchor="t", spacing=1.08, after=0, spc=None, name=None):
    """paras: str | list of paragraphs; a paragraph is str | list of (text, overrides) runs."""
    tb = c.s.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    if name:
        tb.name = name
    tf = tb.text_frame
    tf.word_wrap = True
    tf.auto_size = MSO_AUTO_SIZE.NONE
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    tf.vertical_anchor = {"t": MSO_ANCHOR.TOP, "m": MSO_ANCHOR.MIDDLE, "b": MSO_ANCHOR.BOTTOM}[anchor]
    if isinstance(paras, str):
        paras = [paras]
    color = color or c.fg
    for i, para in enumerate(paras):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.alignment = {"l": PP_ALIGN.LEFT, "c": PP_ALIGN.CENTER, "r": PP_ALIGN.RIGHT}[align]
        p.line_spacing = spacing
        p.space_after = Pt(after)
        runs = [(para, {})] if isinstance(para, str) else para
        for t, o in runs:
            r = p.add_run()
            r.text = t
            _apply_run(r, o.get("font", font), o.get("size", size), o.get("color", color),
                       o.get("bold", bold), o.get("italic", italic), o.get("spc", spc))
    return tb


def no_shadow(shape):
    spPr = shape._element.spPr
    if spPr.find(qn("a:effectLst")) is None:
        etree.SubElement(spPr, qn("a:effectLst"))
    st = shape._element.find(qn("p:style"))
    if st is not None:  # the default style carries a theme shadow; fill and line are set explicitly
        shape._element.remove(st)


def box(c, x, y, w, h, fill=CARD, line=RULE, lw=0.75, shape=MSO_SHAPE.RECTANGLE, name=None, dash=False):
    sp = c.s.shapes.add_shape(shape, Inches(x), Inches(y), Inches(w), Inches(h))
    if name:
        sp.name = name
    no_shadow(sp)
    if fill is None:
        sp.fill.background()
    else:
        sp.fill.solid()
        sp.fill.fore_color.rgb = rgb(fill)
    if line is None:
        sp.line.fill.background()
    else:
        sp.line.color.rgb = rgb(line)
        sp.line.width = Pt(lw)
        if dash:
            sp.line.dash_style = 4  # MSO_LINE.DASH
    if shape == MSO_SHAPE.ROUNDED_RECTANGLE:
        sp.adjustments[0] = min(0.08, 0.06 / max(min(w, h), 0.1))
    return sp


def line(c, x1, y1, x2, y2, color=RULE, lw=1.0, arrow=False):
    ln = c.s.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, Inches(x1), Inches(y1), Inches(x2), Inches(y2))
    ln.line.color.rgb = rgb(color)
    ln.line.width = Pt(lw)
    no_shadow(ln)
    if arrow:
        lnel = ln.line._get_or_add_ln()
        tail = etree.SubElement(lnel, qn("a:tailEnd"))
        tail.set("type", "triangle")
        tail.set("w", "med")
        tail.set("len", "med")
    return ln


def header(c, sd):
    text(c, 0.7, 0.52, 9, 0.3, sd["kicker"].upper(), size=11.5, color=ACCENT, bold=True, spc=160, name="Kicker")
    text(c, 0.7, 0.88, 11.9, 1.35, sd["title"], font=SERIF, size=30, spacing=1.04, name="Title")


def footer(c, sd):
    n = sd["n"]
    line(c, 0.7, 6.86, 12.63, 6.86, color=("31405F" if c.dark else RULE), lw=0.75)
    if n in DATA_SLIDES:
        text(c, 0.7, 6.97, 8.6, 0.25, DECK["source_line"], size=9, color=c.fg2, name="Source")
    else:
        text(c, 0.7, 6.97, 8.6, 0.25, f'FinBench-10K  ·  {sd["chapter"]}', size=9, color=c.fg2, name="Footer")
    text(c, 10.6, 6.97, 1.45, 0.25, f"{n} / {len(DECK['slides'])}", size=9, color=c.fg2, align="r", name="Page")


def body_lines(c, sd, x, y, w, size=17, gap=10, color=None):
    if not sd["body"]:
        return None
    return text(c, x, y, w, 0.5 * len(sd["body"]) + 0.4, sd["body"], size=size, after=gap, color=color or c.fg,
                spacing=1.12, name="Body")


def stat(c, x, y, w, value, label, vsize=30, vcolor=None, lsize=12.5):
    a = text(c, x, y, w, vsize / 72 * 1.25, value, font=SANS, bold=True, size=vsize * 0.9, color=vcolor or c.fg)
    b = text(c, x, y + vsize / 72 * 1.3 + 0.02, w, 0.7, label, size=lsize, color=c.fg2, spacing=1.1)
    return [a, b]


def style_chart(chart, size=12):
    chart.font.size = Pt(size)
    chart.font.name = SANS
    chart.font.color.rgb = rgb(INK)
    chart.has_legend = False
    chart.has_title = False


def color_points(series, colors):
    for i, col in enumerate(colors):
        pt = series.points[i]
        pt.format.fill.solid()
        pt.format.fill.fore_color.rgb = rgb(col)
        pt.format.line.fill.background()


def column_chart(c, x, y, w, h, cats, series, numfmt, colors=None, gap=70, label_size=13, legend=False, size=12,
                 overlap=None, vmax=None):
    cd = CategoryChartData()
    cd.categories = cats
    for nm, vals in series:
        cd.add_series(nm, vals)
    gf = c.s.shapes.add_chart(XL_CHART_TYPE.COLUMN_CLUSTERED, Inches(x), Inches(y), Inches(w), Inches(h), cd)
    ch = gf.chart
    style_chart(ch, size)
    plot = ch.plots[0]
    plot.gap_width = gap
    if overlap is not None:
        plot.overlap = overlap
    plot.vary_by_categories = False
    plot.has_data_labels = True
    dl = plot.data_labels
    dl.number_format, dl.number_format_is_linked = numfmt, False
    dl.position = XL_LABEL_POSITION.OUTSIDE_END
    dl.font.size, dl.font.name, dl.font.bold = Pt(label_size), SANS, True
    dl.font.color.rgb = rgb(INK)
    va = ch.value_axis
    va.visible = False
    va.has_major_gridlines = False
    va.minimum_scale = 0
    if vmax:
        va.maximum_scale = vmax
    ca = ch.category_axis
    ca.format.line.color.rgb = rgb(RULE)
    ca.has_major_gridlines = False
    ca.tick_labels.font.size = Pt(size)
    ca.tick_labels.font.name = SANS
    ca.tick_labels.font.color.rgb = rgb(INK)
    if colors and len(series) == 1:
        color_points(plot.series[0], colors)
    elif colors:
        for s_, col in zip(plot.series, colors):
            s_.format.fill.solid()
            s_.format.fill.fore_color.rgb = rgb(col)
            s_.format.line.fill.background()
    if legend:
        ch.has_legend = True
        ch.legend.position = XL_LEGEND_POSITION.BOTTOM
        ch.legend.include_in_layout = False
        ch.legend.font.size = Pt(size)
        ch.legend.font.name = SANS
    return gf


def cell_border(cell, color=RULE, w=0.75, sides=("B",)):
    tcPr = cell._tc.get_or_add_tcPr()
    for side in ("L", "R", "T", "B"):
        ln = etree.SubElement(tcPr, qn(f"a:ln{side}"))
        if side in sides:
            ln.set("w", str(int(w * 12700)))
            sf = etree.SubElement(ln, qn("a:solidFill"))
            etree.SubElement(sf, qn("a:srgbClr")).set("val", color)
        else:
            etree.SubElement(ln, qn("a:noFill"))
    # a:lnX must come before fill in tcPr
    fills = [e for e in tcPr if e.tag in (qn("a:solidFill"), qn("a:noFill"))]
    for f in fills:
        tcPr.remove(f)
        tcPr.append(f)


def table(c, x, y, w, col_w, rows, header_row, row_h=0.42, size=13, hi_rows=(), hi_cells=(), align=None, name="Table"):
    gf = c.s.shapes.add_table(len(rows) + 1, len(header_row), Inches(x), Inches(y), Inches(w),
                              Inches(row_h * (len(rows) + 1)))
    gf.name = name
    tbl = gf.table
    tblPr = tbl._tbl.tblPr
    for a in ("firstRow", "bandRow"):
        tblPr.set(a, "0")
    sid = tblPr.find(qn("a:tableStyleId"))
    if sid is None:
        sid = etree.SubElement(tblPr, qn("a:tableStyleId"))
    sid.text = "{2D5ABB26-0587-4C30-8999-92F81FD0307C}"  # No Style, No Grid
    for j, cw in enumerate(col_w):
        tbl.columns[j].width = Inches(cw)
    for i, row in enumerate([header_row] + rows):
        tbl.rows[i].height = Inches(row_h)
        for j, val in enumerate(row):
            cell = tbl.cell(i, j)
            cell.margin_left = cell.margin_right = Inches(0.1)
            cell.margin_top = cell.margin_bottom = Inches(0.03)
            cell.vertical_anchor = MSO_ANCHOR.MIDDLE
            hi = (i - 1) in hi_rows or (i - 1, j) in hi_cells
            cell.fill.solid()
            cell.fill.fore_color.rgb = rgb(ACCENT if (i - 1, j) in hi_cells else (SOFT if hi else PAPER))
            p = cell.text_frame.paragraphs[0]
            if align and align[j] != "l":
                p.alignment = PP_ALIGN.CENTER
            r = p.add_run()
            r.text = val
            if i == 0:
                _apply_run(r, SANS, size - 2, INK2, bold=True, spc=60)
            else:
                col = "FFFFFF" if (i - 1, j) in hi_cells else INK
                _apply_run(r, MONO if (j == 0 and len(val) == 3) else SANS, size, col,
                           bold=(i - 1, j) in hi_cells or (j == 0 and len(val) == 3))
            cell_border(cell, color=(INK if i == 0 else RULE), w=(1.25 if i == 0 else 0.75))
    return gf


# ---------------------------------------------------------------- slide builders
def s_title(c, sd):
    v = sd["visual"]
    text(c, 0.7, 0.55, 8, 0.3, "FINBENCH-10K", size=12, color="E0A08C", bold=True, spc=200, name="Kicker")
    text(c, 0.7, 0.9, 8, 0.4, sd["title"], font=SERIF, size=20, color="B9C0D0", italic=True, name="Title")
    q = text(c, 0.7, 1.75, 11.6, 1.9, "“" + v["question"] + "”", font=SERIF, size=46, spacing=1.05, name="Question")
    a1 = text(c, 0.7, 3.95, 7, 0.9, v["answer"], font=SANS, bold=True, size=46, color="E8876B", name="Answer")
    a2 = text(c, 0.72, 4.9, 9, 0.3, v["answer_source"], size=13, color=c.fg2, name="Answer source")
    line(c, 0.7, 5.65, 12.63, 5.65, color="31405F", lw=0.75)
    text(c, 0.7, 5.82, 7.6, 0.75, ["  ·  ".join(v["team"])], size=13.5, color=PAPER, name="Team")
    text(c, 0.7, 6.2, 9, 0.5, f'{v["course"]}  ·  {v["school"]}  ·  {v["date"]}', size=11.5, color=c.fg2,
         name="Course")
    c.reveal(a1, a2)


def s_why(c, sd):
    header(c, sd)
    v = sd["visual"]
    body_lines(c, sd, 0.7, 2.2, 11.5, size=17, gap=4)
    w, gap, y, h = 3.78, 0.29, 3.35, 2.75
    for i, card in enumerate(v["cards"]):
        x = 0.7 + i * (w + gap)
        good = card.get("tone") == "good"
        b = box(c, x, y, w, h, fill=CARD, line=(ACCENT if good else RULE), lw=(1.75 if good else 0.75))
        bar = box(c, x, y, w, 0.09, fill=(ACCENT if good else MUTE), line=None)
        t1 = text(c, x + 0.3, y + 0.35, w - 0.6, 0.3, card["title"].upper(), size=11.5, bold=True, spc=120,
                  color=(ACCENT if good else INK2))
        t2 = text(c, x + 0.3, y + 0.8, w - 0.6, 0.75, card["stat"], font=SANS, bold=True, size=33)
        t3 = text(c, x + 0.3, y + 1.7, w - 0.6, 0.9, card["lines"], size=14.5, color=INK2, after=3)
        if i:
            c.reveal(b, bar, t1, t2, t3)
    text(c, 0.7, 6.3, 11, 0.3, v["note"], size=11, color=INK2)


def s_document(c, sd):
    header(c, sd)
    v = sd["visual"]
    # the "page"
    px, py, pw, ph = 0.7, 2.45, 3.6, 4.15
    box(c, px + 0.1, py + 0.1, pw, ph, fill=SOFT, line=None)
    box(c, px, py, pw, ph, fill="FFFFFF", line=RULE)
    text(c, px + 0.3, py + 0.22, pw - 0.6, 0.3, v["document"].upper(), size=11, bold=True, spc=160, color=INK)
    text(c, px + 0.3, py + 0.5, pw - 0.6, 0.45, v["what"], size=9.5, color=INK2)
    import random
    rnd = random.Random(7)
    yy = py + 1.08
    k = 0
    while yy < py + ph - 0.25:
        if 13 <= k <= 14:
            yy += 0.155
            k += 1
            continue
        box(c, px + 0.3, yy, (pw - 0.6) * rnd.uniform(0.62, 1.0), 0.055, fill="E3DED2", line=None)
        yy += 0.155
        k += 1
    ny = py + 1.08 + 13 * 0.155 - 0.07
    nb = box(c, px - 0.12, ny, 5.05, 0.42, fill=ACCENT, line=None, name="Needle")
    nt = text(c, px + 0.02, ny, 4.9, 0.42, v["needle"], font=MONO, size=11.5, color="FFFFFF", anchor="m")
    nl = text(c, px + 5.05, ny + 0.02, 6.5, 0.4, "← " + v["needle_label"], size=12.5, color=ACCENT, bold=True, anchor="m")
    # right column
    rx = 5.75
    body_lines(c, sd, rx, 2.4, 6.85, size=15, gap=5)
    mx = 95000.0
    groups = []
    for i, f in enumerate(v["filings"]):
        y = 3.68 + i * 0.85
        tokens = float(f["tokens"].replace("~", "").replace(",", "").split()[0])
        t = text(c, rx, y, 6.8, 0.3, [[(f["company"], {"bold": True}),
                                        (f"   fiscal year ended {f['fiscal_year_end']}", {"color": INK2, "size": 11.5})]],
                 size=14)
        b = box(c, rx, y + 0.36, 6.85 * tokens / mx * 0.5, 0.3, fill=(INK if i else MID), line=None)
        l = text(c, rx + 6.85 * tokens / mx * 0.5 + 0.15, y + 0.33, 4.2, 0.36,
                 [[(f["tokens"], {"bold": True}), ("  ·  " + f["characters"], {"color": INK2})]], size=13, anchor="m")
        groups.append([t, b, l])
    c.reveal(*groups[0])
    c.reveal(*groups[1])
    c.reveal(nb, nt, nl)


def s_bignumber(c, sd):
    header(c, sd)
    v = sd["visual"]
    n = sd["n"]
    big = v["value"]
    size = 150 if len(big) <= 2 else 84
    num = text(c, 0.7, 2.45 if size == 150 else 2.75, 5.6, 2.5, big, font=SANS, bold=True, size=size * 0.9, color=ACCENT,
               spacing=0.95, name="Big number")
    lab = text(c, 0.72, 4.75 if size == 150 else 4.25, 4.9, 0.8, v["label"], size=17, color=INK, spacing=1.1)
    rx, rw = 6.4, 6.23
    extra = []
    y = 2.5
    quote = None
    if v.get("quote"):
        qb = box(c, rx, y, rw, 1.7, fill=CARD, line=RULE)
        qbar = box(c, rx, y, 0.07, 1.7, fill=INK, line=None)
        qt = text(c, rx + 0.35, y + 0.2, rw - 0.65, 1.05, "“" + v["quote"] + "”", font=SERIF, size=14.5,
                  italic=True, spacing=1.15)
        qs = text(c, rx + 0.35, y + 1.33, rw - 0.65, 0.3, v["quote_source"].upper(), size=9.5, color=INK2, bold=True,
                  spc=100)
        quote = [qb, qbar, qt, qs]
        y += 1.95
    if v.get("grid"):
        g = v["grid"]
        gs = []
        for i in range(g["total"]):
            r_, col = divmod(i, 12)
            done = i < g["completed"]
            gs.append(box(c, rx + col * 0.5, y + r_ * 0.5, 0.4, 0.4, fill=(ACCENT if done else None),
                          line=(ACCENT if done else MUTE), lw=1))
        gl = text(c, rx, y + 1.02, rw, 0.3, "Each square is one planned run. Filled: returned an answer.", size=11.5,
                  color=INK2)
        extra = gs + [gl]
        y += 1.55
    sts = v.get("stats", [])
    sw = rw / max(len(sts), 1)
    stat_shapes = []
    for i, st in enumerate(sts):
        stat_shapes += stat(c, rx + i * sw, y, sw - 0.25, st["value"], st["label"], vsize=(26 if len(sts) == 3 else 30))
    cav = None
    if v.get("caveat"):
        cav = text(c, rx, y + 1.45, rw, 0.4, v["caveat"], font=SERIF, size=15, italic=True, color=ACCENT)
    bl = body_lines(c, sd, 0.72, 5.45, 5.2, size=14, gap=4, color=INK2)
    if n in (4, 5):
        c.reveal(num, lab, bl)
        c.reveal(*stat_shapes)
    elif n == 15:
        c.reveal(*stat_shapes)
        c.reveal(cav, bl)
    else:
        c.reveal(*stat_shapes)
        c.reveal(cav)


def s_chunks(c, sd):
    header(c, sd)
    v = sd["visual"]
    gx, gy, cw, chh, g = 0.7, 2.75, 0.52, 0.36, 0.08
    sel = {3, 8, 14, 17, 21, 26, 32, 37}
    text(c, gx, 2.35, 6.2, 0.3, "THE FILING, CUT INTO CHUNKS", size=10.5, bold=True, spc=120, color=INK2)
    hi = []
    for i in range(v["total_chunks_shown"]):
        r_, col = divmod(i, 10)
        b = box(c, gx + col * (cw + g), gy + r_ * (chh + g), cw, chh, fill="FFFFFF", line=RULE)
        if i in sel:
            hi.append(box(c, gx + col * (cw + g), gy + r_ * (chh + g), cw, chh, fill=ACCENT, line=ACCENT))
    text(c, gx, gy + 4 * (chh + g) + 0.02, 6.0, 0.3, "40 shown for illustration. Costco's filing has 281, Nike's 504.",
         size=11, color=INK2)
    a1 = line(c, 6.85, 3.6, 7.6, 3.6, color=INK, lw=1.5, arrow=True)
    t8 = text(c, 7.8, 2.35, 2.4, 0.3, "8 CLOSEST IN MEANING", size=10.5, bold=True, spc=120, color=ACCENT)
    top = []
    for i in range(8):
        r_, col = divmod(i, 2)
        top.append(box(c, 7.8 + col * 0.95, gy + r_ * (chh + g), 0.87, chh, fill=ACCENT, line=ACCENT))
    a2 = line(c, 9.85, 3.6, 10.6, 3.6, color=INK, lw=1.5, arrow=True)
    mb = box(c, 10.8, 2.95, 1.83, 1.3, fill=INK, line=None, shape=MSO_SHAPE.ROUNDED_RECTANGLE)
    mt = text(c, 10.8, 2.95, 1.83, 1.3, ["Model", [("sees only these", {"size": 10.5, "color": "B9C0D0"})]], size=17,
              color=PAPER, align="c", anchor="m", bold=True)
    sw = 2.9
    steps = []
    for i, st in enumerate(v["steps"]):
        x = 0.7 + i * (sw + 0.11)
        ln = line(c, x, 4.98, x + sw - 0.15, 4.98, color=(ACCENT if i == 2 else INK), lw=1.5)
        a = text(c, x, 5.08, sw - 0.2, 0.3, st["label"], font=SERIF, size=18)
        b = text(c, x, 5.48, sw - 0.3, 0.7, st["detail"], size=12.5, color=INK2, spacing=1.1)
        steps.append([ln, a, b])
    stt = text(c, 0.7, 6.32, 11.9, 0.4,
               [[(v["stat"]["value"], {"bold": True, "color": ACCENT}), ("  " + v["stat"]["label"] + ".  ", {}),
                 (v["note"], {"color": INK2, "size": 11})]], size=13)
    c.reveal(*hi, *steps[1])
    c.reveal(a1, t8, *top, *steps[2])
    c.reveal(a2, mb, mt, *steps[3], stt)


def s_quote(c, sd):
    v = sd["visual"]
    text(c, 0.7, 0.55, 9, 0.3, sd["title"].upper(), size=12, color="E0A08C", bold=True, spc=200, name="Title")
    q = v["quote"]
    runs, rest = [], q
    for em in v["emphasis"]:
        pre, rest = rest.split(em, 1)
        runs += [(pre, {}), (em, {"color": "E8876B"})]
    runs.append((rest, {}))
    text(c, 0.7, 1.35, 11.9, 3.7, [runs], font=SERIF, size=32, spacing=1.16, name="Research question")
    line(c, 0.7, 5.35, 12.63, 5.35, color="31405F", lw=0.75)
    text(c, 0.7, 5.55, 3, 0.3, "WHAT WE MEASURE", size=10.5, color=c.fg2, bold=True, spc=160)
    ms = []
    for i, m_ in enumerate(v["measures"]):
        ms.append(text(c, 0.7 + i * 2.6, 5.85, 2.5, 0.5, m_, font=SERIF, size=24, color=PAPER))
    for i, note in enumerate(v.get("measure_notes", [])):  # optional one-line plain-words gloss per measure
        ms.append(text(c, 0.7 + i * 2.6, 6.38, 2.5, 0.3, note, size=11, color=c.fg2))
    c.reveal(*ms)


def s_benchmark(c, sd):
    header(c, sd)
    v = sd["visual"]
    y = 2.45
    sts = []
    for st in v["stats"]:
        sts.append(stat(c, 0.7, y, 3.2, st["value"], st["label"], vsize=44, vcolor=ACCENT, lsize=13))
        y += 1.38
    hi = [i for i, r in enumerate(v["rows"]) if r[0] in v["highlight_rows"]]
    tb = table(c, 4.3, 2.4, 8.33, [0.85, 5.6, 1.88], v["rows"], v["columns"], row_h=0.385, size=12.5, hi_rows=hi)
    note = text(c, 4.3, 5.98, 8.3, 0.75, sd["body"], size=12.5, color=INK2, after=2)
    c.reveal(tb, note)
    c.reveal(*sts[2])


def s_experiments(c, sd):
    header(c, sd)
    v = sd["visual"]
    body_lines(c, sd, 0.7, 2.15, 11.5, size=16, gap=3)
    w, g, y, h = 2.2, 0.23, 3.3, 2.75
    for i, card in enumerate(v["cards"]):
        x = 0.7 + i * (w + g)
        big = card["id"] == "E2"
        b = box(c, x, y, w, h, fill=(PAPER if big else CARD), line=(INK2 if big else RULE), lw=1, dash=big)
        t0 = text(c, x + 0.22, y + 0.2, 1.2, 0.6, card["id"], font=SANS, bold=True, size=30, color=EXP_COLOR.get(card["id"], INK2))
        t1 = text(c, x + 0.22, y + 0.98, w - 0.4, 0.62, card["title"], size=14.5, bold=True, spacing=1.05)
        t2 = text(c, x + 0.22, y + 1.6, w - 0.4, 0.6, card["lines"], size=12, color=INK2, spacing=1.08)
        ln = line(c, x + 0.22, y + 2.18, x + w - 0.22, y + 2.18, color=RULE)
        t3 = text(c, x + 0.22, y + 2.27, w - 0.4, 0.3,
                  [[(card["model"], {"bold": big, "color": (INK if big else INK2)}),
                    ("  ·  " + card["stat"], {"color": INK2})]], size=10)
        if i:
            c.reveal(b, t0, t1, t2, ln, t3)
    text(c, 0.7, 6.3, 11, 0.3, v["note"], size=11, color=INK2)


def s_pipeline(c, sd):
    header(c, sd)
    v = sd["visual"]
    shots = sorted(glob.glob(os.path.join(ROOT, "docs", "screenshots", "n8n-*.png")))
    n = len(v["steps"])
    w, g, y, h = 1.83, 0.19, 2.5, 1.55
    groups = []
    for i, st in enumerate(v["steps"]):
        x = 0.7 + i * (w + g)
        dark = i == 3
        b = box(c, x, y, w, h, fill=(INK if dark else CARD), line=(None if dark else RULE),
                shape=MSO_SHAPE.ROUNDED_RECTANGLE)
        nn = text(c, x + 0.15, y + 0.12, 0.5, 0.25, f"{i + 1}", size=10, bold=True, color=(ACCENT if not dark else "E8876B"))
        t = text(c, x + 0.15, y + 0.38, w - 0.3, 0.35, st["label"], size=11.5, bold=True, color=(PAPER if dark else INK))
        d = text(c, x + 0.15, y + 0.75, w - 0.28, 0.75, st["detail"], size=10, color=("B9C0D0" if dark else INK2),
                 spacing=1.08)
        grp = [b, nn, t, d]
        if i:
            grp.append(line(c, x - g + 0.03, y + h / 2, x - 0.03, y + h / 2, color=INK, lw=1.25, arrow=True))
        groups.append(grp)
    wf = []
    if shots:
        from PIL import Image
        iw, ih = Image.open(shots[0]).size
        maxw, maxh = 11.93, 2.15
        sc = min(maxw / iw, maxh / ih)
        pic = c.s.shapes.add_picture(shots[0], Inches(0.7), Inches(4.3), Inches(iw * sc), Inches(ih * sc))
        pic.name = "n8n screenshot"
        cap = text(c, 0.7 + iw * sc + 0.2, 4.3, max(11.93 - iw * sc - 0.2, 0.1), 1.2,
                   "Screenshot of the n8n workflow: " + os.path.basename(shots[0]), size=10.5, color=INK2)
        wf = [pic, cap]
    else:
        for k, wfl in enumerate(v["workflows"]):
            a, b_ = wfl["covers"][0], wfl["covers"][-1]
            x1 = 0.7 + a * (w + g)
            x2 = 0.7 + b_ * (w + g) + w
            yy = 4.4 + (0.0 if k != 1 else 0.95)
            ln = line(c, x1, yy, x2, yy, color=ACCENT, lw=2)
            al = "l"
            if k == 2:
                x1, al = 0.7 + 4 * (w + g), "r"
            t1 = text(c, x1, yy + 0.1, x2 - x1, 0.3, align=al, paras=
                      [[(wfl["id"], {"bold": True, "color": ACCENT, "font": MONO, "size": 12}),
                        ("   " + wfl["name"], {"bold": True})]], size=13)
            t2 = text(c, x1, yy + 0.42, x2 - x1, 0.5, wfl["detail"], size=11, color=INK2, spacing=1.08, align=al)
            wf += [ln, t1, t2]
    bl = text(c, 0.7, 6.22, 11.9, 0.5, "  ".join(sd["body"]), size=12, color=INK2)
    c.reveal(*groups[1], *groups[2])
    c.reveal(*groups[3], *groups[4])
    c.reveal(*groups[5])
    c.reveal(*wf, bl)


def s_judge(c, sd):
    header(c, sd)
    v = sd["visual"]
    w, g, h = 3.78, 0.29, 1.5
    for i, card in enumerate(v["cards"]):
        r_, col = divmod(i, 3)
        x, y = 0.7 + col * (w + g), 2.3 + r_ * (h + 0.2)
        b = box(c, x, y, w, h, fill=CARD, line=RULE)
        t0 = text(c, x + 0.25, y + 0.16, 0.4, 0.3, str(i + 1), font=SANS, bold=True, size=14, color=ACCENT)
        t1 = text(c, x + 0.6, y + 0.16, w - 0.8, 0.3, card["title"], size=15, bold=True)
        t2 = text(c, x + 0.6, y + 0.5, w - 0.8, 0.55, card["lines"], size=11.5, color=INK2, spacing=1.08)
        t3 = text(c, x + 0.6, y + 1.08, w - 0.8, 0.3, card["stat"], font=MONO, size=12, color=ACCENT, bold=True)
        if i:
            c.reveal(b, t0, t1, t2, t3)
    bl = text(c, 0.7, 5.78, 11.9, 0.3, "  ".join(sd["body"]), size=13.5, bold=False)
    text(c, 0.7, 6.3, 11.9, 0.3, v["note"], size=11, color=INK2)


def s_accuracy(c, sd):
    header(c, sd)
    v = sd["visual"]
    be = M["by_experiment"]
    cats = [f'{e}  {M["experiments"][e]["label"]}\n{be[e]["n_correct"]} of {be[e]["n_completed"]}' for e in FLASH]
    vals = [round(be[e]["accuracy"] * 100, 1) for e in FLASH]
    text(c, 0.7, 2.35, 6, 0.3, v["axis_title"].upper(), size=10.5, bold=True, spc=120, color=INK2)
    ch = column_chart(c, 0.55, 2.6, 8.1, 4.1, cats, [("Accuracy", vals)], '[=100]0"%";0.0"%"',
                      colors=[EXP_COLOR[e] for e in FLASH], gap=55, label_size=20, size=12.5, vmax=118)
    ch.name = "Accuracy chart"
    rx = 9.05
    s1 = stat(c, rx, 2.5, 3.5, v["callout"]["value"], v["callout"]["label"], vsize=66, vcolor=ACCENT, lsize=14)
    bl = body_lines(c, sd, rx, 4.3, 3.55, size=13, gap=6)
    e2 = be["E2"]
    nb = box(c, rx, 5.5, 3.58, 1.05, fill=None, line=INK2, dash=True)
    nt = text(c, rx + 0.18, 5.58, 3.25, 0.9,
              [[("E2 larger model: ", {"bold": True}),
                (f'{e2["n_completed"]} of {e2["n_planned"]} runs completed. Not an accuracy bar; excluded from comparisons.', {})]],
              size=11.5, color=INK2, spacing=1.1)
    c.reveal(*s1)
    c.reveal(bl, nb, nt)


def s_efficiency(c, sd):
    header(c, sd)
    v = sd["visual"]
    be = M["by_experiment"]
    cols = [EXP_COLOR[e] for e in FLASH]
    pw, g, y, h = 3.78, 0.29, 2.75, 3.0
    specs = [
        ("Average tokens sent per question", [("Tokens sent", [be[e]["mean_input_tokens"] for e in FLASH])], "#,##0", cols, False),
        ("Estimated cost per question (USD)", [("Estimated cost", [round(be[e]["est_cost_per_call_usd"], 4) for e in FLASH])],
         '"$"0.0000', cols, False),
        ("Response time in seconds", [("Typical (median)", [round(be[e]["latency_median_ms"] / 1000, 1) for e in FLASH]),
                                      ("Slow (p90)", [round(be[e]["latency_p90_ms"] / 1000, 1) for e in FLASH])],
         "0.0", [INK, MUTE], True),
    ]
    charts = []
    for i, (title, series, fmt_, colors, legend) in enumerate(specs):
        x = 0.7 + i * (pw + g)
        t = text(c, x, 2.35, pw, 0.3, title.upper(), size=10.5, bold=True, spc=100, color=INK2)
        ch = column_chart(c, x - 0.12, y, pw + 0.2, h, FLASH, series, fmt_, colors=colors, gap=(60 if not legend else 50),
                          label_size=(11.5 if not legend else 10), legend=legend, size=11.5,
                          overlap=(-5 if legend else None))
        ch.name = f"Efficiency chart {i + 1}"
        charts.append([t, ch])
    key = text(c, 0.7, 5.82, 11.9, 0.3,
               [[(f'{e} {M["experiments"][e]["label"]}', {"bold": True, "color": EXP_COLOR[e]}), ("      ", {})] for e in FLASH][0:1]
               , size=11)
    key.text_frame.clear()
    p = key.text_frame.paragraphs[0]
    for e in FLASH:
        r = p.add_run()
        r.text = f'■ {e} {M["experiments"][e]["label"]}      '
        _apply_run(r, SANS, 11, EXP_COLOR[e], bold=True)
    bl = text(c, 0.7, 6.13, 11.9, 0.3, "  ".join(sd["body"]), size=13.5)
    text(c, 0.7, 6.48, 11.9, 0.3, v["note"], size=10.5, color=INK2)
    c.reveal(*charts[1])
    c.reveal(*charts[2], bl)


def s_grid(c, sd):
    header(c, sd)
    v = sd["visual"]
    names = {r[0].split()[0]: r[0] for r in v["rows"]}
    qids = [r[0].split()[0] for r in v["rows"]]
    rows = []
    for q in qids:
        row = [names[q]]
        for e in FLASH:
            b = M["by_experiment_question"][e][q]
            row.append(f'{b["n_correct"]}/{b["n_completed"]}')
        rows.append(row)
    hi = {(qids.index(q), 1 + FLASH.index(e)) for q, e in v["highlight_cells"]}
    text(c, 0.7, 2.35, 6.6, 0.3, v["caption"].upper(), size=10.5, bold=True, spc=100, color=INK2)
    table(c, 0.7, 2.68, 6.5, [3.5, 0.75, 0.75, 0.75, 0.75], rows, v["columns"], row_h=0.415, size=12, hi_cells=hi,
          align=["l", "c", "c", "c", "c"], name="Per-question grid")
    rx, rw = 7.6, 5.03
    for i, card in enumerate(v["cards"]):
        y = 2.4 + i * 2.13
        b = box(c, rx, y, rw, 1.98, fill=CARD, line=RULE)
        bar = box(c, rx, y, 0.07, 1.98, fill=ACCENT, line=None)
        t1 = text(c, rx + 0.3, y + 0.17, 3.4, 0.3, card["title"].upper(), size=11, bold=True, spc=100, color=ACCENT)
        t2 = text(c, rx + rw - 1.5, y + 0.1, 1.3, 0.45, card["stat"], font=SANS, bold=True, size=20, align="r")
        t3 = text(c, rx + 0.3, y + 0.58, rw - 0.55, 1.35, card["lines"], size=12, color=INK, spacing=1.1, after=5)
        c.reveal(b, bar, t1, t2, t3)


def s_takeaways2(c, sd):
    header(c, sd)
    v = sd["visual"]
    cw = 5.75
    for k, grp in enumerate(v["groups"]):
        x = 0.7 + k * (cw + 0.43)
        col = ACCENT if k == 0 else INK2
        shapes = [line(c, x, 2.4, x + cw, 2.4, color=col, lw=2),
                  text(c, x, 2.52, cw, 0.3, grp["title"].upper(), size=11.5, bold=True, spc=160, color=col)]
        for i, it in enumerate(grp["items"]):
            y = 3.02 + i * 0.9
            shapes.append(text(c, x, y, 0.45, 0.4, f"{i + 1}", font=SANS, bold=True, size=17, color=col))
            shapes.append(text(c, x + 0.5, y + 0.02, cw - 0.55, 0.8, it, size=15, spacing=1.12))
        if k:
            c.reveal(*shapes)


def s_final(c, sd):
    v = sd["visual"]
    text(c, 0.7, 0.55, 9, 0.3, sd["kicker"].upper(), size=12, color="E0A08C", bold=True, spc=200, name="Kicker")
    text(c, 0.7, 0.92, 11.9, 1.3, sd["title"], font=SERIF, size=31, spacing=1.05, name="Title")
    for i, it in enumerate(v["items"]):
        y = 2.55 + i * 0.82
        ln = line(c, 0.7, y - 0.12, 12.63, y - 0.12, color="31405F", lw=0.75)
        a = text(c, 0.7, y, 0.7, 0.5, f"0{i + 1}", font=MONO, size=14, color="E8876B", anchor="m")
        b = text(c, 1.5, y, 11, 0.5, it, font=SERIF, size=21, color=PAPER, anchor="m")
        if i:
            c.reveal(ln, a, b)
    text(c, 0.7, 6.02, 5, 0.4, v["closing"], font=SERIF, size=17, italic=True, color="E8876B")
    text(c, 0.7, 6.42, 11.9, 0.3, "  ·  ".join(v["team"]), size=11.5, color=c.fg2)


BUILDERS = {1: s_title, 2: s_why, 3: s_document, 4: s_bignumber, 5: s_bignumber, 6: s_chunks, 7: s_quote,
            8: s_benchmark, 9: s_experiments, 10: s_pipeline, 11: s_judge, 12: s_accuracy, 13: s_efficiency,
            14: s_grid, 15: s_bignumber, 16: s_bignumber, 17: s_takeaways2, 18: s_final}


# ---------------------------------------------------------------- motion + media XML
def add_transition(slide, n):
    kind = '<p:push dir="l"/>' if n in PUSH_SLIDES else "<p:fade/>"
    el = etree.fromstring(f'<p:transition {NSDECL} spd="med">{kind}</p:transition>')
    sld = slide._element
    for old in sld.findall(qn("p:transition")):
        sld.remove(old)
    anchor = sld.find(qn("p:clrMapOvr"))
    if anchor is None:
        anchor = sld.find(qn("p:cSld"))
    anchor.addnext(el)
    return el


def add_timing(slide, groups, audio_spid=None):
    """Click-triggered fade entrances (one click per group) and, if present, a click-to-play audio node."""
    sld = slide._element
    for old in sld.findall(qn("p:timing")):
        sld.remove(old)
    if not groups and audio_spid is None:
        return
    ids = iter(range(3, 100000))

    def nid():
        return next(ids)

    def tgt(spid):
        return f'<p:tgtEl><p:spTgt spid="{spid}"/></p:tgtEl>'

    def effect(spid, node):
        return (
            f'<p:par><p:cTn id="{nid()}" presetID="10" presetClass="entr" presetSubtype="0" fill="hold" grpId="0" nodeType="{node}">'
            f'<p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>'
            f'<p:set><p:cBhvr><p:cTn id="{nid()}" dur="1" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst></p:cTn>{tgt(spid)}'
            f'<p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst></p:cBhvr><p:to><p:strVal val="visible"/></p:to></p:set>'
            f'<p:animEffect transition="in" filter="fade"><p:cBhvr><p:cTn id="{nid()}" dur="500"/>{tgt(spid)}</p:cBhvr></p:animEffect>'
            f'</p:childTnLst></p:cTn></p:par>')

    clicks, bld = [], []
    for grp in groups:
        inner = "".join(effect(sh.shape_id, "clickEffect" if i == 0 else "withEffect") for i, sh in enumerate(grp))
        clicks.append(
            f'<p:par><p:cTn id="{nid()}" fill="hold"><p:stCondLst><p:cond delay="indefinite"/></p:stCondLst><p:childTnLst>'
            f'<p:par><p:cTn id="{nid()}" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>{inner}'
            f'</p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par>')
        for sh in grp:
            tag = etree.QName(sh._element).localname
            if tag == "sp":
                bld.append(f'<p:bldP spid="{sh.shape_id}" grpId="0" animBg="1"/>')
            elif tag == "graphicFrame" and getattr(sh, "has_chart", False):
                bld.append(f'<p:bldGraphic spid="{sh.shape_id}" grpId="0"><p:bldAsOne/></p:bldGraphic>')
    main = ""
    if clicks:
        main = (
            f'<p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst>{"".join(clicks)}</p:childTnLst></p:cTn>'
            f'<p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst>'
            f'<p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst></p:seq>')
    audio = ""
    if audio_spid is not None:
        # Same structure PowerPoint writes for "Start: When Clicked On": an interactive sequence
        # triggered by a click on the icon, plus the audio media node.
        audio = (
            f'<p:seq concurrent="1" nextAc="seek"><p:cTn id="{nid()}" restart="whenNotActive" fill="hold" evtFilter="cancelBubble" nodeType="interactiveSeq">'
            f'<p:stCondLst><p:cond evt="onClick" delay="0">{tgt(audio_spid)}</p:cond></p:stCondLst>'
            f'<p:endSync evt="end" delay="0"><p:rtn val="all"/></p:endSync><p:childTnLst>'
            f'<p:par><p:cTn id="{nid()}" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>'
            f'<p:par><p:cTn id="{nid()}" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>'
            f'<p:par><p:cTn id="{nid()}" presetID="2" presetClass="mediacall" presetSubtype="0" fill="hold" nodeType="clickEffect">'
            f'<p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>'
            f'<p:cmd type="call" cmd="togglePause"><p:cBhvr><p:cTn id="{nid()}" dur="1" fill="hold"/>{tgt(audio_spid)}</p:cBhvr></p:cmd>'
            f'</p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn>'
            f'<p:nextCondLst><p:cond evt="onClick" delay="0">{tgt(audio_spid)}</p:cond></p:nextCondLst></p:seq>'
            f'<p:audio><p:cMediaNode vol="80000"><p:cTn id="{nid()}" fill="hold" display="0">'
            f'<p:stCondLst><p:cond delay="indefinite"/></p:stCondLst></p:cTn>{tgt(audio_spid)}</p:cMediaNode></p:audio>')
    bldxml = f'<p:bldLst>{"".join(bld)}</p:bldLst>' if bld else ""
    xml = (f'<p:timing {NSDECL}><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot">'
           f'<p:childTnLst>{main}{audio}</p:childTnLst></p:cTn></p:par></p:tnLst>{bldxml}</p:timing>')
    el = etree.fromstring(xml)
    tr = sld.find(qn("p:transition"))
    (tr if tr is not None else sld.find(qn("p:clrMapOvr"))).addnext(el)


def speaker_icon(path, dark):
    from PIL import Image, ImageDraw
    S = 256
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    bg, fg = ((245, 240, 230, 255), (20, 33, 61, 255)) if dark else ((20, 33, 61, 255), (245, 240, 230, 255))
    d.ellipse((4, 4, S - 4, S - 4), fill=bg)
    d.polygon([(70, 106), (104, 106), (142, 72), (142, 184), (104, 150), (70, 150)], fill=fg)
    d.arc((120, 88, 184, 168), -50, 50, fill=fg, width=11)
    d.arc((104, 62, 216, 194), -48, 48, fill=fg, width=11)
    im.save(path)


def add_audio(slide, n, dark):
    mp3 = os.path.join(HERE, "audio", f"slide-{n:02d}.mp3")
    if not os.path.exists(mp3):
        return None
    os.makedirs(os.path.join(HERE, "assets"), exist_ok=True)
    icon = os.path.join(HERE, "assets", f"speaker-{'dark' if dark else 'light'}.png")
    if not os.path.exists(icon):
        speaker_icon(icon, dark)
    pic = slide.shapes.add_movie(mp3, Inches(12.25), Inches(6.93), Inches(0.36), Inches(0.36),
                                 poster_frame_image=icon, mime_type="audio/mpeg")
    pic.name = f"Narration slide {n}"
    el = pic._element
    el.find(qn("p:nvPicPr")).find(qn("p:cNvPr")).set("descr", f"Narration audio for slide {n}. Click to play.")
    nvPr = el.find(qn("p:nvPicPr")).find(qn("p:nvPr"))
    vf = nvPr.find(qn("a:videoFile"))
    rid = vf.get(qn("r:link"))
    af = etree.Element(qn("a:audioFile"))
    af.set(qn("r:link"), rid)
    nvPr.replace(vf, af)
    rel = slide.part.rels[rid]
    rel._reltype = RT.AUDIO
    rel.__dict__["reltype"] = RT.AUDIO  # reltype is a cached lazyproperty
    return pic.shape_id


# ---------------------------------------------------------------- main
def main():
    check_numbers()
    prs = Presentation()
    prs.slide_width, prs.slide_height = Inches(13.333), Inches(7.5)
    prs.core_properties.title = f'{DECK["title"]}: {DECK["subtitle"]}'
    prs.core_properties.author = ", ".join(DECK["team"])
    prs.core_properties.last_modified_by = ", ".join(DECK["team"])  # the python-pptx template default is its author
    blank = prs.slide_layouts[6]
    summary = []
    for sd in DECK["slides"]:
        n = sd["n"]
        slide = prs.slides.add_slide(blank)
        dark = n in DARK_SLIDES
        bg = slide.background.fill
        bg.solid()
        bg.fore_color.rgb = rgb(INK if dark else PAPER)
        c = Ctx(slide, dark)
        BUILDERS[n](c, sd)
        footer(c, sd)
        slide.notes_slide.notes_text_frame.text = sd["notes"]
        spid = add_audio(slide, n, dark)
        add_transition(slide, n)
        add_timing(slide, c.groups, spid)
        summary.append((n, sd["id"], "push" if n in PUSH_SLIDES else "fade", len(c.groups), spid is not None))
    prs.save(OUT)
    print("saved", OUT)
    for row in summary:
        print("slide %2d %-22s transition=%s click_groups=%d audio=%s" % row)


if __name__ == "__main__":
    main()

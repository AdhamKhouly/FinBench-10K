#!/usr/bin/env python3
"""Build the Word and PDF versions of the report and the memo from their Markdown sources.

Usage:  python3 report/build_docs.py            (needs pandoc, python-docx and LibreOffice's soffice)

Markdown -> docx with pandoc and a generated reference document, then python-docx post-processing
(table layout, caption and figure pagination), then docx -> PDF with LibreOffice. No network access.
"""
import shutil
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path

from docx import Document
from docx.enum.section import WD_SECTION  # noqa: F401
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor
from docx.text.paragraph import Paragraph

HERE = Path(__file__).resolve().parent
PANDOC = shutil.which("pandoc") or "/opt/anaconda3/bin/pandoc"
SOFFICE = shutil.which("soffice") or "/opt/homebrew/bin/soffice"
NAVY = RGBColor(0x0B, 0x1F, 0x3A)
INK2 = RGBColor(0x4A, 0x55, 0x64)
BODY_FONT, HEAD_FONT = "Times New Roman", "Arial"

DOCS = {
    "FinBench-10K_Report": dict(body_pt=11.5, margin=1.0, table_pt=8.5, space_after=6, line=1.12),
    "FinBench-10K_Memo": dict(body_pt=12, margin=1.0, table_pt=9, space_after=5, line=1.05),
}


def set_font(style, name, size=None, bold=None, color=None, italic=None):
    f = style.font
    f.name = name
    rpr = style.element.get_or_add_rPr()
    rfonts = rpr.find(qn("w:rFonts"))
    if rfonts is None:
        rfonts = OxmlElement("w:rFonts")
        rpr.append(rfonts)
    for a in ("w:ascii", "w:hAnsi", "w:cs", "w:eastAsia"):
        rfonts.set(qn(a), name)
    for a in ("w:asciiTheme", "w:hAnsiTheme", "w:cstheme", "w:eastAsiaTheme"):
        if rfonts.get(qn(a)) is not None:
            del rfonts.attrib[qn(a)]
    if size:
        f.size = Pt(size)
    if bold is not None:
        f.bold = bold
    if italic is not None:
        f.italic = italic
    if color is not None:
        f.color.rgb = color


def make_reference(path, cfg):
    raw = subprocess.run([PANDOC, "--print-default-data-file", "reference.docx"], capture_output=True, check=True).stdout
    path.write_bytes(raw)
    d = Document(str(path))
    for s in d.sections:
        s.page_width, s.page_height = Inches(8.5), Inches(11)
        s.left_margin = s.right_margin = Inches(cfg["margin"])
        s.top_margin = s.bottom_margin = Inches(cfg["margin"])
    st = d.styles
    b = cfg["body_pt"]

    def para(name, before=0, after=cfg["space_after"], line=cfg["line"], keep=False, align=None):
        pf = st[name].paragraph_format
        pf.space_before, pf.space_after, pf.line_spacing = Pt(before), Pt(after), line
        pf.keep_with_next = keep
        if align is not None:
            pf.alignment = align

    for name in ("Normal", "Body Text", "First Paragraph", "Compact", "Block Text"):
        set_font(st[name], BODY_FONT, b, color=RGBColor(0x1A, 0x1A, 0x1A))
    para("Normal")
    para("Body Text")
    para("First Paragraph")
    para("Compact", after=2)
    para("Block Text", before=2, after=cfg["space_after"] + 2)
    st["Block Text"].paragraph_format.left_indent = Inches(0.3)
    st["Block Text"].paragraph_format.right_indent = Inches(0.3)
    set_font(st["Block Text"], BODY_FONT, b - 0.5, italic=False, color=INK2)

    report = cfg["body_pt"] < 12
    set_font(st["Title"], HEAD_FONT, 20 if report else 16, bold=True, color=NAVY)
    para("Title", before=0, after=6 if report else 8, line=1.05, keep=True, align=WD_ALIGN_PARAGRAPH.LEFT)
    set_font(st["Subtitle"], HEAD_FONT, 12, bold=False, color=INK2)
    para("Subtitle", after=10, line=1.1, align=WD_ALIGN_PARAGRAPH.LEFT)
    for name in ("Author", "Date"):
        set_font(st[name], HEAD_FONT, 9.5, color=INK2)
        para(name, after=2, line=1.1, align=WD_ALIGN_PARAGRAPH.LEFT)
    set_font(st["Heading 1"], HEAD_FONT, 14, bold=True, color=NAVY)
    set_font(st["Heading 2"], HEAD_FONT, 13 if report else 11.5, bold=True, color=NAVY)
    set_font(st["Heading 3"], HEAD_FONT, 10.5, bold=True, color=NAVY)
    para("Heading 1", before=16, after=6, line=1.1, keep=True)
    para("Heading 2", before=16 if report else 9, after=5 if report else 3, line=1.1, keep=True)
    para("Heading 3", before=10, after=3, line=1.1, keep=True)
    for name in ("Heading 1", "Heading 2", "Heading 3"):
        st[name].font.italic = False
    for name in ("Table Caption", "Image Caption"):
        set_font(st[name], HEAD_FONT, 8.5, italic=False, color=INK2)
    para("Table Caption", before=6, after=4, line=1.1, keep=True)
    para("Image Caption", before=3, after=10, line=1.1)
    para("Captioned Figure", before=6, after=0, keep=True)
    set_font(st["Verbatim Char"], "Courier New", b - 1.5)
    if "Source Code" in [s.name for s in st]:
        set_font(st["Source Code"], "Courier New", b - 1.5)
    d.save(str(path))


def borders(el, tag, **edges):
    node = el.find(qn(tag))
    if node is None:
        node = OxmlElement(tag)
        el.append(node)
    for edge, (sz, color) in edges.items():
        e = node.find(qn(f"w:{edge}"))
        if e is None:
            e = OxmlElement(f"w:{edge}")
            node.append(e)
        e.set(qn("w:val"), "single" if sz else "nil")
        e.set(qn("w:sz"), str(sz))
        e.set(qn("w:space"), "0")
        e.set(qn("w:color"), color)


def style_table(t, total_in, pt):
    ncol = len(t.columns)
    # column widths from content length, with a floor so short numeric columns stay readable
    mins, weights = [], []
    for c in range(ncol):
        cells = [r.cells[c].text for r in t.rows]
        longest_word = max((len(w) * (1.12 if i == 0 else 1.0) for i, x in enumerate(cells) for w in x.split()), default=1)
        mins.append(longest_word * pt * 0.56 / 72 + 0.16)
        weights.append(min(max([len(x) for x in cells[1:]] or [1]), 70) ** 1.0)
    spare = max(total_in - sum(mins), 0)
    widths = [m + spare * w / sum(weights) for m, w in zip(mins, weights)]
    scale = total_in / sum(widths)
    widths = [w * scale for w in widths]
    tblPr = t._tbl.tblPr
    for tag in ("w:tblStyle", "w:tblW", "w:tblLayout", "w:tblLook", "w:tblBorders", "w:jc"):
        for n in tblPr.findall(qn(tag)):
            tblPr.remove(n)
    w = OxmlElement("w:tblW")
    w.set(qn("w:w"), str(int(total_in * 1440)))
    w.set(qn("w:type"), "dxa")
    jc = OxmlElement("w:jc")
    jc.set(qn("w:val"), "center")
    bd = OxmlElement("w:tblBorders")
    lay = OxmlElement("w:tblLayout")
    lay.set(qn("w:type"), "fixed")
    keep = [n for n in tblPr if n.tag in (qn("w:tblCaption"), qn("w:tblDescription"))]
    for n in list(tblPr):
        tblPr.remove(n)
    for n in (w, jc, bd, lay, *keep):
        tblPr.append(n)
    for edge, (sz, color) in (("top", (10, "0B1F3A")), ("left", (0, "auto")), ("bottom", (10, "0B1F3A")),
                              ("right", (0, "auto")), ("insideH", (4, "D5D9DE")), ("insideV", (0, "auto"))):
        e = OxmlElement(f"w:{edge}")
        e.set(qn("w:val"), "single" if sz else "nil")
        e.set(qn("w:sz"), str(sz))
        e.set(qn("w:space"), "0")
        e.set(qn("w:color"), color)
        bd.append(e)
    grid = t._tbl.tblGrid
    for gc, wi in zip(grid.findall(qn("w:gridCol")), widths):
        gc.set(qn("w:w"), str(int(wi * 1440)))
    for ri, row in enumerate(t.rows):
        trPr = row._tr.get_or_add_trPr()
        cant = OxmlElement("w:cantSplit")
        trPr.append(cant)
        if ri == 0:
            hdr = OxmlElement("w:tblHeader")
            trPr.append(hdr)
        for ci, cell in enumerate(row.cells):
            cell.width = Inches(widths[ci])
            tcPr = cell._tc.get_or_add_tcPr()
            for n in list(tcPr):
                if n.tag != qn("w:tcW"):
                    tcPr.remove(n)
            if ri == 0:
                tb = OxmlElement("w:tcBorders")
                e = OxmlElement("w:bottom")
                for k, v in (("val", "single"), ("sz", "8"), ("space", "0"), ("color", "0B1F3A")):
                    e.set(qn(f"w:{k}"), v)
                tb.append(e)
                tcPr.append(tb)
                shd = OxmlElement("w:shd")
                shd.set(qn("w:val"), "clear")
                shd.set(qn("w:color"), "auto")
                shd.set(qn("w:fill"), "EEF1F4")
                tcPr.append(shd)
            mar = OxmlElement("w:tcMar")
            for side, v in (("top", 45), ("left", 70), ("bottom", 45), ("right", 70)):
                m = OxmlElement(f"w:{side}")
                m.set(qn("w:w"), str(v))
                m.set(qn("w:type"), "dxa")
                mar.append(m)
            tcPr.append(mar)
            for p in cell.paragraphs:
                pf = p.paragraph_format
                pf.space_before = pf.space_after = Pt(0)
                pf.line_spacing = 1.08
                pf.keep_with_next = ri < len(t.rows) - 1 and len(t.rows) <= 16
                for r in p.runs:
                    r.font.name = HEAD_FONT
                    r._element.get_or_add_rPr()
                    rf = r._element.rPr.find(qn("w:rFonts"))
                    if rf is None:
                        rf = OxmlElement("w:rFonts")
                        r._element.rPr.insert(0, rf)
                    for a in ("w:ascii", "w:hAnsi", "w:cs"):
                        rf.set(qn(a), "Courier New" if r.style is not None and r.style.name == "Verbatim Char" else HEAD_FONT)
                    r.font.size = Pt(pt - (0.8 if r.style is not None and r.style.name == "Verbatim Char" else 0))
                    if ri == 0:
                        r.font.bold = True
                        r.font.color.rgb = NAVY


def postprocess(path, cfg):
    d = Document(str(path))
    sec = d.sections[0]
    total_in = (sec.page_width - sec.left_margin - sec.right_margin) / 914400
    sec.header_distance, sec.footer_distance, sec.gutter = Inches(0.5), Inches(0.5), Inches(0)
    body = d.element.body
    for t in d.tables:
        style_table(t, total_in, cfg["table_pt"])
        nxt = t._tbl.getnext()
        if nxt is not None and nxt.tag == qn("w:p"):
            Paragraph(nxt, None).paragraph_format.space_before = Pt(9)
    # figures: keep the picture with its caption, centre both
    for p in d.paragraphs:
        name = p.style.name
        if name == "Captioned Figure" or p._element.findall(".//" + qn("w:drawing")):
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            p.paragraph_format.keep_with_next = True
        if name == "Image Caption":
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        if name == "Table Caption":
            p.paragraph_format.keep_with_next = True
        if name in ("Compact",) and p._element.getparent() is body:
            p.paragraph_format.space_after = Pt(cfg["space_after"] - 2)
    # widow / orphan control everywhere
    for p in d.paragraphs:
        p.paragraph_format.widow_control = True
    # page numbers in the footer
    footer = sec.footer
    fp = footer.paragraphs[0] if footer.paragraphs else footer.add_paragraph()
    fp.alignment = WD_ALIGN_PARAGRAPH.CENTER
    for kind, text in (("begin", None), (None, "PAGE"), ("end", None)):
        run = fp.add_run()
        run.font.size, run.font.name = Pt(8.5), HEAD_FONT
        run.font.color.rgb = INK2
        if kind:
            fc = OxmlElement("w:fldChar")
            fc.set(qn("w:fldCharType"), kind)
            run._element.append(fc)
        else:
            it = OxmlElement("w:instrText")
            it.set(qn("xml:space"), "preserve")
            it.text = text
            run._element.append(it)
    d.save(str(path))
    # drop ZIP directory entries (Word can refuse files that carry them)
    tmp = path.with_suffix(".tmp.docx")
    with zipfile.ZipFile(path) as zin, zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED) as zout:
        for item in zin.infolist():
            if not item.filename.endswith("/"):
                zout.writestr(item, zin.read(item.filename))
    tmp.replace(path)


def build(stem, cfg):
    md, docx = HERE / f"{stem}.md", HERE / f"{stem}.docx"
    with tempfile.TemporaryDirectory() as td:
        ref = Path(td) / "reference.docx"
        make_reference(ref, cfg)
        subprocess.run([PANDOC, str(md), "-f", "markdown+pipe_tables+table_captions+implicit_figures+link_attributes",
                        "-o", str(docx), f"--reference-doc={ref}", f"--resource-path={HERE}", "--dpi=220"], check=True)
        postprocess(docx, cfg)
        prof = Path(td) / "lo_profile"
        subprocess.run([SOFFICE, f"-env:UserInstallation=file://{prof}", "--headless", "--convert-to", "pdf",
                        "--outdir", str(HERE), str(docx)], check=True, capture_output=True)
    print("built", docx.name, "and", f"{stem}.pdf")


if __name__ == "__main__":
    for stem in (sys.argv[1:] or DOCS):
        build(stem, DOCS[stem])

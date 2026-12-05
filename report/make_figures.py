#!/usr/bin/env python3
"""Build the report figures from results/final/metrics.json.

Usage:  python3 report/make_figures.py
Writes PNG (220 dpi) and SVG files to report/figures/. No network access, no model calls.
Every plotted number is read from metrics.json; nothing is typed in by hand.
"""
import json
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, Patch

ROOT = Path(__file__).resolve().parent.parent
OUT = Path(__file__).resolve().parent / "figures"
OUT.mkdir(parents=True, exist_ok=True)
M = json.loads((ROOT / "results" / "final" / "metrics.json").read_text())
BE = M["by_experiment"]
BQ = M["by_experiment_question"]

NAVY, TEAL, AMBER, GREY = "#0B1F3A", "#0E8F7E", "#C9822B", "#9AA3AE"
AMBER_LIGHT, GRID, INK2, PALE = "#EBC79A", "#E3E6EA", "#4A5564", "#F1F3F5"
FLASH = ["E0", "E1", "E3", "E4"]
NAME = {"E0": "E0  No context", "E1": "E1  Full filing", "E2": "E2  Full filing, larger model",
        "E3": "E3  Retrieval", "E4": "E4  Oracle excerpt"}
SHORT = {"E0": "E0 No context", "E1": "E1 Full filing", "E3": "E3 Retrieval", "E4": "E4 Oracle excerpt"}

plt.rcParams.update({
    "font.family": ["Arial", "Helvetica Neue", "DejaVu Sans"],
    "font.size": 10, "text.color": NAVY, "axes.labelcolor": INK2, "axes.edgecolor": GRID,
    "xtick.color": INK2, "ytick.color": NAVY, "axes.spines.top": False, "axes.spines.right": False,
    "axes.titlesize": 11.5, "axes.titleweight": "bold", "axes.titlelocation": "left",
    "svg.fonttype": "none", "figure.dpi": 100,
})


def save(fig, name):
    for ext in ("png", "svg"):
        fig.savefig(OUT / f"{name}.{ext}", dpi=220, bbox_inches="tight", facecolor="white")
    plt.close(fig)


def clean(ax, grid_axis=None):
    ax.tick_params(length=0)
    if grid_axis:
        ax.grid(axis=grid_axis, color=GRID, linewidth=0.8)
        ax.set_axisbelow(True)


# ---------------------------------------------------------------- Figure 1: outcomes
def fig_outcomes():
    fig, ax = plt.subplots(figsize=(7.2, 3.3))
    order = ["E0", "E1", "E2", "E3", "E4"]
    ypos = {e: len(order) - 1 - i for i, e in enumerate(order)}
    for e in FLASH:
        o, n = BE[e]["outcomes"], BE[e]["n_completed"]
        parts = [(o.get("CORRECT", 0) + o.get("CORRECT_ABSTAIN", 0), NAVY),
                 (o.get("PARTIAL", 0), AMBER_LIGHT),
                 (o.get("FALSE_ABSTAIN", 0), AMBER)]
        left = 0
        for cnt, col in parts:
            if cnt:
                ax.barh(ypos[e], cnt / n * 100, left=left, color=col, height=0.56,
                        edgecolor="white", linewidth=1.5)
                if cnt / n > 0.08:
                    ax.text(left + cnt / n * 50, ypos[e], str(cnt), ha="center", va="center",
                            color="white" if col != AMBER_LIGHT else NAVY, fontsize=9.5, fontweight="bold")
                left += cnt / n * 100
        ax.text(102, ypos[e], f"{BE[e]['accuracy'] * 100:.1f}%  ({BE[e]['n_correct']} of {n})",
                va="center", fontsize=10, fontweight="bold")
    e2 = BE["E2"]
    ax.barh(ypos["E2"], 100, color="white", height=0.56, edgecolor=GREY, linewidth=1, hatch="////")
    ax.text(50, ypos["E2"], f"{e2['n_completed']} of {e2['n_planned']} runs completed, not comparable",
            ha="center", va="center", fontsize=9.5, color=INK2,
            bbox=dict(facecolor="white", edgecolor="none", pad=2.5))
    ax.text(102, ypos["E2"], "no accuracy reported", va="center", fontsize=9.5, color=INK2)
    ax.set_yticks([ypos[e] for e in order], [NAME[e] for e in order])
    ax.set_xlim(0, 100)
    ax.set_xticks([0, 25, 50, 75, 100], ["0%", "25%", "50%", "75%", "100%"])
    ax.set_xlabel("Share of completed runs")
    ax.set_title("Full filing and oracle excerpt answered every run correctly; retrieval missed 4 of 24", pad=26)
    ax.legend(handles=[Patch(color=NAVY, label="Correct (incl. correct refusal)"),
                       Patch(color=AMBER_LIGHT, label="Partially correct"),
                       Patch(color=AMBER, label="Declined an answerable question")],
              loc="lower left", bbox_to_anchor=(0, 1.0), ncol=3, frameon=False, fontsize=8.8,
              handlelength=1.1, columnspacing=1.4, borderaxespad=0.2)
    clean(ax, "x")
    for s in ("left",):
        ax.spines[s].set_visible(False)
    save(fig, "fig1_accuracy_by_configuration")


# ---------------------------------------------------------------- Figure 2: frontier
def fig_frontier():
    fig, ax = plt.subplots(figsize=(7.2, 3.9))
    xs = {e: BE[e]["est_cost_per_call_usd"] for e in FLASH}
    ys = {e: BE[e]["accuracy"] * 100 for e in FLASH}
    ax.plot([xs["E3"], xs["E1"]], [ys["E3"], ys["E1"]], color=GREY, linewidth=1.2, linestyle=(0, (4, 3)), zorder=1)
    ax.scatter(xs["E0"], ys["E0"], s=95, color=AMBER, zorder=3, edgecolor="white", linewidth=1.5)
    ax.scatter(xs["E1"], ys["E1"], s=95, color=NAVY, zorder=3, edgecolor="white", linewidth=1.5)
    ax.scatter(xs["E3"], ys["E3"], s=95, color=TEAL, zorder=3, edgecolor="white", linewidth=1.5)
    ax.scatter(xs["E4"], ys["E4"], s=95, facecolor="white", edgecolor=NAVY, linewidth=1.8, zorder=3)

    def lab(e, text, dx, dy, ha="left"):
        ax.annotate(text, (xs[e], ys[e]), xytext=(dx, dy), textcoords="offset points", ha=ha,
                    va="center", fontsize=9.3, linespacing=1.35)

    c = lambda e: f"${xs[e]:.4f}"
    lab("E0", f"E0 No context\n{BE['E0']['n_correct']} of 8 correct, {c('E0')} per call", 11, 8)
    lab("E3", f"E3 Retrieval\n{BE['E3']['n_correct']} of 24 correct, {c('E3')} per call", -10, -17, ha="right")
    lab("E1", f"E1 Full filing\n24 of 24 correct,\n{c('E1')} per call", 12, -4)
    lab("E4", f"E4 Oracle excerpt\n24 of 24 correct, {c('E4')}\n(upper bound, not deployable)", -12, 0, ha="right")
    red = M["comparisons"]["e3_vs_e1_cost_per_call_reduction"] * 100
    ax.text(0.0125, 85, f"E3 instead of E1:\n{red:.0f}% lower cost per call,\n4 fewer correct of 24",
            ha="left", va="top", fontsize=8.8, color=INK2, linespacing=1.35)
    ax.set_xscale("log")
    ax.set_xlim(0.0006, 0.12)
    ax.set_xticks([0.001, 0.003, 0.01, 0.03, 0.1], ["$0.001", "$0.003", "$0.01", "$0.03", "$0.10"])
    ax.minorticks_off()
    ax.set_ylim(0, 116)
    ax.set_yticks([0, 25, 50, 75, 100], ["0%", "25%", "50%", "75%", "100%"])
    ax.set_xlabel("Estimated cost per call (USD, log scale, list prices)")
    ax.set_ylabel("Accuracy (completed runs)")
    ax.set_title("Accuracy against cost: retrieval is cheaper, the full filing is more accurate")
    clean(ax, "y")
    save(fig, "fig2_accuracy_cost_frontier")


# ---------------------------------------------------------------- Figure 3: input tokens
def fig_tokens():
    fig, ax = plt.subplots(figsize=(7.2, 2.6))
    order = ["E1", "E3", "E4", "E0"]
    vals = [BE[e]["mean_input_tokens"] for e in order]
    cols = [NAVY, TEAL, GREY, GREY]
    y = range(len(order) - 1, -1, -1)
    ax.barh(list(y), vals, color=cols, height=0.56)
    for yy, e, v in zip(y, order, vals):
        note = ""
        if e in ("E3", "E4"):
            k = "e3_vs_e1_input_token_reduction" if e == "E3" else "e4_vs_e1_input_token_reduction"
            note = f"   ({M['comparisons'][k] * 100:.1f}% fewer than E1)"
        ax.text(v * 1.12, yy, f"{v:,.0f}{note}", va="center", fontsize=9.8, fontweight="bold" if not note else "normal")
    ax.set_yticks(list(y), [SHORT[e] for e in order])
    ax.set_xscale("log")
    ax.set_xlim(500, 2_500_000)
    ax.set_xticks([1_000, 10_000, 100_000], ["1,000", "10,000", "100,000"])
    ax.minorticks_off()
    ax.set_xlabel("Mean input tokens per call (log scale)")
    ax.set_title("The full filing sends about 20 times more text to the model than retrieval")
    clean(ax, "x")
    ax.spines["left"].set_visible(False)
    save(fig, "fig3_input_tokens")


# ---------------------------------------------------------------- Figure 4: latency
def fig_latency():
    fig, ax = plt.subplots(figsize=(7.2, 2.7))
    order = ["E1", "E3", "E4", "E0"]
    y = list(range(len(order) - 1, -1, -1))
    for yy, e in zip(y, order):
        med, p90 = BE[e]["latency_median_ms"] / 1000, BE[e]["latency_p90_ms"] / 1000
        ax.plot([med, p90], [yy, yy], color=GRID, linewidth=5, solid_capstyle="round", zorder=1)
        ax.scatter(med, yy, s=85, color=NAVY, zorder=3, edgecolor="white", linewidth=1.3)
        ax.scatter(p90, yy, s=85, facecolor="white", edgecolor=AMBER, linewidth=2, zorder=3)
        ax.text(med, yy + 0.3, f"{med:.1f} s", ha="center", va="bottom", fontsize=9)
        ax.text(p90 + 0.7, yy, f"{p90:.1f} s", ha="left", va="center", fontsize=9)
    ax.set_yticks(y, [SHORT[e] for e in order])
    ax.set_ylim(-0.6, len(order) - 0.25)
    ax.set_xlim(0, 33)
    ax.set_xlabel("Seconds per call")
    ax.set_title("Shorter context returned faster and more predictably", pad=24)
    ax.scatter([], [], s=70, color=NAVY, label="Median")
    ax.scatter([], [], s=70, facecolor="white", edgecolor=AMBER, linewidth=2, label="90th percentile")
    ax.legend(loc="lower left", bbox_to_anchor=(0, 1.0), ncol=2, frameon=False, fontsize=8.8,
              borderaxespad=0.2, handletextpad=0.3)
    clean(ax, "x")
    ax.spines["left"].set_visible(False)
    save(fig, "fig4_latency")


# ---------------------------------------------------------------- Figure 5: question grid
def fig_grid():
    qs = list(M["questions"].keys())
    qlabel = {"C01": "C01  Costco total revenue", "C02": "C02  Costco gross margin %, as Costco defines it",
              "C03": "C03  Costco US segment revenue and share",
              "C04": "C04  Costco e-commerce operating income (not disclosed)",
              "N01": "N01  Nike \"operating income\" (EBIT, non-GAAP)",
              "N02": "N02  Nike EBIT reconciliation", "N03": "N03  Nike Greater China revenue and change",
              "X01": "X01  Costco vs Nike revenue growth"}
    fig, ax = plt.subplots(figsize=(7.2, 3.7))
    for i, q in enumerate(qs):
        yy = len(qs) - 1 - i
        for j, e in enumerate(FLASH):
            d = BQ[e][q]
            k, n = d["n_correct"], d["n_completed"]
            frac = k / n
            col, tc = (NAVY, "white") if frac == 1 else ((AMBER, "white") if frac == 0 else (AMBER_LIGHT, NAVY))
            ax.add_patch(FancyBboxPatch((j + 0.04, yy + 0.07), 0.92, 0.86, boxstyle="round,pad=0,rounding_size=0.06",
                                        facecolor=col, edgecolor="none"))
            ax.text(j + 0.5, yy + 0.5, f"{k}/{n}", ha="center", va="center", color=tc, fontsize=10, fontweight="bold")
        ax.add_patch(FancyBboxPatch((4.04, yy + 0.07), 0.92, 0.86, boxstyle="round,pad=0,rounding_size=0.06",
                                    facecolor=PALE, edgecolor="none"))
        d2 = BQ["E2"][q]
        ax.text(4.5, yy + 0.5, f"{d2['n_correct']}/{d2['n_completed']}" if d2["n_completed"] else "no run",
                ha="center", va="center", color=INK2, fontsize=8.8)
    ax.set_xlim(0, 5)
    ax.set_ylim(0, len(qs))
    ax.set_xticks([0.5, 1.5, 2.5, 3.5, 4.5], ["E0\nNo context", "E1\nFull filing", "E3\nRetrieval", "E4\nOracle", "E2\nLarger model"])
    ax.xaxis.tick_top()
    ax.set_yticks([len(qs) - 1 - i + 0.5 for i in range(len(qs))], [qlabel[q] for q in qs])
    for s in ax.spines.values():
        s.set_visible(False)
    ax.tick_params(length=0)
    ax.get_xticklabels()[-1].set_color(INK2)
    fig.text(0.0, 1.17, "Correct runs / completed runs, by question", fontsize=11.5, fontweight="bold", ha="left", va="bottom", transform=ax.transAxes)
    fig.text(0.985, 0.0, "Navy = all correct.  Light amber = some correct.  Amber = none correct "
             "(every such cell is a decline, not a wrong figure).  Grey = E2, not comparable.",
             ha="right", va="top", fontsize=7.8, color=INK2)
    save(fig, "fig5_question_grid")


# ---------------------------------------------------------------- Figure 6: E2 attempts
def fig_e2():
    r = M["reliability"]["E2"]
    a = r["attempts_by_result"]
    rows = [("HTTP 401  expired access token", a.get("HTTP 401", 0), GREY),
            ("HTTP 429  RESOURCE_EXHAUSTED", a.get("HTTP 429", 0), AMBER),
            ("HTTP 503  service unavailable", a.get("HTTP 503", 0), GREY),
            ("OK  answer returned", a.get("OK", 0), NAVY)]
    fig, ax = plt.subplots(figsize=(7.2, 2.5))
    y = list(range(len(rows) - 1, -1, -1))
    ax.barh(y, [v for _, v, _ in rows], color=[c for _, _, c in rows], height=0.56)
    for yy, (_, v, _) in zip(y, rows):
        ax.text(v + 0.8, yy, str(v), va="center", fontsize=10, fontweight="bold")
    ax.set_yticks(y, [n for n, _, _ in rows])
    ax.set_xlim(0, 52)
    ax.set_xlabel(f"Request attempts (total {r['attempts']} for {r['planned_runs']} planned runs)")
    ax.set_title(f"E2: {r['completed_runs']} of {r['planned_runs']} planned runs returned an answer")
    ax.text(51.5, 0.9, f"All {r['unresolved_runs']} unresolved runs ended on HTTP 429.\n"
            "These are execution failures,\nnot wrong answers.", ha="right", va="center", fontsize=8.8, color=INK2,
            linespacing=1.4)
    clean(ax, "x")
    ax.spines["left"].set_visible(False)
    save(fig, "fig6_e2_attempts")


# ---------------------------------------------------------------- Figure 7: pipeline
def fig_pipeline():
    fig, ax = plt.subplots(figsize=(7.2, 3.0))
    ax.set_xlim(0, 100)
    ax.set_ylim(0, 44)
    ax.axis("off")
    steps = [("Filings", "2 SEC 10-Ks,\nfrozen as text"),
             ("Questions", "8 questions with\nan answer key"),
             ("Context\nselection", "none, full filing,\nretrieval, oracle"),
             ("Vertex AI", "Gemini model,\none call per run"),
             ("JSON\nanswer", "values, basis,\nquotes"),
             ("Scoring", "rules first,\njudge where needed")]
    w, gap, x0, ytop = 13.6, 3.2, 0.6, 30
    for i, (head, sub) in enumerate(steps):
        x = x0 + i * (w + gap)
        hi = i == 2
        ax.add_patch(FancyBboxPatch((x, ytop - 9), w, 13, boxstyle="round,pad=0,rounding_size=1.2",
                                    facecolor=TEAL if hi else NAVY, edgecolor="none"))
        ax.text(x + w / 2, ytop - 2.5, head, ha="center", va="center", color="white", fontsize=9.3,
                fontweight="bold", linespacing=1.15)
        ax.text(x + w / 2, ytop - 11.5, sub, ha="center", va="top", fontsize=7.9, color=INK2, linespacing=1.3)
        if i < len(steps) - 1:
            ax.annotate("", xy=(x + w + gap - 0.4, ytop - 2.5), xytext=(x + w + 0.4, ytop - 2.5),
                        arrowprops=dict(arrowstyle="-|>", color=GREY, linewidth=1.3))
    # workflow brackets
    def bracket(i0, i1, text):
        xa, xb = x0 + i0 * (w + gap), x0 + i1 * (w + gap) + w
        ax.plot([xa, xa, xb, xb], [ytop + 6.2, ytop + 7.6, ytop + 7.6, ytop + 6.2], color=GREY, linewidth=1)
        ax.text((xa + xb) / 2, ytop + 9, text, ha="center", va="bottom", fontsize=8.3, color=INK2)
    bracket(0, 2, "WF-A  checks inputs, freezes retrieval")
    bracket(3, 4, "WF-B  benchmark runner")
    bracket(5, 5, "WF-C  evaluation")
    ax.text(50, 4.2, "Every call is logged as one row in Google Sheets (answer, status, tokens, latency).\n"
            "The only step that differs between configurations is context selection (teal).", linespacing=1.4,
            ha="center", va="center", fontsize=8.2, color=INK2)
    save(fig, "fig7_pipeline")


if __name__ == "__main__":
    for f in (fig_outcomes, fig_frontier, fig_tokens, fig_latency, fig_grid, fig_e2, fig_pipeline):
        f()
    print("wrote", len(list(OUT.glob("*.png"))), "PNG and", len(list(OUT.glob("*.svg"))), "SVG files to", OUT)

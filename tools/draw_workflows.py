#!/usr/bin/env python3
"""Draw the three n8n workflows from their exported JSON (node positions and connections).

These are diagrams rendered from the export, not screenshots of the n8n editor.
    python3 tools/draw_workflows.py   ->  docs/diagrams/WF-*.png
"""
import json
import os
import textwrap

import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
COLORS = {'httpRequest': '#0E8F7E', 'code': '#0B1F3A', 'googleSheets': '#2E7D32', 'set': '#C9822B', 'manualTrigger': '#7A1F3D',
          'splitInBatches': '#5B4B8A', 'wait': '#5B4B8A', 'filter': '#5B4B8A', 'convertToFile': '#555555'}
TITLES = {'WF-A-data-preparation.json': 'WF-A · Data preparation: verify frozen inputs, build and freeze retrieval contexts (E3)',
          'WF-B-benchmark-runner.json': 'WF-B · Benchmark runner: plan runs, call Vertex AI, save one row per call',
          'WF-C-evaluation-analysis.json': 'WF-C · Evaluation and analysis: score runs, judge narrative points, build summary and report'}


def draw(filename):
    wf = json.load(open(os.path.join(ROOT, 'workflows', filename), encoding='utf-8'))
    nodes = [n for n in wf['nodes'] if not n['type'].endswith('stickyNote')]
    pos = {n['name']: (n['position'][0], -n['position'][1]) for n in nodes}
    xs, ys = [p[0] for p in pos.values()], [p[1] for p in pos.values()]
    w = max(14, (max(xs) - min(xs)) / 115)
    h = max(4.2, (max(ys) - min(ys)) / 70 + 2.6)
    fig, ax = plt.subplots(figsize=(w, h), dpi=150)
    bw, bh = 150, 62
    for src, outs in wf['connections'].items():
        for out in outs['main']:
            for t in out or []:
                if src in pos and t['node'] in pos:
                    (x0, y0), (x1, y1) = pos[src], pos[t['node']]
                    ax.annotate('', xy=(x1 - bw / 2 if x1 > x0 else x1 + bw / 2, y1), xytext=(x0 + bw / 2 if x1 > x0 else x0 - bw / 2, y0),
                                arrowprops=dict(arrowstyle='-|>', color='#8A94A6', lw=1.0, shrinkA=0, shrinkB=0,
                                                connectionstyle='arc3,rad=0.0' if abs(y1 - y0) < 5 and x1 > x0 else 'arc3,rad=0.18'))
    for n in nodes:
        x, y = pos[n['name']]
        kind = n['type'].split('.')[-1]
        ax.add_patch(FancyBboxPatch((x - bw / 2, y - bh / 2), bw, bh, boxstyle='round,pad=2,rounding_size=9', fc='white',
                                    ec=COLORS.get(kind, '#555555'), lw=1.8, zorder=3))
        label = n['name'] if kind != 'manualTrigger' else 'Manual trigger'
        ax.text(x, y, '\n'.join(textwrap.wrap(label, 15)), ha='center', va='center', fontsize=6.6, color='#0B1F3A', zorder=4)
    ax.set_xlim(min(xs) - 130, max(xs) + 130)
    ax.set_ylim(min(ys) - 90, max(ys) + 110)
    ax.set_aspect('equal')
    ax.axis('off')
    ax.set_title(TITLES[filename], fontsize=11, color='#0B1F3A', loc='left', pad=6)
    legend = [('Code', 'code'), ('HTTP request (GitHub raw file or Vertex AI)', 'httpRequest'), ('Google Sheets', 'googleSheets'),
              ('Configuration', 'set'), ('Loop / wait / filter', 'wait')]
    for i, (name, kind) in enumerate(legend):
        ax.plot([], [], 's', color=COLORS[kind], label=name)
    ax.legend(loc='lower left', fontsize=7, frameon=False, ncol=5, bbox_to_anchor=(0, -0.06))
    fig.text(0.995, 0.01, f'Rendered from workflows/{filename} ({len(nodes)} nodes). Not an editor screenshot.', ha='right', fontsize=6.5, color='#6B7280')
    out = os.path.join(ROOT, 'docs', 'diagrams', filename.replace('.json', '.png'))
    fig.savefig(out, bbox_inches='tight', facecolor='white')
    plt.close(fig)
    print('wrote', os.path.relpath(out, ROOT))


if __name__ == '__main__':
    os.makedirs(os.path.join(ROOT, 'docs', 'diagrams'), exist_ok=True)
    for f in TITLES:
        draw(f)

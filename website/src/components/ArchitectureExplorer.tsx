'use client';

/* The pipeline as an architecture you can open. Ten boxes: the saved inputs, the three n8n workflows, the
 * two services they talk to (Vertex AI and the Google Sheets log), the rebuild script and what it
 * publishes. Click a box to open its real file in the inspector (prompt text, response format fields, node
 * lists, scoring rules, counts). Choose a step to see which hand-offs carry data: the connections light up
 * and, unless reduced motion is on, a packet travels along each hand-off in turn. The packet runs through a
 * step once; while the walkthrough plays it then moves on to the next step. Pause stops both, Replay runs the
 * current step again. The hand-offs of each step are also listed as text under the diagram.
 *
 * Connections are measured from the boxes with a ResizeObserver (after Magic UI "Animated Beam", MIT, as in
 * the earlier workflow diagram), so the same component draws the four-column layout and the one-column phone
 * layout. Hand-offs between a workflow and a service carry data-beam; links from the inputs carry data-edge. */

import { useInView } from 'motion/react';
import { type ReactNode, useCallback, useEffect, useId, useRef, useState } from 'react';
import { BrandMark, Icon } from '@/components/icons';
import { Chip } from '@/components/ds';
import { useReducedMotionPref } from '@/lib/hooks';

export type ArchNodeId = 'filings' | 'questions' | 'prompts' | 'WF-A' | 'WF-B' | 'WF-C' | 'vertex' | 'sheet' | 'rebuild' | 'outputs';
export interface ArchNode {
  id: ArchNodeId;
  kind: string;
  title: string;
  sub: string;
  /** For the three workflows: node count from the exported file. */
  count?: number;
  mark?: 'n8n' | 'googlecloud' | 'googlesheets';
  /** The inspector, rendered on the server from the real artifacts. */
  body: ReactNode;
}
export interface ArchEdge { id: string; from: ArchNodeId; to: ArchNodeId; label: string; beam?: boolean }
export interface ArchStep { title: string; workflow: string; text: string; nodes: string[]; edges: string[] }

const AREA: Record<ArchNodeId, string> = {
  filings: 'fil', questions: 'que', prompts: 'pro', 'WF-A': 'wfa', 'WF-B': 'wfb', 'WF-C': 'wfc', vertex: 'ver', sheet: 'she', rebuild: 'reb', outputs: 'out',
};
const HOP_MS = 1150;
const HOLD_MS = 1300;
const WIDE = 700;

interface Box { x: number; y: number; w: number; h: number }
const cx = (b: Box) => b.x + b.w / 2;
const cy = (b: Box) => b.y + b.h / 2;

/** A rounded orthogonal route through the given points. */
function orth(pts: [number, number][], r = 8): string {
  if (pts.length < 2) return '';
  let d = `M ${pts[0]![0]},${pts[0]![1]}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [px, py] = pts[i - 1]!;
    const [x, y] = pts[i]!;
    const [nx, ny] = pts[i + 1]!;
    const r1 = Math.min(r, Math.hypot(x - px, y - py) / 2, Math.hypot(nx - x, ny - y) / 2);
    const ax = x - Math.sign(x - px) * r1;
    const ay = y - Math.sign(y - py) * r1;
    const bx = x + Math.sign(nx - x) * r1;
    const by = y + Math.sign(ny - y) * r1;
    d += ` L ${ax},${ay} Q ${x},${y} ${bx},${by}`;
  }
  const [lx, ly] = pts[pts.length - 1]!;
  return `${d} L ${lx},${ly}`;
}

export function ArchitectureExplorer({ nodes, edges, steps, note }: { nodes: ArchNode[]; edges: ArchEdge[]; steps: ArchStep[]; note: ReactNode }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const stage = useRef<HTMLDivElement>(null);
  const els = useRef<Partial<Record<ArchNodeId, HTMLButtonElement | null>>>({});
  const inspector = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotionPref();
  const onScreen = useInView(stage, { margin: '-15% 0px -15% 0px' });
  const [step, setStep] = useState(0);
  const [auto, setAuto] = useState(true);
  const [paused, setPaused] = useState(false);
  const [run, setRun] = useState(0);
  const [hop, setHop] = useState(-1);
  const [sel, setSel] = useState<ArchNodeId>('filings');
  const [geo, setGeo] = useState<{ w: number; h: number; boxes: Partial<Record<ArchNodeId, Box>> }>({ w: 0, h: 0, boxes: {} });

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const measure = () => {
      const c = el.getBoundingClientRect();
      const boxes: Partial<Record<ArchNodeId, Box>> = {};
      for (const [id, n] of Object.entries(els.current)) {
        if (!n) continue;
        const r = n.getBoundingClientRect();
        boxes[id as ArchNodeId] = { x: r.left - c.left, y: r.top - c.top, w: r.width, h: r.height };
      }
      setGeo({ w: c.width, h: c.height, boxes });
    };
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const moving = !reduced && onScreen && !paused;
  const onDone = useCallback(() => {
    setHop(-1);
    if (auto) setStep((v) => (v + 1) % steps.length);
  }, [auto, steps.length]);

  const s = steps[step] ?? steps[0]!;
  const activeEdges = new Set(s.edges);
  const nodeActive = (id: ArchNodeId) => edges.some((e) => activeEdges.has(e.id) && (e.from === id || e.to === id));
  const selEdges = new Set(edges.filter((e) => e.from === sel || e.to === sel).map((e) => e.id));
  const wide = geo.w >= WIDE;
  const go = (i: number) => {
    setAuto(false);
    setPaused(false);
    setStep(i);
    setRun((v) => v + 1);
  };
  const replay = () => {
    setPaused(false);
    setRun((v) => v + 1);
  };
  const order = nodes.map((n) => n.id);
  const selIndex = order.indexOf(sel);
  const pick = (id: ArchNodeId, focusInspector = false) => {
    setSel(id);
    setAuto(false);
    // Side by side (80rem and up) the inspector is already in view; below that it sits under the diagram.
    if (focusInspector && !window.matchMedia('(min-width: 80rem)').matches) inspector.current?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'nearest' });
  };

  /* ---------------------------------------------------------------- routes */
  const B = geo.boxes;
  const upper = B.vertex && B['WF-A'] ? (B.vertex.y + B.vertex.h + B['WF-A'].y) / 2 : 0;
  const lower = B.sheet && B['WF-A'] ? (B['WF-A'].y + B['WF-A'].h + B.sheet.y) / 2 : 0;
  const pairOffset = (e: ArchEdge) => {
    const twin = edges.find((o) => o.from === e.to && o.to === e.from);
    if (!twin) return 0;
    return e.from.startsWith('WF') ? -6 : 6;
  };
  const activeOrder = edges.filter((e) => activeEdges.has(e.id) || selEdges.has(e.id)).map((e) => e.id);
  const routeOf = (e: ArchEdge, i: number): string => {
    const a = B[e.from];
    const b = B[e.to];
    if (!a || !b) return '';
    if (!wide) {
      // One column: each live connection gets its own rail in the left margin.
      const lane = 6 + Math.max(0, activeOrder.indexOf(e.id)) * 5;
      return orth([[a.x, cy(a) + (b.y > a.y ? 6 : -6)], [lane, cy(a) + (b.y > a.y ? 6 : -6)], [lane, cy(b)], [b.x, cy(b)]], 5);
    }
    const off = pairOffset(e);
    const wf = e.from.startsWith('WF') ? a : e.to.startsWith('WF') ? b : null;
    if (wf && (e.from === 'vertex' || e.to === 'vertex')) {
      const x = cx(wf) + off * 1.4;
      const [y1, y2] = e.from === 'vertex' ? [a.y + a.h, b.y] : [a.y, b.y + b.h];
      return `M ${x},${y1} L ${x},${y2}`;
    }
    if (wf && (e.from === 'sheet' || e.to === 'sheet')) {
      const x = cx(wf) + off * 1.4;
      const [y1, y2] = e.from === 'sheet' ? [a.y, b.y + b.h] : [a.y + a.h, b.y];
      return `M ${x},${y1} L ${x},${y2}`;
    }
    if (e.from === 'questions' && e.to === 'WF-A') return `M ${a.x + a.w},${cy(a)} L ${b.x},${cy(b)}`;
    if (e.from === 'filings' || e.from === 'questions') {
      const k = edges.filter((o) => o.from === e.from).indexOf(e);
      const tx = b.x + 14 + k * 7;
      const gy = upper + (e.from === 'filings' ? -6 : 6);
      const sx = a.x + a.w;
      return orth([[sx, cy(a) + (e.from === 'questions' ? -10 : 0)], [sx + 14 + i % 3, cy(a) + (e.from === 'questions' ? -10 : 0)], [sx + 14 + i % 3, gy], [tx, gy], [tx, b.y]]);
    }
    if (e.from === 'prompts') {
      const k = edges.filter((o) => o.from === e.from).indexOf(e);
      const tx = b.x + 14 + k * 7;
      const sx = a.x + a.w;
      return orth([[sx, cy(a)], [sx + 16, cy(a)], [sx + 16, lower], [tx, lower], [tx, b.y + b.h]]);
    }
    if (e.from === 'sheet' && e.to === 'rebuild') return `M ${cx(b)},${a.y + a.h} L ${cx(b)},${b.y}`;
    if (e.from === 'rebuild' && e.to === 'outputs') return `M ${a.x + a.w},${cy(a)} L ${b.x},${cy(b)}`;
    return `M ${cx(a)},${cy(a)} L ${cx(b)},${cy(b)}`;
  };
  const cur = nodes[selIndex] ?? nodes[0]!;
  const byId: Record<string, ArchEdge> = Object.fromEntries(edges.map((x) => [x.id, x]));
  const nameOf = (id: ArchNodeId) => nodes.find((n) => n.id === id)?.title ?? id;

  return (
    <div className="grid-12 gap-y-10" data-testid="workflow-flow" data-step={step + 1}>
      <div className="xl:col-span-8">
        <div className="arch-wrap">
          <div ref={stage} className="arch-stage relative" data-wide={wide}>
            <svg className="pointer-events-none absolute inset-0 z-0" width={geo.w} height={geo.h} viewBox={`0 0 ${geo.w || 1} ${geo.h || 1}`} fill="none" aria-hidden="true">
              <defs>
                <marker id={`${uid}-arrow`} viewBox="0 0 8 8" refX="6.5" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                  <path d="M1 1 L7 4 L1 7" fill="none" stroke="var(--signal-text)" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                </marker>
              </defs>
              {edges.map((e, i) => {
                const on = activeEdges.has(e.id);
                const picked = selEdges.has(e.id);
                const d = routeOf(e, i);
                const show = wide || on || picked;
                const attr = e.beam ? { 'data-beam': e.id } : { 'data-edge': e.id };
                return (
                  <g key={e.id} {...attr} data-active={on} data-selected={picked}>
                    <path
                      id={`${uid}-${e.id}`}
                      d={d}
                      className="arch-edge"
                      stroke={on ? 'var(--signal-text)' : picked ? 'var(--fg-soft)' : 'var(--line-strong)'}
                      strokeOpacity={show ? (on ? 0.95 : picked ? 0.8 : 0.55) : 0}
                      strokeWidth={on ? 1.6 : 1}
                      strokeDasharray={on || picked ? undefined : '2 4'}
                      markerEnd={on ? `url(#${uid}-arrow)` : undefined}
                    />
                  </g>
                );
              })}
              {!reduced && geo.w ? (
                <Packet key={`${step}-${run}`} uid={uid} order={s.edges} playing={moving} onHop={setHop} onDone={onDone} />
              ) : null}
            </svg>

            <ul className="arch-grid relative z-10" aria-label="Parts of the pipeline. Choose one to inspect it.">
              {nodes.map((n) => {
                const active = nodeActive(n.id);
                return (
                  <li key={n.id} style={{ gridArea: AREA[n.id] }} className="min-w-0">
                    <button
                      ref={(el) => {
                        els.current[n.id] = el;
                      }}
                      type="button"
                      className="arch-node"
                      data-node={n.id}
                      data-active={active}
                      aria-pressed={sel === n.id}
                      aria-controls="arch-inspector"
                      onClick={() => pick(n.id, true)}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className="label !text-[0.62rem]">{n.kind}</span>
                        {n.mark ? <BrandMark name={n.mark} size={15} decorative className="text-muted" /> : null}
                      </span>
                      <span className="mt-1.5 block font-display text-[1.05rem] leading-tight text-fg">{n.title}</span>
                      <span className="mt-1 block text-[0.74rem] leading-snug text-muted">{n.sub}</span>
                      {n.count != null ? <span className="fig mt-2 block text-[0.78rem] text-soft" data-testid={`flow-count-${n.id}`}>{n.count} nodes</span> : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        {/* a run, step by step */}
        <div className="mt-6 border-t border-rule pt-4">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Step of a run to trace">
            {steps.map((st, i) => (
              <button key={st.title} type="button" className="btn !min-h-10 !px-3 text-[0.85rem]" aria-pressed={i === step} onClick={() => go(i)}>
                <span className="fig opacity-75">{i + 1}</span> {st.title}
              </button>
            ))}
            {!reduced ? (
              <span className="ml-auto flex gap-1.5">
                <button
                  type="button"
                  className="btn !min-h-10 !px-3"
                  onClick={() => {
                    if (!auto) { setAuto(true); setPaused(false); setRun((v) => v + 1); } else setPaused((v) => !v);
                  }}
                  data-testid="flow-auto"
                  aria-label={auto && !paused ? 'Pause the walkthrough' : 'Play the walkthrough'}
                >
                  <Icon name={auto && !paused ? 'pause' : 'play'} size={15} />
                  <span className="hidden sm:inline">{auto && !paused ? 'Pause' : 'Play'}</span>
                </button>
                <button type="button" className="btn !min-h-10 !px-3" onClick={replay} data-testid="flow-replay" aria-label="Replay this step">
                  <Icon name="rotate-ccw" size={15} />
                  <span className="hidden sm:inline">Replay</span>
                </button>
              </span>
            ) : null}
          </div>
          <div className="mt-4 min-h-[9rem] sm:min-h-[7rem]" aria-live={auto && !paused ? 'off' : 'polite'} data-testid="flow-detail">
            <p className="fig text-[0.8rem] text-signal">Step {step + 1} of {steps.length} / {s.workflow}</p>
            <p className="mt-1 max-w-[46rem] text-fg">{s.text}</p>
            <p className="fig mt-3 min-h-[1.4rem] text-[0.78rem] text-soft" aria-hidden="true" data-testid="flow-moving">
              {hop >= 0 && byId[s.edges[hop] ?? ''] ? (
                <>
                  <span className="mr-2 inline-block h-2 w-2 rounded-full bg-[var(--color-accent)] align-middle" />
                  {nameOf(byId[s.edges[hop]!]!.from)} <span className="text-muted">&rarr;</span> {nameOf(byId[s.edges[hop]!]!.to)}: {byId[s.edges[hop]!]!.label}
                </>
              ) : null}
            </p>
            <details className="mt-2 text-[0.82rem]">
              <summary className="cursor-pointer text-muted">What moves in this step ({s.edges.length} hand-offs), as text</summary>
              <ol className="mt-2 grid gap-1 border-l border-rule pl-3 text-soft">
                {s.edges.map((id) => {
                  const e = byId[id];
                  return e ? <li key={id}>{nameOf(e.from)} &rarr; {nameOf(e.to)}: {e.label}</li> : null;
                })}
              </ol>
            </details>
            {s.nodes.length ? (
              <p className="mt-2 flex flex-wrap items-center gap-1.5 text-[0.75rem] text-muted">
                <span>Nodes in the workflow file:</span>
                {s.nodes.map((nm) => (
                  <span key={nm} className="fig border border-rule px-1.5 py-0.5 text-soft">{nm}</span>
                ))}
              </p>
            ) : null}
          </div>
          <p className="small mt-4 flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1.5"><svg width="22" height="6" aria-hidden="true"><line x1="0" y1="3" x2="22" y2="3" stroke="var(--line-strong)" strokeDasharray="2 4" /></svg>connection not used in this step</span>
            <span className="inline-flex items-center gap-1.5"><svg width="22" height="6" aria-hidden="true"><line x1="0" y1="3" x2="22" y2="3" stroke="var(--signal-text)" strokeWidth="1.6" /></svg>hand-off in this step (arrow shows the direction)</span>
          </p>
          <div className="small mt-3 flex flex-wrap items-center gap-x-3 gap-y-1"><Chip kind="illustration" /> {note}</div>
        </div>
      </div>

      {/* the inspector */}
      <aside className="xl:col-span-4" aria-label="Inspector">
        <div ref={inspector} id="arch-inspector" className="arch-inspector scroll-mt-32" data-testid="arch-inspector" data-inspect={cur.id}>
          <div className="flex items-start justify-between gap-3 border-b border-[var(--line-strong)] pb-3">
            <div className="min-w-0">
              <p className="label">{cur.kind} <span aria-hidden="true">/</span> {selIndex + 1} of {nodes.length}</p>
              <h3 className="display-s mt-2" data-testid="arch-title">{cur.title}</h3>
            </div>
            <div className="flex shrink-0 gap-1">
              <button type="button" className="btn !min-h-9 !px-2" onClick={() => pick(order[(selIndex - 1 + order.length) % order.length]!)} aria-label="Previous part">
                <Icon name="arrow-left" size={15} />
              </button>
              <button type="button" className="btn !min-h-9 !px-2" onClick={() => pick(order[(selIndex + 1) % order.length]!)} aria-label="Next part">
                <Icon name="arrow-right" size={15} />
              </button>
            </div>
          </div>
          <div key={cur.id} className="arch-body mt-4" aria-live="polite">{cur.body}</div>
        </div>
      </aside>
    </div>
  );
}

/** One packet that travels along each hand-off of a step in turn, drawn with requestAnimationFrame and moved
 *  through refs so the rest of the diagram does not re-render on every frame. */
function Packet({ uid, order, playing, onHop, onDone }: { uid: string; order: string[]; playing: boolean; onHop: (i: number) => void; onDone: () => void }) {
  const dot = useRef<SVGGElement>(null);
  const elapsed = useRef(0);
  const hopRef = useRef(-1);
  const done = useRef(false);

  useEffect(() => {
    if (!playing || done.current) return;
    let raf = 0;
    let prev = performance.now();
    const total = order.length * HOP_MS + HOLD_MS;
    const frame = (now: number) => {
      elapsed.current += now - prev;
      prev = now;
      const t = elapsed.current;
      const i = Math.floor(t / HOP_MS);
      const g = dot.current;
      if (i < order.length) {
        if (i !== hopRef.current) { hopRef.current = i; onHop(i); }
        const path = document.getElementById(`${uid}-${order[i]}`) as SVGPathElement | null;
        const len = path?.getTotalLength?.() ?? 0;
        if (g && path && len > 0) {
          const k = (t - i * HOP_MS) / HOP_MS;
          const eased = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
          const p = path.getPointAtLength(eased * len);
          g.setAttribute('transform', `translate(${p.x} ${p.y})`);
          g.style.opacity = k > 0.92 ? String((1 - k) / 0.08) : '1';
        } else if (g) g.style.opacity = '0';
      } else {
        if (g) g.style.opacity = '0';
        if (hopRef.current !== -1) { hopRef.current = -1; onHop(-1); }
      }
      if (t >= total) { done.current = true; onDone(); return; }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [playing, order, uid, onHop, onDone]);

  return (
    <g ref={dot} style={{ opacity: 0 }} data-testid="flow-packet">
      <circle r="9" fill="var(--color-accent)" fillOpacity="0.22" />
      <circle r="4.2" fill="var(--color-accent)" stroke="var(--surface)" strokeWidth="1.5" />
    </g>
  );
}

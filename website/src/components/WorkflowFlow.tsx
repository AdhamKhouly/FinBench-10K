'use client';

/* The connecting beams are adapted from Magic UI "Animated Beam"
 * (MIT License, Copyright (c) Magic UI, https://magicui.design/docs/components/animated-beam):
 * an SVG path measured between two elements with a ResizeObserver, stroked with a linear gradient
 * whose end points are animated with Motion so a pulse travels along the path.
 * Changes: one overlay draws every beam; beams run vertically between a card and a bar and carry a
 * direction (request, response, write, read); colours come from the site tokens; with reduced motion
 * the active beams are drawn solid with an arrowhead and nothing moves. */

import { motion, useInView } from 'motion/react';
import { useEffect, useId, useRef, useState } from 'react';
import { BrandMark, Icon } from '@/components/icons';
import { Provenance } from '@/components/ui';
import { useReducedMotionPref } from '@/lib/hooks';

export interface FlowWorkflow { id: string; name: string; nodeCount: number; http: number; code: number; sheets: number }
export type FlowEdge = { wf: string; service: 'vertex' | 'sheet'; dir: 'to' | 'from' | 'both' };
export interface FlowStep { title: string; text: string; nodes: string[]; edges: FlowEdge[]; workflow: string }

interface Line { key: string; x: number; y1: number; y2: number; active: boolean; down: boolean }

const LEDGER = '#63c79a';
const RULE = '#34302a';
const STEP_MS = 3600;

export function WorkflowFlow({ workflows, steps, vertexModels, sheetTabs }: { workflows: FlowWorkflow[]; steps: FlowStep[]; vertexModels: string[]; sheetTabs: string[] }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const box = useRef<HTMLDivElement>(null);
  const vertex = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const cards = useRef<Record<string, HTMLDivElement | null>>({});
  const reduced = useReducedMotionPref();
  const onScreen = useInView(box, { margin: '-15% 0px -15% 0px' });
  const [step, setStep] = useState(0);
  const [auto, setAuto] = useState(true);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [geo, setGeo] = useState<{ key: string; x: number; top: [number, number]; bottom: [number, number] }[]>([]);
  const s = steps[step] ?? steps[0];

  // Measure where each workflow card sits between the two service bars.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      const c = el.getBoundingClientRect();
      const v = vertex.current?.getBoundingClientRect();
      const sh = sheet.current?.getBoundingClientRect();
      if (!v || !sh) return;
      setSize({ w: c.width, h: c.height });
      setGeo(
        Object.entries(cards.current).flatMap(([key, card]) => {
          if (!card) return [];
          const r = card.getBoundingClientRect();
          return [{ key, x: r.left - c.left + r.width / 2, top: [v.bottom - c.top, r.top - c.top] as [number, number], bottom: [r.bottom - c.top, sh.top - c.top] as [number, number] }];
        }),
      );
    };
    const ro = new ResizeObserver(measure);
    ro.observe(el); // the observer reports once straight away, which takes the first measurement
    return () => ro.disconnect();
  }, []);

  // Step through the hand-offs on its own while the diagram is on screen, until the reader takes over.
  const playing = auto && !reduced && onScreen;
  useEffect(() => {
    if (!playing) return;
    const t = window.setTimeout(() => setStep((v) => (v + 1) % steps.length), STEP_MS);
    return () => window.clearTimeout(t);
  }, [playing, step, steps.length]);

  if (!s) return null;
  const lane = size.w < 520 ? 7 : 11;
  const lines: Line[] = geo.flatMap((g) => {
    const out: Line[] = [];
    for (const service of ['vertex', 'sheet'] as const) {
      const e = s.edges.find((x) => x.wf === g.key && x.service === service);
      const [a, b] = service === 'vertex' ? g.top : g.bottom;
      // "to" a service above the card runs upwards; "to" a service below runs downwards.
      const toDown = service === 'sheet';
      if (!e) out.push({ key: `${g.key}-${service}`, x: g.x, y1: a, y2: b, active: false, down: toDown });
      else if (e.dir === 'both') {
        out.push({ key: `${g.key}-${service}-to`, x: g.x - lane, y1: a, y2: b, active: true, down: toDown });
        out.push({ key: `${g.key}-${service}-from`, x: g.x + lane, y1: a, y2: b, active: true, down: !toDown });
      } else out.push({ key: `${g.key}-${service}`, x: g.x, y1: a, y2: b, active: true, down: e.dir === 'to' ? toDown : !toDown });
    }
    return out;
  });
  const wfActive = (id: string) => s.edges.some((e) => e.wf === id);
  const serviceActive = (k: 'vertex' | 'sheet') => s.edges.some((e) => e.service === k);
  const go = (i: number) => {
    setAuto(false);
    setStep(i);
  };

  return (
    <figure className="panel overflow-hidden" data-testid="workflow-flow" data-step={step + 1}>
      <div className="flow-canvas relative px-3 py-5 sm:px-8 sm:py-7">
        <Provenance kind="illustration" className="absolute right-3 top-3 z-10" />
        <div ref={box} className="relative mx-auto grid max-w-3xl gap-y-14 pt-6 sm:gap-y-16">
          {/* beams */}
          <svg className="pointer-events-none absolute left-0 top-0" width={size.w} height={size.h} viewBox={`0 0 ${size.w || 1} ${size.h || 1}`} fill="none" aria-hidden="true">
            <defs>
              <marker id={`${uid}-arrow`} viewBox="0 0 8 8" refX="6.4" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M1 1 L7 4 L1 7" fill="none" stroke={LEDGER} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
              </marker>
              {lines.filter((l) => l.active && !reduced).map((l) => {
                const len = Math.abs(l.y2 - l.y1);
                const tail = Math.max(18, len * 0.7);
                const [from, to] = l.down ? [l.y1, l.y2] : [l.y2, l.y1];
                const sign = l.down ? 1 : -1;
                return (
                  <motion.linearGradient
                    key={`${l.key}-${step}`}
                    id={`${uid}-${l.key}`}
                    gradientUnits="userSpaceOnUse"
                    x1={l.x}
                    x2={l.x}
                    initial={{ y1: from - sign * tail, y2: from }}
                    animate={{ y1: [from - sign * tail, to], y2: [from, to + sign * tail] }}
                    transition={{ duration: 1.5, ease: [0.3, 0, 0.3, 1], repeat: Infinity, repeatDelay: 0.25 }}
                  >
                    <stop stopColor={LEDGER} stopOpacity="0" />
                    <stop offset="70%" stopColor={LEDGER} />
                    <stop offset="100%" stopColor="#f3eee3" />
                    <stop offset="100%" stopColor={LEDGER} stopOpacity="0" />
                  </motion.linearGradient>
                );
              })}
            </defs>
            {lines.map((l) => {
              const d = l.down ? `M ${l.x},${l.y1 + 3} L ${l.x},${l.y2 - 4}` : `M ${l.x},${l.y2 - 3} L ${l.x},${l.y1 + 4}`;
              return (
                <g key={l.key} data-beam={l.key} data-active={l.active}>
                  <path d={d} stroke={l.active ? LEDGER : RULE} strokeOpacity={l.active ? (reduced ? 0.95 : 0.4) : 1} strokeWidth={l.active ? 1.5 : 1} strokeDasharray={l.active ? undefined : '2 5'} strokeLinecap="round" markerEnd={l.active ? `url(#${uid}-arrow)` : undefined} />
                  {l.active && !reduced ? <path d={d} stroke={`url(#${uid}-${l.key})`} strokeWidth="2.5" strokeLinecap="round" /> : null}
                </g>
              );
            })}
          </svg>

          {/* Vertex AI */}
          <div ref={vertex} className="flow-node relative flex flex-wrap items-center gap-x-4 gap-y-2 rounded-md border bg-ink-2 px-4 py-3" data-active={serviceActive('vertex')} data-node="vertex">
            <span className="flex items-center gap-2.5 text-paper">
              <BrandMark name="googlecloud" size={22} />
              <span>
                <span className="block font-display text-xl leading-tight">Vertex AI</span>
                <span className="block text-xs text-muted">Google Cloud model service, called over HTTP</span>
              </span>
            </span>
            <ul className="ml-auto flex flex-wrap gap-1.5 text-xs text-soft" aria-label="Nodes that call Vertex AI">
              {vertexModels.map((m) => (
                <li key={m} className="rounded-full border border-rule px-2 py-0.5">{m}</li>
              ))}
            </ul>
            <BeamBorder on={serviceActive('vertex')} />
          </div>

          {/* the three workflows */}
          <ol className="grid grid-cols-3 gap-2 sm:gap-5" aria-label="The three n8n workflows, in the order they are run">
            {workflows.map((w) => (
              <li key={w.id}>
                <div
                  ref={(el) => {
                    cards.current[w.id] = el;
                  }}
                  className="flow-node relative h-full rounded-md border bg-ink-2 px-2.5 py-3 sm:px-4"
                  data-active={wfActive(w.id)}
                  data-node={w.id}
                >
                  <p className="flex items-center gap-1.5 text-ledger">
                    <BrandMark name="n8n" size={18} decorative />
                    <span className="fig text-sm">{w.id}</span>
                  </p>
                  <p className="mt-1 font-display text-[1.02rem] leading-tight text-paper sm:text-xl">{w.name}</p>
                  <p className="fig mt-2 text-sm text-paper" data-testid={`flow-count-${w.id}`}>{w.nodeCount} nodes</p>
                  <p className="mt-0.5 hidden text-xs text-muted sm:block">{w.http} HTTP, {w.code} code, {w.sheets} spreadsheet</p>
                  <BeamBorder on={wfActive(w.id)} />
                </div>
              </li>
            ))}
          </ol>

          {/* Google Sheets */}
          <div ref={sheet} className="flow-node relative flex flex-wrap items-center gap-x-4 gap-y-2 rounded-md border bg-ink-2 px-4 py-3" data-active={serviceActive('sheet')} data-node="sheet">
            <span className="flex items-center gap-2.5 text-paper">
              <BrandMark name="googlesheets" size={22} />
              <span>
                <span className="block font-display text-xl leading-tight">Google Sheets log</span>
                <span className="block text-xs text-muted">Where one workflow hands work to the next; one row per model call</span>
              </span>
            </span>
            <ul className="ml-auto flex flex-wrap gap-1.5 text-xs text-soft" aria-label="What the workflows save to the sheet">
              {sheetTabs.map((t) => (
                <li key={t} className="rounded-full border border-rule px-2 py-0.5">{t}</li>
              ))}
            </ul>
            <BeamBorder on={serviceActive('sheet')} />
          </div>
        </div>
      </div>

      {/* what is happening, in plain words */}
      <figcaption className="border-t border-rule px-4 py-4 sm:px-6">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Hand-off to show">
          {steps.map((st, i) => (
            <button key={st.title} type="button" className="btn !min-h-10 !px-3 text-[0.85rem]" aria-pressed={i === step} onClick={() => go(i)}>
              <span className="fig opacity-75">{i + 1}</span> {st.title}
            </button>
          ))}
          {!reduced ? (
            <button type="button" className="btn ml-auto !min-h-10 !px-3" onClick={() => setAuto((v) => !v)} data-testid="flow-auto" aria-label={auto ? 'Pause the walkthrough' : 'Play the walkthrough'}>
              <Icon name={auto ? 'pause' : 'play'} size={15} />
              <span className="hidden sm:inline">{auto ? 'Pause' : 'Play'}</span>
            </button>
          ) : null}
        </div>
        <div className="mt-4 min-h-[9.5rem] sm:min-h-[7rem]" aria-live={auto ? 'off' : 'polite'} data-testid="flow-detail">
          <p className="fig text-sm text-ledger">Step {step + 1} of {steps.length} / {s.workflow}</p>
          <p className="mt-1 max-w-3xl text-paper">{s.text}</p>
          {s.nodes.length ? (
            <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-muted">
              <span>Nodes in the workflow file:</span>
              {s.nodes.map((n) => (
                <span key={n} className="fig rounded-sm bg-ink-3 px-1.5 py-0.5 text-soft">{n}</span>
              ))}
            </p>
          ) : null}
        </div>
        <p className="mt-3 text-sm text-muted">
          Node counts and node names are read from the exported workflow files. The layout and the moving beams are drawn for this page and are not a
          screenshot of the n8n editor. n8n, Google Cloud and Google Sheets are trademarks of their owners, shown only to name the tools.
        </p>
      </figcaption>
    </figure>
  );
}

/** A light that travels round the border of the active node. Adapted from Magic UI "Border Beam" (MIT), as CSS. */
function BeamBorder({ on }: { on: boolean }) {
  return on ? (
    <span className="border-beam" aria-hidden="true">
      <span />
    </span>
  ) : null;
}

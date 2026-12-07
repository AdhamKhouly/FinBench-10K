'use client';

/* Cosine similarity in two dimensions. Vector A is fixed; the visitor turns vector B with the slider (keyboard
 * friendly) or by dragging its tip, and the cosine of the angle updates live. The vectors are an illustration:
 * real embeddings have 768 numbers, but the idea (smaller angle = higher score) is the same. */

import { type PointerEvent, useRef, useState } from 'react';
import { Chip } from '@/components/ds';

const SIZE = 260;
const C = SIZE / 2;
const R = 105;

export function CosineDemo() {
  const [deg, setDeg] = useState(35);
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef(false);
  const rad = (deg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const bx = C + R * Math.cos(-rad);
  const by = C + R * Math.sin(-rad);
  const word = cos > 0.9 ? 'very similar' : cos > 0.6 ? 'fairly similar' : cos > 0.2 ? 'loosely related' : cos > -0.2 ? 'unrelated' : 'opposite';

  const fromPointer = (e: PointerEvent<SVGSVGElement>) => {
    const box = svg.current?.getBoundingClientRect();
    if (!box) return;
    const x = ((e.clientX - box.left) / box.width) * SIZE - C;
    const y = C - ((e.clientY - box.top) / box.height) * SIZE;
    const a = Math.round((Math.atan2(y, x) * 180) / Math.PI);
    setDeg(Math.max(0, Math.min(180, a < -90 ? 180 : a < 0 ? 0 : a)));
  };

  // arc showing the angle
  const arcR = 34;
  const arc = `M ${C + arcR} ${C} A ${arcR} ${arcR} 0 0 0 ${C + arcR * Math.cos(-rad)} ${C + arcR * Math.sin(-rad)}`;

  return (
    <div className="grid gap-8 md:grid-cols-[auto_minmax(0,1fr)] md:items-center" data-testid="cosine-demo" data-cos={cos.toFixed(2)}>
      <svg
        ref={svg}
        viewBox={`0 0 ${SIZE} ${SIZE / 2 + 30}`}
        className="mx-auto w-full max-w-[22rem] touch-none select-none"
        role="img"
        aria-label={`Two arrows ${deg} degrees apart. Cosine similarity ${cos.toFixed(2)}.`}
        onPointerDown={(e) => { drag.current = true; (e.target as Element).setPointerCapture?.(e.pointerId); fromPointer(e); }}
        onPointerMove={(e) => { if (drag.current) fromPointer(e); }}
        onPointerUp={() => { drag.current = false; }}
      >
        <g transform={`translate(0 ${-C + SIZE / 2 + 10})`}>
          <line x1={C - R - 10} y1={C} x2={C + R + 10} y2={C} stroke="var(--line)" />
          <path d={arc} fill="none" stroke="var(--signal-text)" strokeWidth="1.5" />
          <line x1={C} y1={C} x2={C + R} y2={C} stroke="var(--fg)" strokeWidth="3" markerEnd="url(#cos-head)" />
          <line x1={C} y1={C} x2={bx} y2={by} stroke="var(--signal-text)" strokeWidth="3" markerEnd="url(#cos-head-b)" />
          <circle cx={bx} cy={by} r="9" fill="var(--signal-text)" opacity="0.25" className="cursor-grab" />
          <text x={C + R + 4} y={C + 18} fontSize="11" fill="var(--fg-muted)" textAnchor="end">question</text>
          <text x={bx + (deg > 90 ? -6 : 6)} y={by - 8} fontSize="11" fill="var(--signal-text)" textAnchor={deg > 90 ? 'end' : 'start'}>passage</text>
          <text x={C + arcR + 6} y={C - 8} fontSize="11" fill="var(--signal-text)">{deg}°</text>
        </g>
        <defs>
          <marker id="cos-head" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="var(--fg)" /></marker>
          <marker id="cos-head-b" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="var(--signal-text)" /></marker>
        </defs>
      </svg>

      <div className="min-w-0">
        <label htmlFor="cos-angle" className="label">Angle between the two arrows: <span className="fig normal-case tracking-normal text-fg">{deg}°</span></label>
        <input id="cos-angle" type="range" min={0} max={180} step={1} value={deg} onChange={(e) => setDeg(Number(e.target.value))} className="mt-3 w-full accent-[var(--signal-text)]" data-testid="cosine-angle" />
        <p className="mt-5 flex flex-wrap items-baseline gap-x-3">
          <span className="text-muted">Cosine similarity</span>
          <output htmlFor="cos-angle" className="numeral numeral-l text-signal" data-testid="cosine-value" aria-live="polite">{cos.toFixed(2)}</output>
          <span className="text-soft">{word}</span>
        </p>
        <ul className="mt-4 grid gap-1.5 text-[0.9rem] text-soft">
          <li>0° (same direction): <span className="fig text-fg">1.00</span>, the closest possible meaning.</li>
          <li>90° (at right angles): <span className="fig text-fg">0.00</span>, unrelated.</li>
          <li>Smaller angle, higher score. A high score means &ldquo;looks related&rdquo;, not &ldquo;contains the right answer&rdquo;.</li>
        </ul>
        <p className="caption !max-w-none mt-4"><Chip kind="illustration" className="mr-2" />Two arrows with two numbers each, so we can draw them. A real embedding has 768 numbers, so it can&rsquo;t be drawn, but the score is worked out the same way. Drag the blue arrow or use the slider.</p>
      </div>
    </div>
  );
}

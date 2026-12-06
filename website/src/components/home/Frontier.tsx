'use client';

import { useState } from 'react';

export interface FrontierPoint {
  id: string;
  name: string;
  /** Estimated cost per call in US dollars, and accuracy as a share. */
  cost: number;
  accuracy: number;
  costLabel: string;
  accuracyLabel: string;
  detail: string[];
  /** Drawn hollow: a bound, not something that could be deployed. */
  bound?: boolean;
}

const W = 640;
const H = 400;
const M = { l: 54, r: 28, t: 26, b: 46 };

/** Accuracy against estimated cost per call for the four comparable experiments. Points can be hovered,
 *  focused or tapped; the same figures are in the table underneath. E2 is not on the chart. */
export function Frontier({ points, xMax, xTicks, table }: { points: FrontierPoint[]; xMax: number; xTicks: { v: number; label: string }[]; table: React.ReactNode }) {
  const [on, setOn] = useState<string | null>(null);
  const x = (c: number) => M.l + (c / xMax) * (W - M.l - M.r);
  const y = (a: number) => H - M.b - a * (H - M.t - M.b);
  const line = points.filter((p) => !p.bound).sort((a, b) => a.cost - b.cost);
  const cur = points.find((p) => p.id === on);
  return (
    <div data-testid="frontier">
      <div className="relative" onPointerLeave={() => setOn(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-labelledby="fr-t fr-d">
          <title id="fr-t">Accuracy against estimated cost per call</title>
          <desc id="fr-d">{points.map((p) => `${p.id} ${p.name}: ${p.accuracyLabel} at ${p.costLabel} per call.`).join(' ')}</desc>
          {[0, 0.25, 0.5, 0.75, 1].map((a) => (
            <g key={a}>
              <line x1={M.l} x2={W - M.r} y1={y(a)} y2={y(a)} stroke="var(--line)" strokeWidth={a === 0 ? 0 : 1} strokeDasharray={a === 1 ? undefined : '2 4'} />
              <text x={M.l - 10} y={y(a) + 4} textAnchor="end" className="fill-[var(--fg-muted)] text-[11px] [font-family:var(--font-mono)]">{a * 100}%</text>
            </g>
          ))}
          <line x1={M.l} x2={W - M.r} y1={y(0)} y2={y(0)} stroke="var(--line-strong)" strokeWidth="1" />
          {xTicks.map((t) => (
            <g key={t.v}>
              <line x1={x(t.v)} x2={x(t.v)} y1={y(0)} y2={y(0) + 5} stroke="var(--line-strong)" strokeWidth="1" />
              <text x={x(t.v)} y={y(0) + 19} textAnchor="middle" className="fill-[var(--fg-muted)] text-[11px] [font-family:var(--font-mono)]">{t.label}</text>
            </g>
          ))}
          <text x={W - M.r} y={H - 6} textAnchor="end" className="fill-[var(--fg-muted)] text-[11px] [font-family:var(--font-sans)]">estimated cost per call</text>
          <text x={M.l} y={12} className="fill-[var(--fg-muted)] text-[11px] [font-family:var(--font-sans)]">accuracy</text>
          <polyline points={line.map((p) => `${x(p.cost)},${y(p.accuracy)}`).join(' ')} fill="none" stroke="var(--fg)" strokeWidth="1.25" />
          {points.map((p) => {
            const active = on === p.id;
            const right = x(p.cost) > W * 0.7;
            return (
              <g key={p.id}>
                {active ? <line x1={x(p.cost)} x2={x(p.cost)} y1={y(p.accuracy)} y2={y(0)} stroke="var(--fg)" strokeWidth="1" strokeDasharray="2 3" /> : null}
                <circle cx={x(p.cost)} cy={y(p.accuracy)} r={active ? 8 : 6} fill={p.bound ? 'var(--surface)' : active ? '#f2a531' : 'var(--fg)'} stroke={p.bound ? 'var(--fg)' : active ? 'var(--fg)' : 'none'} strokeWidth="1.5" style={{ transition: 'r 0.2s' }} />
                <text x={x(p.cost) + (right ? -13 : 13)} y={y(p.accuracy) + (p.bound ? -9 : 15)} textAnchor={right ? 'end' : 'start'} className="fill-[var(--fg)] text-[12.5px] font-medium [font-family:var(--font-sans)]">
                  <tspan className="fill-[var(--fg-muted)] [font-family:var(--font-mono)]">{p.id} </tspan>{p.name}
                </text>
              </g>
            );
          })}
        </svg>
        {/* hit targets over the points */}
        {points.map((p) => (
          <button
            key={p.id}
            type="button"
            data-point={p.id}
            aria-label={`${p.id} ${p.name}: ${p.accuracyLabel} accuracy at ${p.costLabel} per call`}
            aria-describedby={on === p.id ? 'fr-tip' : undefined}
            className="absolute h-11 w-11 -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{ left: `${(x(p.cost) / W) * 100}%`, top: `${(y(p.accuracy) / H) * 100}%` }}
            onPointerEnter={() => setOn(p.id)}
            onFocus={() => setOn(p.id)}
            onBlur={() => setOn(null)}
            onClick={() => setOn(p.id)}
          />
        ))}
        {cur ? (
          <div
            id="fr-tip"
            role="tooltip"
            data-testid="frontier-tip"
            className="pointer-events-none absolute z-10 w-56 border border-[var(--line-strong)] bg-[var(--sheet)] p-3 text-[0.8rem] leading-snug text-paper-ink shadow-[0_14px_30px_-16px_rgb(20_17_15/0.6)]"
            style={{
              left: `${(x(cur.cost) / W) * 100}%`,
              top: `${(y(cur.accuracy) / H) * 100}%`,
              transform: `translate(${x(cur.cost) > W * 0.55 ? 'calc(-100% - 1rem)' : '1rem'}, ${cur.accuracy > 0.6 ? '1rem' : 'calc(-100% - 1rem)'})`,
            }}
          >
            <p className="font-medium"><span className="fig mr-1.5 text-paper-ink/70">{cur.id}</span>{cur.name}</p>
            <p className="fig mt-1.5 text-[0.95rem]">{cur.accuracyLabel} <span className="text-paper-ink/60">at</span> {cur.costLabel}</p>
            <ul className="mt-1.5 space-y-0.5 text-paper-ink/75">
              {cur.detail.map((d) => <li key={d}>{d}</li>)}
            </ul>
          </div>
        ) : null}
      </div>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-soft">Show as table</summary>
        <div className="mt-3 overflow-x-auto">{table}</div>
      </details>
    </div>
  );
}

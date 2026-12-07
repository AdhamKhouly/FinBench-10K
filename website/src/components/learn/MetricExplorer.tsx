'use client';

/* The four comparable set-ups side by side on one measure at a time. Each measure is explained in plain words
 * before the bars. All values are measured (metrics.json, passed in from the server). */

import { useState } from 'react';
import { Chip } from '@/components/ds';

export interface MetricRow { id: string; name: string; values: Record<string, number> }
export interface MetricDef { key: string; label: string; explain: string; format: 'pct' | 'int' | 'sec' | 'usd'; better: 'high' | 'low' }

const fmt = (v: number, f: MetricDef['format']) =>
  f === 'pct' ? `${(v * 100).toFixed(1)}%` : f === 'int' ? new Intl.NumberFormat('en-US').format(Math.round(v)) : f === 'sec' ? `${(v / 1000).toFixed(1)} s` : `$${v.toFixed(4)}`;

export function MetricExplorer({ rows, defs }: { rows: MetricRow[]; defs: MetricDef[] }) {
  const [k, setK] = useState(defs[0]!.key);
  const d = defs.find((x) => x.key === k)!;
  const max = Math.max(...rows.map((r) => r.values[k] ?? 0));
  return (
    <div data-testid="metric-explorer" data-metric={k}>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Choose a measure">
        {defs.map((x) => (
          <button key={x.key} type="button" aria-pressed={x.key === k} onClick={() => setK(x.key)} data-testid={`metric-${x.key}`}
            className={`rounded-[4px] border px-3 py-1.5 text-[0.82rem] ${x.key === k ? 'border-[var(--signal-text)] bg-[color-mix(in_srgb,var(--color-accent)_14%,transparent)] text-fg' : 'border-rule text-soft hover:border-[var(--line-strong)]'}`}>
            {x.label}
          </button>
        ))}
      </div>
      <p className="mt-4 max-w-[46rem] text-soft" aria-live="polite">{d.explain} <span className="text-fg">{d.better === 'high' ? 'Higher is better.' : 'Lower is better.'}</span></p>
      <ul className="mt-5 grid gap-3">
        {rows.map((r) => {
          const val = r.values[k] ?? 0;
          return (
            <li key={r.id} className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)] items-center gap-3 sm:grid-cols-[14rem_minmax(0,1fr)]">
              <span className="text-[0.85rem]"><b className="fig font-medium">{r.id}</b> <span className="text-soft">{r.name}</span></span>
              <span className="flex items-center gap-2">
                <span className="h-4 bg-[var(--signal-text)]" style={{ width: `${max ? Math.max(1, (val / max) * 82) : 0}%` }} aria-hidden="true" />
                <span className="fig text-[0.85rem]">{fmt(val, d.format)}</span>
              </span>
            </li>
          );
        })}
      </ul>
      <p className="caption !max-w-none mt-3">Gemini 3.8 Flash, all completed tests of each set-up. The larger model (E2) is left out: one answer is not enough to compare. <Chip kind="measured" className="ml-1" /></p>
    </div>
  );
}

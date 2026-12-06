import type { ReactNode } from 'react';
import { Provenance } from '@/components/ui';

export interface BarRow {
  key: string;
  label: ReactNode;
  /** Bar length as a share of the track, 0 to 1. null draws no bar. */
  share: number | null;
  /** Optional second mark on the same scale (for example p90). */
  mark?: number | null;
  display: ReactNode;
  tone?: 'ledger' | 'paper' | 'amber' | 'muted';
  /** Replaces the bar with a hatched "not comparable" placeholder. */
  placeholder?: string;
}

const FILL: Record<string, string> = { ledger: '#63c79a', paper: '#f3eee3', amber: '#f2a531', muted: '#9c9486' };

export function ChartFrame({ id, title, note, children, table }: { id: string; title: string; note?: ReactNode; children: ReactNode; table?: ReactNode }) {
  return (
    <figure className="panel p-4 sm:p-5" aria-labelledby={`${id}-t`} data-chart={id}>
      <figcaption className="flex flex-wrap items-start justify-between gap-2">
        <h3 id={`${id}-t`} className="font-sans text-base font-medium tracking-normal text-paper">{title}</h3>
        <Provenance kind="measured" />
      </figcaption>
      <div className="mt-4">{children}</div>
      {note ? <p className="mt-3 text-sm text-muted">{note}</p> : null}
      {table ? (
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer text-soft">Show as table</summary>
          <div className="mt-2 overflow-x-auto">{table}</div>
        </details>
      ) : null}
    </figure>
  );
}

export function BarRows({ rows, label }: { rows: BarRow[]; label: string }) {
  return (
    <ul className="grid gap-2.5" aria-label={label}>
      {rows.map((r) => (
        <li key={r.key} className="grid grid-cols-[minmax(4.6rem,auto)_1fr] items-center gap-x-3 gap-y-0.5 sm:grid-cols-[9.5rem_1fr_auto]" data-row={r.key}>
          <span className="text-sm text-soft">{r.label}</span>
          {r.placeholder ? (
            <span className="hatch col-span-1 flex min-h-7 items-center rounded-sm border border-rule px-2 text-xs text-soft sm:col-span-2" data-placeholder>
              {r.placeholder}
            </span>
          ) : (
            <>
              <svg width="100%" height="18" aria-hidden="true" className="col-start-2 block">
                <rect x="0" y="2" width="100%" height="14" rx="2" fill="#1f1c19" />
                {r.share != null ? <rect x="0" y="2" width={`${Math.max(0.6, r.share * 100)}%`} height="14" rx="2" fill={FILL[r.tone ?? 'ledger']} className="bar-grow" /> : null}
                {r.mark != null ? <rect x={`${Math.min(99.4, r.mark * 100)}%`} y="0" width="2.5" height="18" fill="#f2a531" /> : null}
              </svg>
              <span className="fig col-start-2 text-sm text-paper sm:col-start-3 sm:min-w-[9rem] sm:text-right">{r.display}</span>
            </>
          )}
        </li>
      ))}
    </ul>
  );
}

export function DataTable({ caption, head, rows }: { caption: string; head: string[]; rows: (string | number)[][] }) {
  return (
    <table className="w-full min-w-[24rem] border-collapse text-sm">
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr className="border-b border-rule text-left text-muted">
          {head.map((h, i) => (
            <th key={h} scope="col" className={`py-1.5 pr-3 font-normal ${i ? 'text-right' : ''}`}>{h}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={String(r[0])} className="border-b border-rule/50">
            {r.map((c, i) =>
              i === 0 ? (
                <th key={i} scope="row" className="py-1.5 pr-3 text-left font-normal text-soft">{c}</th>
              ) : (
                <td key={i} className="fig py-1.5 pr-3 text-right text-paper">{c}</td>
              ),
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

import type { CSSProperties, ReactNode } from 'react';
import { Chip } from '@/components/ds';

/* Hand-built charts for the results page. Bars and marks are SVG rects scaled with CSS transforms, so a
 * change of filter animates (and does not with reduced motion). Every row is focusable and shows a tooltip on
 * hover or focus; its aria-label carries the same figures, and every chart has a table fallback. Colours
 * come from the surface tokens, so the same chart reads on paper and at night. */

export interface BarRow {
  key: string;
  label: ReactNode;
  /** Plain-text name for the aria-label. */
  name?: string;
  /** Bar length as a share of the track, 0 to 1. null draws no bar. */
  share: number | null;
  /** Optional second mark on the same scale (for example p90). */
  mark?: number | null;
  display: ReactNode;
  /** Text read out and shown in the tooltip. */
  tip?: string;
  tone?: 'ink' | 'good' | 'bad' | 'signal' | 'muted';
  /** Replaces the bar with a hatched "not comparable" placeholder. */
  placeholder?: string;
}

const FILL: Record<string, string> = { ink: 'var(--fg)', good: 'var(--good-fill)', bad: 'var(--bad-fill)', signal: 'var(--color-amber)', muted: 'var(--fg-muted)' };

export function ChartFrame({ id, title, note, children, table, kind = 'measured', className = '' }: { id: string; title: ReactNode; note?: ReactNode; children: ReactNode; table?: ReactNode; kind?: 'measured' | 'illustration'; className?: string }) {
  return (
    <figure className={`chart ${className}`} aria-labelledby={`${id}-t`} data-chart={id}>
      <figcaption className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 border-t border-[var(--line-strong)] pt-3">
        <h3 id={`${id}-t`} className="max-w-[40ch] font-sans text-[0.95rem] font-medium leading-snug tracking-normal">{title}</h3>
        <Chip kind={kind} />
      </figcaption>
      <div className="mt-5">{children}</div>
      {note ? <p className="small mt-4 max-w-[42rem]">{note}</p> : null}
      {table ? (
        <details className="chart-table mt-3 text-[0.85rem]">
          <summary className="cursor-pointer text-soft">Show as table</summary>
          <div className="mt-3 overflow-x-auto">{table}</div>
        </details>
      ) : null}
    </figure>
  );
}

function Tip({ children, at }: { children: ReactNode; at?: number }) {
  return (
    <span role="tooltip" className="chart-tip" style={{ '--at': `${Math.min(88, Math.max(8, (at ?? 0.5) * 100))}%` } as CSSProperties}>
      {children}
    </span>
  );
}

/** One bar per row: label, bar, figure. An optional second mark on the same scale. */
export function BarRows({ rows, label, labelWidth = '9.5rem' }: { rows: BarRow[]; label: string; labelWidth?: string }) {
  return (
    <ul className="grid gap-1" aria-label={label} style={{ '--lw': labelWidth } as CSSProperties}>
      {rows.map((r) => (
        <li key={r.key} className="chart-row" data-row={r.key} tabIndex={r.placeholder ? undefined : 0} aria-label={r.placeholder ? undefined : `${r.name ?? r.key}: ${r.tip ?? ''}`}>
          <span className="chart-label">{r.label}</span>
          {r.placeholder ? (
            <span className="chart-ph hatch flex min-h-7 items-center border border-rule px-2 text-[0.78rem] text-soft" data-placeholder>
              {r.placeholder}
            </span>
          ) : (
            <>
              <svg className="chart-track" height="22" aria-hidden="true">
                <rect x="0" y="10" width="100%" height="2" fill="var(--line)" />
                {r.share != null ? <rect x="0" y="3" width="100%" height="16" fill={FILL[r.tone ?? 'ink']} className="chart-bar" style={{ transform: `scaleX(${Math.max(0.004, r.share)})` }} /> : null}
                {r.mark != null ? <rect x="0" y="0" width="2.5" height="22" fill="var(--color-amber)" className="chart-mark" style={{ transform: `translateX(min(calc(${r.mark * 100}% - 2.5px), calc(100% - 2.5px)))` }} /> : null}
              </svg>
              <span className="chart-value fig">{r.display}</span>
              {r.tip ? <Tip at={r.share ?? 0}>{r.tip}</Tip> : null}
            </>
          )}
        </li>
      ))}
    </ul>
  );
}

export interface Segment { key: string; value: number; tone: 'ink' | 'good' | 'bad' | 'signal' | 'muted' | 'hatch' | 'line'; label: string }
export interface StackRow { key: string; label: ReactNode; name: string; segments: Segment[]; total: number; display: ReactNode; tip: string }

/** Stacked bars: each row splits into parts (for example quotes all verbatim / one not found / no quote). */
export function StackRows({ rows, label, max, labelWidth = '9.5rem', rowAttr = 'data-row' }: { rows: StackRow[]; label: string; max?: number; labelWidth?: string; rowAttr?: string }) {
  const scale = max ?? Math.max(1, ...rows.map((r) => r.total));
  return (
    <ul className="grid gap-1" aria-label={label} style={{ '--lw': labelWidth } as CSSProperties}>
      {rows.map((r) => {
        let x = 0;
        return (
          <li key={r.key} className="chart-row" {...{ [rowAttr]: r.key }} tabIndex={0} aria-label={`${r.name}: ${r.tip}`}>
            <span className="chart-label">{r.label}</span>
            <svg className="chart-track" height="22" aria-hidden="true">
              <rect x="0" y="10" width="100%" height="2" fill="var(--line)" />
              {r.segments.map((s) => {
                const from = x / scale;
                x += s.value;
                const w = s.value / scale;
                return (
                  <rect
                    key={s.key}
                    x="0"
                    y="3"
                    width="100%"
                    height="16"
                    fill={s.tone === 'hatch' ? 'url(#chart-hatch)' : s.tone === 'line' ? 'var(--line-strong)' : FILL[s.tone]}
                    className="chart-seg"
                    data-seg={s.key}
                    style={{ transform: `translateX(${from * 100}%) scaleX(${Math.max(0, w)})` }}
                  />
                );
              })}
            </svg>
            <span className="chart-value fig">{r.display}</span>
            <Tip at={r.total / scale}>{r.tip}</Tip>
          </li>
        );
      })}
    </ul>
  );
}

/** A dot for one value and a ring for a second on the same scale, joined by a line (for example cost with
 *  and without caching). */
export function Dumbbell({ rows, label, max, labelWidth = '9.5rem' }: { rows: { key: string; label: ReactNode; name: string; a: number | null; b: number | null; display: ReactNode; tip: string }[]; label: string; max: number; labelWidth?: string }) {
  return (
    <ul className="grid gap-1" aria-label={label} style={{ '--lw': labelWidth } as CSSProperties}>
      {rows.map((r) => {
        const a = r.a == null ? null : Math.min(1, r.a / max);
        const b = r.b == null ? null : Math.min(1, r.b / max);
        return (
          <li key={r.key} className="chart-row" data-row={r.key} tabIndex={0} aria-label={`${r.name}: ${r.tip}`}>
            <span className="chart-label">{r.label}</span>
            <svg className="chart-track overflow-visible" height="22" aria-hidden="true">
              <rect x="0" y="10.5" width="100%" height="1" fill="var(--line)" />
              {a != null && b != null ? <rect x="0" y="10" width="100%" height="2" fill="var(--fg-muted)" className="chart-bar" style={{ transform: `translateX(${Math.min(a, b) * 100}%) scaleX(${Math.abs(b - a)})` }} /> : null}
              {b != null ? (
                <g className="chart-dot" style={{ transform: `translateX(${b * 100}%)` }}>
                  <circle cx="0" cy="11" r="5.5" fill="var(--surface)" stroke="var(--fg)" strokeWidth="1.5" />
                </g>
              ) : null}
              {a != null ? (
                <g className="chart-dot" style={{ transform: `translateX(${a * 100}%)` }}>
                  <circle cx="0" cy="11" r="5.5" fill="var(--fg)" />
                </g>
              ) : null}
            </svg>
            <span className="chart-value fig">{r.display}</span>
            <Tip at={b ?? a ?? 0}>{r.tip}</Tip>
          </li>
        );
      })}
    </ul>
  );
}

/** Shared hatch pattern for "no quote", "not run" and the like. Render once per page. */
export function ChartDefs() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden="true" focusable="false">
      <defs>
        <pattern id="chart-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="6" height="6" fill="transparent" />
          <rect width="1.6" height="6" fill="var(--fg-muted)" opacity="0.55" />
        </pattern>
      </defs>
    </svg>
  );
}

export function Legend({ items }: { items: { label: string; tone: Segment['tone'] | 'ring' }[] }) {
  return (
    <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5 text-[0.78rem] text-soft" aria-label="Legend">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className={`inline-block h-2.5 w-2.5 ${i.tone === 'hatch' ? 'hatch border border-rule' : i.tone === 'ring' ? 'rounded-full border-[1.5px] border-[var(--fg)]' : ''}`}
            style={i.tone === 'hatch' || i.tone === 'ring' ? undefined : { background: i.tone === 'line' ? 'var(--line-strong)' : FILL[i.tone] }}
          />
          {i.label}
        </li>
      ))}
    </ul>
  );
}

export function DataTable({ caption, head, rows }: { caption: string; head: string[]; rows: (string | number)[][] }) {
  return (
    <table className="table-set min-w-[24rem] text-[0.82rem]">
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr>
          {head.map((h) => (
            <th key={h} scope="col">{h}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={String(r[0])}>
            {r.map((c, i) => (i === 0 ? <th key={i} scope="row" className="text-soft">{c}</th> : <td key={i}>{c}</td>))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

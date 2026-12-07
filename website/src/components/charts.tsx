import type { CSSProperties, ReactNode } from 'react';
import { Chip } from '@/components/ds';

/* Hand-built charts for the results page. Bars and marks are SVG rects scaled with CSS transforms, so a
 * change of filter animates (and does not with reduced motion). Every row is focusable and shows a tooltip on
 * hover or focus; its aria-label carries the same figures, and every chart has a text summary and a table
 * fallback. Colours come from the surface tokens, so the same chart reads on paper and at night, and no
 * meaning is carried by colour alone: outcomes have their own glyph shapes, second marks have their own form. */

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
  /** Draws the bar as an outline with a hatch, for the ideal-case comparison. */
  ideal?: boolean;
  /** Replaces the bar with a hatched "not comparable" placeholder. */
  placeholder?: string;
}

const FILL: Record<string, string> = { ink: 'var(--fg)', good: 'var(--good-fill)', bad: 'var(--bad-fill)', signal: 'var(--color-accent)', muted: 'var(--fg-muted)' };

/** A chart with its title, what to take away from it, a text summary and a table alternative. */
export function ChartFrame({ id, title, takeaway, summary, note, children, table, kind = 'measured', size = 'm', className = '' }: {
  id: string; title: ReactNode; takeaway?: ReactNode; summary?: ReactNode; note?: ReactNode; children: ReactNode; table?: ReactNode;
  kind?: 'measured' | 'illustration'; size?: 'm' | 'l'; className?: string;
}) {
  return (
    <figure className={`chart ${className}`} aria-labelledby={`${id}-t`} data-chart={id}>
      <figcaption className="border-t border-[var(--line-strong)] pt-3">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <h3 id={`${id}-t`} className={size === 'l' ? 'display-s max-w-[30ch]' : 'max-w-[46ch] font-sans text-[1rem] font-medium leading-snug tracking-normal'}>{title}</h3>
          <Chip kind={kind} />
        </div>
        {takeaway ? (
          <p className="mt-2 max-w-[60ch] text-[0.95rem] text-soft" data-takeaway>
            <span className="font-medium text-fg">Takeaway: </span>
            {takeaway}
          </p>
        ) : null}
      </figcaption>
      <div className="mt-6">{children}</div>
      {summary ? (
        <p className="mt-5 max-w-[62ch] text-[0.92rem] text-soft" data-summary>
          <span className="font-medium text-fg">In words: </span>
          {summary}
        </p>
      ) : null}
      {note ? <p className="small mt-3 max-w-[62ch]">{note}</p> : null}
      {table ? (
        <details className="chart-table mt-3 text-[0.88rem]">
          <summary className="cursor-pointer py-1 text-soft">Show as a table</summary>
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

/** One bar per row: label, bar, figure. An optional second mark (a tall tick) on the same scale. */
export function BarRows({ rows, label, labelWidth = '9.5rem', size = 'm' }: { rows: BarRow[]; label: string; labelWidth?: string; size?: 'm' | 'l' }) {
  const h = size === 'l' ? 34 : 22;
  const bar = size === 'l' ? 26 : 16;
  const y = (h - bar) / 2;
  return (
    <ul className={`grid ${size === 'l' ? 'gap-2' : 'gap-1'}`} aria-label={label} style={{ '--lw': labelWidth } as CSSProperties}>
      {rows.map((r) => (
        <li key={r.key} className="chart-row" data-row={r.key} tabIndex={r.placeholder ? undefined : 0} aria-label={r.placeholder ? undefined : `${r.name ?? r.key}: ${r.tip ?? ''}`}>
          <span className={`chart-label ${size === 'l' ? '!text-[0.95rem]' : ''}`}>{r.label}</span>
          {r.placeholder ? (
            <span className="chart-ph hatch flex min-h-8 items-center border border-rule px-2 py-1 text-[0.85rem] text-soft" data-placeholder>
              <span className="bg-[var(--surface)] px-1.5 py-0.5">{r.placeholder}</span>
            </span>
          ) : (
            <>
              <svg className="chart-track" height={h} aria-hidden="true">
                <rect x="0" y={h / 2 - 1} width="100%" height="2" fill="var(--line)" />
                {r.share != null ? (
                  r.ideal ? (
                    <g className="chart-bar" style={{ transform: `scaleX(${Math.max(0.004, r.share)})` }}>
                      <rect x="0" y={y} width="100%" height={bar} fill="url(#chart-hatch)" />
                      <rect x="0" y={y} width="100%" height={bar} fill="none" stroke="var(--fg)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
                    </g>
                  ) : (
                    <rect x="0" y={y} width="100%" height={bar} fill={FILL[r.tone ?? 'ink']} className="chart-bar" style={{ transform: `scaleX(${Math.max(0.004, r.share)})` }} />
                  )
                ) : null}
                {r.mark != null ? (
                  <g className="chart-mark" style={{ transform: `translateX(min(calc(${r.mark * 100}% - 1.5px), calc(100% - 3px)))` }}>
                    <rect x="0" y="0" width="3" height={h} fill="var(--color-accent)" />
                    <rect x="-3" y="0" width="9" height="3" fill="var(--color-accent)" />
                    <rect x="-3" y={h - 3} width="9" height="3" fill="var(--color-accent)" />
                  </g>
                ) : null}
              </svg>
              <span className={`chart-value fig ${size === 'l' ? '!text-[0.92rem]' : ''}`}>{r.display}</span>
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

/** Stacked bars: each row splits into parts (for example quotes all exact / one not found / no quote). */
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

/* ---------------------------------------------------------------- one glyph per test */

/** Outcome codes from the scoring system, in the order they are drawn. Plus RETURNED for E2 (completed,
 *  not scored here). */
export const GLYPH_ORDER = ['CORRECT', 'CORRECT_ABSTAIN', 'PARTIAL', 'FALSE_ABSTAIN', 'CONFIDENT_ERROR', 'EXEC_FAIL'] as const;

/** A small square whose shape says the outcome, so it reads without colour: solid with a tick (correct),
 *  outlined with a tick (correctly said the answer wasn't there), half filled (partially correct), outlined
 *  with a slash (failed to answer), solid with a cross (confident error), hatched (no answer: API failure),
 *  outlined with a dot (returned an answer, not scored). */
export function RunGlyph({ outcome, className = '' }: { outcome: string; className?: string }) {
  const box = { x: 1, y: 1, width: 14, height: 14, rx: 2 };
  const ink = 'var(--surface)';
  let body: ReactNode;
  switch (outcome) {
    case 'CORRECT':
      body = <><rect {...box} fill="var(--good-fill)" /><path d="M4.5 8.3 7 10.7l4.6-5.2" fill="none" stroke={ink} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" /></>;
      break;
    case 'CORRECT_ABSTAIN':
      body = <><rect {...box} x={1.75} y={1.75} width={12.5} height={12.5} fill="none" stroke="var(--good)" strokeWidth="1.5" /><path d="M4.8 8.3 7 10.4l4.2-4.8" fill="none" stroke="var(--good)" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></>;
      break;
    case 'PARTIAL':
      body = <><rect {...box} x={1.75} y={1.75} width={12.5} height={12.5} fill="none" stroke="var(--signal-text)" strokeWidth="1.5" /><path d="M1.75 14.25 14.25 1.75V14.25Z" fill="var(--signal-text)" /></>;
      break;
    case 'FALSE_ABSTAIN':
      body = <><rect {...box} x={1.75} y={1.75} width={12.5} height={12.5} fill="none" stroke="var(--bad)" strokeWidth="1.5" /><path d="M4.5 11.5 11.5 4.5" stroke="var(--bad)" strokeWidth="1.8" strokeLinecap="round" /></>;
      break;
    case 'CONFIDENT_ERROR':
      body = <><rect {...box} fill="var(--bad-fill)" /><path d="M5 5l6 6M11 5l-6 6" stroke={ink} strokeWidth="1.9" strokeLinecap="round" /></>;
      break;
    case 'EXEC_FAIL':
      body = <><rect {...box} x={1.5} y={1.5} width={13} height={13} fill="url(#chart-hatch)" stroke="var(--fg-muted)" strokeWidth="1" strokeDasharray="2 1.5" /></>;
      break;
    default: // RETURNED
      body = <><rect {...box} x={1.75} y={1.75} width={12.5} height={12.5} fill="none" stroke="var(--fg)" strokeWidth="1.5" /><circle cx="8" cy="8" r="2" fill="var(--fg)" /></>;
  }
  return (
    <svg viewBox="0 0 16 16" className={`block ${className}`} aria-hidden="true" focusable="false" data-glyph={outcome}>
      {body}
    </svg>
  );
}

export interface UnitRow {
  key: string;
  label: ReactNode;
  name: string;
  /** One outcome code per test, in drawing order. */
  units: string[];
  display: ReactNode;
  tip: string;
  placeholder?: ReactNode;
}

/** One square per test. Every row uses the same number of columns, so a row with fewer tests is shorter:
 *  the denominator is visible in the chart itself. */
export function UnitRows({ rows, label, columns, labelWidth = '11rem', rowAttr = 'data-row' }: { rows: UnitRow[]; label: string; columns?: number; labelWidth?: string; rowAttr?: string }) {
  const cols = columns ?? Math.max(1, ...rows.map((r) => r.units.length));
  return (
    <ul className="grid gap-2" aria-label={label} style={{ '--lw': labelWidth } as CSSProperties}>
      {rows.map((r) => (
        <li key={r.key} className="chart-row" {...{ [rowAttr]: r.key }} tabIndex={r.placeholder ? undefined : 0} aria-label={r.placeholder ? undefined : `${r.name}: ${r.tip}`}>
          <span className="chart-label !text-[0.95rem]">{r.label}</span>
          {r.placeholder ? (
            <span className="chart-ph hatch flex min-h-8 items-center border border-rule px-2 py-1 text-[0.85rem] text-soft" data-placeholder>
              <span className="bg-[var(--surface)] px-1.5 py-0.5">{r.placeholder}</span>
            </span>
          ) : (
            <>
              <span className="chart-track grid items-center gap-[3px] py-1" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1.25rem))` }} aria-hidden="true">
                {r.units.map((u, i) => (
                  <RunGlyph key={i} outcome={u} className="aspect-square w-full" />
                ))}
              </span>
              <span className="chart-value fig !text-[0.92rem]">{r.display}</span>
              <Tip at={0.4}>{r.tip}</Tip>
            </>
          )}
        </li>
      ))}
    </ul>
  );
}

export function GlyphLegend({ items }: { items: { outcome: string; label: string; count?: number }[] }) {
  return (
    <ul className="mt-5 grid gap-x-6 gap-y-2 text-[0.85rem] text-soft sm:grid-cols-2" aria-label="Legend">
      {items.map((i) => (
        <li key={i.outcome} className="flex items-center gap-2.5">
          <RunGlyph outcome={i.outcome} className="h-4 w-4 shrink-0" />
          <span>
            {i.label}
            {i.count != null ? <span className="fig ml-1.5 text-muted">({i.count})</span> : null}
          </span>
        </li>
      ))}
    </ul>
  );
}

/* ---------------------------------------------------------------- every response time */

export interface DotRow { key: string; label: ReactNode; name: string; values: number[]; median: number | null; p90: number | null; tip: string }

/** Every value as a dot on one shared scale, with the median (solid line) and p90 (dashed line) marked.
 *  Values past the end of the scale sit at the edge as an arrow, with their figure written next to them. */
export function DotStrip({ rows, label, max, unit = 's', labelWidth = '9.5rem', format }: { rows: DotRow[]; label: string; max: number; unit?: string; labelWidth?: string; format: (v: number) => string }) {
  const at = (v: number) => `${Math.min(100, (v / max) * 100)}%`;
  const ticks = [0, 0.2, 0.4, 0.6, 0.8, 1].map((k) => k * max);
  return (
    <div>
      <ul className="grid gap-1" aria-label={label} style={{ '--lw': labelWidth } as CSSProperties}>
        {rows.map((r) => {
          const over = r.values.filter((v) => v > max);
          return (
            <li key={r.key} className="chart-row" data-row={r.key} tabIndex={0} aria-label={`${r.name}: ${r.tip}`}>
              <span className="chart-label">{r.label}</span>
              <svg className="chart-track overflow-visible" height="34" aria-hidden="true">
                <rect x="0" y="16.5" width="100%" height="1" fill="var(--line)" />
                {r.values.filter((v) => v <= max).map((v, i) => (
                  <circle key={i} cx={at(v)} cy={9 + (i % 4) * 5.5} r="3.4" fill="var(--fg)" fillOpacity="0.55" stroke="var(--fg)" strokeWidth="0.8" />
                ))}
                {r.median != null ? <line x1={at(r.median)} x2={at(r.median)} y1="2" y2="32" stroke="var(--fg)" strokeWidth="2.5" /> : null}
                {r.p90 != null ? <line x1={at(r.p90)} x2={at(r.p90)} y1="2" y2="32" stroke="var(--color-accent)" strokeWidth="2" strokeDasharray="3 2" /> : null}
                {over.length ? (
                  <svg x="100%" y="9" overflow="visible">
                    <path d="M-8 0 0 8l-8 8z" fill="var(--fg)" />
                  </svg>
                ) : null}
              </svg>
              <span className="chart-value fig">{over.length ? `+${over.length} past ${format(max)}` : `${r.values.length} responses`}</span>
              <Tip at={0.5}>{r.tip}</Tip>
            </li>
          );
        })}
      </ul>
      <div className="chart-row !py-0" aria-hidden="true" style={{ '--lw': labelWidth } as CSSProperties}>
        <span className="chart-label hidden sm:block" />
        <span className="chart-track relative h-5">
          {ticks.map((t) => (
            <span key={t} className="fig absolute top-0 -translate-x-1/2 whitespace-nowrap text-[0.72rem] text-muted first:translate-x-0 last:-translate-x-full" style={{ left: at(t) }}>
              {Math.round(t)} {unit}
            </span>
          ))}
        </span>
        <span className="chart-value" />
      </div>
    </div>
  );
}

/** Shared hatch pattern for "no answer", "no quote" and the ideal case. Render once per page. */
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

export function Legend({ items }: { items: { label: string; tone: Segment['tone'] | 'ring' | 'tick' | 'dash' | 'ideal' }[] }) {
  return (
    <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5 text-[0.82rem] text-soft" aria-label="Legend">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-2">
          {i.tone === 'tick' ? (
            <span aria-hidden="true" className="inline-block h-3.5 w-[3px] bg-accent" />
          ) : i.tone === 'dash' ? (
            <span aria-hidden="true" className="inline-block h-3.5 w-0 border-l-2 border-dashed border-accent" />
          ) : (
            <span
              aria-hidden="true"
              className={`inline-block h-2.5 w-2.5 ${i.tone === 'hatch' ? 'hatch border border-rule' : i.tone === 'ideal' ? 'hatch border-[1.5px] border-[var(--fg)]' : i.tone === 'ring' ? 'rounded-full border-[1.5px] border-[var(--fg)]' : ''}`}
              style={i.tone === 'hatch' || i.tone === 'ring' || i.tone === 'ideal' ? undefined : { background: i.tone === 'line' ? 'var(--line-strong)' : FILL[i.tone] }}
            />
          )}
          {i.label}
        </li>
      ))}
    </ul>
  );
}

export function DataTable({ caption, head, rows }: { caption: string; head: string[]; rows: (ReactNode)[][] }) {
  return (
    <table className="table-set min-w-[24rem] text-[0.85rem]">
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr>
          {head.map((h) => (
            <th key={h} scope="col">{h}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, ri) => (
          <tr key={ri}>
            {r.map((c, i) => (i === 0 ? <th key={i} scope="row" className="text-soft">{c}</th> : <td key={i}>{c}</td>))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

import type { ReactNode } from 'react';
import { int } from '@/lib/format';
import { TableScroll } from './TableScroll';

export interface FilingLine { n: number; text: string; evidence?: boolean }
export type LineMark = 'evidence' | 'right' | 'wrong' | 'dim';

const cellsOf = (t: string) => t.split('|').map((c) => c.trim()).filter(Boolean);
const isRow = (t: string) => t.startsWith('|');
const isMarker = (t: string) => t === '[TABLE]' || t === '[/TABLE]';

/** A stretch of the frozen filing text, set like a page of the filing: line numbers in the margin, table
 *  rows aligned in columns, prose as prose. `marks` colours lines by number; with `onPick`, table rows
 *  that have figures become buttons. Works on either surface; the page itself is always paper. */
export function FilingPage({
  title, lines, totalLines, marks = {}, onPick, picked, header, footer, className = '', highlightEvidence = true,
}: {
  /** Printed at the head of the page, for example the company and form. */
  title: string;
  lines: FilingLine[];
  totalLines?: number;
  marks?: Record<number, LineMark>;
  onPick?: (n: number) => void;
  /** Line numbers the reader has already tried. */
  picked?: number[];
  header?: ReactNode;
  footer?: ReactNode;
  className?: string;
  highlightEvidence?: boolean;
}) {
  const first = lines[0]?.n ?? 0;
  const last = lines.at(-1)?.n ?? 0;
  // Widest row of each table, so every row of it shares one set of columns.
  const width = new Map<number, number>();
  let run: FilingLine[] = [];
  const flush = () => {
    const max = Math.max(0, ...run.map((l) => cellsOf(l.text).length));
    run.forEach((l) => width.set(l.n, max));
    run = [];
  };
  for (const l of lines) {
    if (isRow(l.text)) run.push(l);
    else flush();
  }
  flush();

  // A table wider than five columns gets its own scroll box (TableScroll), so the page never scrolls sideways.
  type Segment = { kind: 'line'; line: FilingLine } | { kind: 'wide'; lines: FilingLine[]; cols: number };
  const segments: Segment[] = [];
  for (const l of lines) {
    const wideRow = isRow(l.text) && (width.get(l.n) ?? 0) > 5;
    const prev = segments.at(-1);
    if (wideRow && prev?.kind === 'wide') prev.lines.push(l);
    else if (wideRow) segments.push({ kind: 'wide', lines: [l], cols: width.get(l.n) ?? 0 });
    else segments.push({ kind: 'line', line: l });
  }
  const renderLine = (l: FilingLine) => {
            const mark = marks[l.n] ?? (highlightEvidence && l.evidence ? 'evidence' : undefined);
            const state = mark === 'evidence' || mark === 'right' ? 'right' : mark === 'wrong' ? 'wrong' : undefined;
            const cells = isRow(l.text) ? cellsOf(l.text) : null;
            const max = width.get(l.n) ?? 0;
            const numeric = cells && cells.length > 1 ? (cells.length === max ? cells.slice(1) : cells) : null;
            const label = cells && cells.length > 1 && cells.length === max ? cells[0] : cells && cells.length === 1 ? cells[0] : '';
            const head = cells && cells.length > 1 && cells.length < max;
            const canPick = Boolean(onPick && numeric && !head);
            const tried = picked?.includes(l.n);
            const body = cells ? (
              cells.length === 1 ? (
                <span className="block py-1 text-[0.7rem] font-medium tracking-wide text-paper-ink/75">{label}</span>
              ) : (
                <span className="grid items-baseline gap-x-3 py-1" style={{ gridTemplateColumns: max > 5 ? `minmax(7rem, 12rem) repeat(${max - 1}, 4.1rem)` : `minmax(5.5rem, 1fr) repeat(${Math.max(1, max - 1)}, clamp(3.6rem, 9vw, 4.9rem))` }}>
                  <span className={head ? '' : state === 'right' ? 'font-medium' : ''}>{label}</span>
                  {(numeric ?? []).map((c, i) => (
                    <span key={i} className={`fig text-right ${head ? 'text-[0.64rem] leading-tight text-paper-ink/75' : i > 0 ? 'text-paper-ink/75' : state === 'right' ? 'font-medium' : ''}`}>{c}</span>
                  ))}
                </span>
              )
            ) : isMarker(l.text) ? (
              <span className="block py-1"><span className="block border-t border-dashed border-paper-ink/25" /><span className="sr-only">{l.text === '[TABLE]' ? 'table begins' : 'table ends'}</span></span>
            ) : l.text ? (
              <span className={`block max-w-[38rem] whitespace-normal py-1 ${mark === 'evidence' ? '' : 'text-paper-ink/85'}`}>{l.text}</span>
            ) : (
              <span className="block h-2" />
            );
            return (
              <li key={l.n} value={l.n} className={`grid grid-cols-[2.6rem_minmax(0,1fr)] sm:grid-cols-[3.9rem_minmax(0,1fr)] ${mark === 'dim' ? 'opacity-60' : ''}`} data-line={l.n} data-mark={mark}>
                <span className="fig select-none py-1 pr-3 text-right text-[0.66rem] leading-[1.9] text-paper-ink/60" aria-hidden="true">{l.n}</span>
                {canPick ? (
                  <button type="button" className="row-pick -my-px block w-full pl-2 pr-3 text-left sm:pr-6" data-state={state ?? (tried ? 'wrong' : undefined)} onClick={() => onPick?.(l.n)} aria-pressed={tried || undefined}>
                    {body}
                  </button>
                ) : (
                  <span className={`block pl-2 pr-3 sm:pr-6 ${state === 'right' ? 'hl' : state === 'wrong' ? 'row-pick' : ''}`} data-state={state}>{body}</span>
                )}
              </li>
            );
  };

  return (
    <div className={`sheet ${className}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-paper-ink/15 px-4 py-2.5 sm:px-6">
        <p className="fig text-[0.68rem] text-paper-ink/75">{title}</p>
        <p className="fig text-[0.68rem] text-paper-ink/75">
          lines {int(first)} to {int(last)}{totalLines ? ` of ${int(totalLines)}` : ''}
        </p>
      </div>
      {header}
      <div className="py-3">
        <ol className="min-w-[19rem] text-[0.74rem] leading-[1.45] sm:text-[0.84rem]" aria-label={`${title}, lines ${first} to ${last}`}>
          {segments.map((seg) =>
            seg.kind === 'line' ? (
              renderLine(seg.line)
            ) : (
              <li key={`t-${seg.lines[0]?.n}`} className="my-1" data-wide-table>
                <TableScroll cols={seg.cols} label={`${title}, lines ${seg.lines[0]?.n} to ${seg.lines.at(-1)?.n}`}>
                  <ol className="min-w-max text-[0.68rem] sm:text-[0.76rem]">{seg.lines.map(renderLine)}</ol>
                </TableScroll>
              </li>
            ),
          )}
        </ol>
      </div>
      {footer}
    </div>
  );
}

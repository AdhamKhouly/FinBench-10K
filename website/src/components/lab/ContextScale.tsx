'use client';

import { useId, useState } from 'react';
import { Chip } from '@/components/ds';
import { Icon } from '@/components/icons';
import { int } from '@/lib/format';
import type { ExpId } from '@/lib/types';
import { EXP_SHORT } from './labels';

/* How much text reaches the AI in each experiment, drawn to scale. Left: one option per experiment with a bar
 * on a shared linear scale (the options are radios). Right: the chosen experiment as squares of about 1,000
 * tokens each, against the outline of the entire report, so the size difference is visible at a glance.
 * E2 is the same request as E1 and is drawn as an outline only: it was not completed. Every figure is passed
 * in from metrics.json; the table alternative is rendered by the page. Transitions collapse with reduced
 * motion (globals.css). */

export interface ScaleRow {
  exp: ExpId;
  /** Mean input tokens per test. null for E2, which is shown as the E1 request. */
  tokens: number | null;
  /** What the AI was given, in a sentence. */
  gets: string;
  /** One line comparing it with the entire report, or a status. */
  compare: string;
}

const PER_CELL = 1000;

export function ContextScale({ rows, initial = 'E3' }: { rows: ScaleRow[]; initial?: ExpId }) {
  const [sel, setSel] = useState<ExpId>(initial);
  const name = useId();
  const full = rows.find((r) => r.exp === 'E1')?.tokens ?? 1;
  const cells = Math.ceil(full / PER_CELL);
  const cur = rows.find((r) => r.exp === sel) ?? rows[0]!;
  const notDone = cur.tokens == null;
  const filled = notDone ? 0 : Math.max(1, Math.round((cur.tokens ?? 0) / PER_CELL));

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:gap-16" data-testid="context-scale" data-exp={sel}>
      <fieldset className="min-w-0">
        <legend className="label mb-4">Choose an experiment</legend>
        <div className="grid border-t border-[var(--line-strong)]">
          {rows.map((r) => {
            const on = r.exp === sel;
            const w = r.tokens == null ? 1 : r.tokens / full;
            return (
              <label
                key={r.exp}
                className={`group relative grid cursor-pointer grid-cols-[2.25rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 border-b border-rule px-2 py-3 transition-colors duration-300 has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-[var(--signal-text)] ${on ? 'bg-surface-2' : 'hover:bg-surface-2/60'}`}
                data-scale-option={r.exp}
              >
                <input type="radio" name={name} value={r.exp} checked={on} onChange={() => setSel(r.exp)} className="sr-only" />
                <span aria-hidden="true" className={`absolute inset-y-0 left-0 w-[3px] transition-colors duration-300 ${on ? 'bg-[var(--signal-text)]' : 'bg-transparent'}`} />
                <span className={`fig text-[0.85rem] ${on ? 'text-signal' : 'text-muted'}`}>{r.exp}</span>
                <span className={`min-w-0 text-[0.92rem] ${on ? 'text-fg' : 'text-soft'}`}>{EXP_SHORT[r.exp]}</span>
                <span className="fig text-right text-[0.85rem]">{r.tokens == null ? <span className="text-muted">not completed</span> : int(r.tokens)}</span>
                <span className="col-span-2 col-start-2 block h-2 bg-[var(--line)]" aria-hidden="true">
                  <span
                    className={`block h-full origin-left transition-transform duration-700 ease-[var(--ease-out)] ${r.tokens == null ? 'hatch border border-[var(--fg-muted)]' : on ? 'bg-[var(--color-accent)]' : 'bg-[var(--fg-soft)]'}`}
                    style={{ transform: `scaleX(${Math.max(0.004, w)})` }}
                  />
                </span>
              </label>
            );
          })}
        </div>
        <p className="small mt-3">Bars share one linear scale: mean input tokens per test. The shortest bars are not missing; they are that small.</p>
      </fieldset>

      <div className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="label">
            <span className="text-signal">{cur.exp}</span> <span aria-hidden="true">/</span> {EXP_SHORT[cur.exp]}
          </p>
          <Chip kind="measured" />
        </div>
        <div aria-live="polite">
        <p className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1" data-testid="scale-tokens">
          {notDone ? (
            <span className="numeral text-[clamp(2.4rem,5vw,3.6rem)] text-soft">Not completed</span>
          ) : (
            <>
              <span className="numeral text-[clamp(2.8rem,6vw,4.4rem)]">{int(cur.tokens)}</span>
              <span className="text-soft">input tokens per test, on average</span>
            </>
          )}
        </p>
        <p className="mt-3 max-w-[38rem]">{cur.gets}</p>
        <p className="mt-2 max-w-[38rem] text-soft">{cur.compare}</p>
        </div>

        <div
          className="mt-7 grid max-w-[40rem] grid-cols-[repeat(13,minmax(0,1fr))] gap-[3px] sm:gap-1"
          role="img"
          aria-label={notDone ? `The same request as the entire report, about ${cells} squares, but it was not completed.` : `${filled} of ${cells} squares filled: about ${filled} thousand of the ${int(full)} tokens in the entire report.`}
          data-testid="scale-cells"
          data-filled={filled}
        >
          {Array.from({ length: cells }, (_, i) => {
            const on = i < filled;
            return (
              <span
                key={i}
                className={`aspect-square rounded-[2px] border transition-[background-color,border-color] duration-300 ${notDone ? 'hatch border-[var(--fg-muted)]' : on ? 'border-[var(--color-accent)] bg-[var(--color-accent)]' : 'border-[var(--line-strong)] bg-transparent'}`}
                style={{ transitionDelay: `${on ? i * 6 : 0}ms` }}
              />
            );
          })}
        </div>
        <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-[0.82rem] text-soft">
          <li className="flex items-center gap-2"><span aria-hidden="true" className="h-3 w-3 rounded-[2px] bg-[var(--color-accent)]" />About {int(PER_CELL)} tokens sent to the AI</li>
          <li className="flex items-center gap-2"><span aria-hidden="true" className="h-3 w-3 rounded-[2px] border border-[var(--line-strong)]" />Rest of the entire report, not sent</li>
          {notDone ? <li className="flex items-center gap-2"><Icon name="circle-slash" size={14} />Requested but no answer came back</li> : null}
        </ul>
      </div>
    </div>
  );
}

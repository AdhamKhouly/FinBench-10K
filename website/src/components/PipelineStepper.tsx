'use client';

/* The whole benchmark as seven plain steps, introduced one at a time. A small dot travels along the line
 * from one step to the next while the stepper plays (once, when it first comes into view). Every step stays
 * readable at all times: upcoming steps are drawn in the muted text colour, not hidden. With reduced motion
 * nothing moves and nothing plays by itself; the buttons still choose a step. */

import { useInView } from 'motion/react';
import { type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from 'react';
import { Icon, type IconName } from '@/components/icons';
import { useReducedMotionPref } from '@/lib/hooks';

export interface Stage {
  title: string;
  /** One short line under the title in the row. */
  short: string;
  /** The explanation shown when the step is chosen. */
  body: ReactNode;
  /** Which part of our setup does this step ("Saved files", "WF-A in n8n", ...). */
  who: string;
  icon: IconName;
}
export interface Band { id: string; name: string; from: number; to: number }

const STEP_MS = 3400;

export function PipelineStepper({ stages, bands }: { stages: Stage[]; bands: Band[] }) {
  const root = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotionPref();
  const seen = useInView(root, { once: true, margin: '-20% 0px -20% 0px' });
  const onScreen = useInView(root, { margin: '-10% 0px -10% 0px' });
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(true);
  const last = stages.length - 1;
  const running = playing && !reduced && seen && onScreen && i < last;

  useEffect(() => {
    if (!running) return;
    const t = window.setTimeout(() => setI((v) => Math.min(last, v + 1)), STEP_MS);
    return () => window.clearTimeout(t);
  }, [running, i, last]);

  const go = (k: number) => {
    setPlaying(false);
    setI(Math.max(0, Math.min(last, k)));
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); go(i + 1); }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); go(i - 1); }
    if (e.key === 'Home') { e.preventDefault(); go(0); }
    if (e.key === 'End') { e.preventDefault(); go(last); }
  };
  const toggle = () => {
    if (i >= last) { setI(0); setPlaying(true); return; }
    setPlaying((v) => !v);
  };
  const s = stages[i]!;
  const playLabel = i >= last ? 'Replay' : running ? 'Pause' : 'Play';

  return (
    <div ref={root} data-testid="pipeline-overview" data-step={i + 1}>
      {/* the row of steps (a column on phones) */}
      <ol className="relative grid gap-0 md:grid-cols-7 md:gap-2" aria-label="The seven steps of the benchmark" onKeyDown={onKey}>
        {stages.map((st, k) => {
          const reached = k <= i;
          const current = k === i;
          return (
            <li key={st.title} className="relative min-w-0 pb-5 pl-12 md:pb-0 md:pl-0 md:pt-0">
              {/* connector to the next step */}
              {k < last ? (
                <>
                  <span aria-hidden="true" className={`absolute left-[1.15rem] top-10 h-[calc(100%-2.5rem)] w-px md:hidden ${k < i ? 'bg-[var(--signal-text)]' : 'bg-[var(--line-strong)]'}`} />
                  <span aria-hidden="true" className={`absolute left-[3rem] right-[-0.5rem] top-[1.2rem] hidden h-px md:block ${k < i ? 'bg-[var(--signal-text)]' : 'bg-[var(--line-strong)]'}`} />
                </>
              ) : null}
              {/* the travelling dot, on the connector that leads into the current step */}
              {current && k > 0 && !reduced ? (
                <span key={`dot-${k}`} aria-hidden="true" className="pipe-dot pointer-events-none absolute z-10 h-2.5 w-2.5 rounded-full bg-[var(--color-accent)] shadow-[0_0_0_4px_color-mix(in_srgb,var(--color-accent)_25%,transparent)]" />
              ) : null}
              <button
                type="button"
                onClick={() => go(k)}
                aria-current={current ? 'step' : undefined}
                aria-controls="pipeline-detail"
                className={`group flex w-full items-start gap-3 rounded-md text-left md:flex-col md:gap-2 ${current ? '' : ''}`}
                data-reached={reached}
              >
                <span
                  className={`absolute left-0 top-0 grid h-[2.4rem] w-[2.4rem] shrink-0 place-items-center rounded-full border transition-colors duration-300 md:static ${
                    current
                      ? 'border-[var(--color-accent)] bg-[var(--color-accent)] text-[var(--color-paper-ink)]'
                      : reached
                        ? 'border-[var(--signal-text)] text-signal'
                        : 'border-[var(--line-strong)] text-muted'
                  }`}
                >
                  <Icon name={st.icon} size={17} />
                </span>
                <span className="min-w-0">
                  <span className="fig block text-[0.7rem] text-muted">Step {k + 1}</span>
                  <span className={`block font-medium leading-tight ${reached ? 'text-fg' : 'text-soft'} group-hover:underline`}>{st.title}</span>
                  <span className="mt-1 block text-[0.8rem] leading-snug text-muted">{st.short}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      {/* which workflow covers which steps (desktop only; the detail panel names it on every screen) */}
      <ul className="mt-5 hidden grid-cols-7 gap-2 md:grid" aria-label="Which n8n workflow does which steps">
        {bands.map((b) => {
          const on = i >= b.from && i <= b.to;
          return (
            <li key={b.id} style={{ gridColumn: `${b.from + 1} / ${b.to + 2}` }} className={`rounded-[4px] border px-3 py-1.5 text-[0.8rem] transition-colors duration-300 ${on ? 'border-[var(--signal-text)] text-fg' : 'border-rule text-muted'}`}>
              <span className="fig mr-2 text-signal">{b.id}</span>{b.name}
            </li>
          );
        })}
      </ul>

      {/* the chosen step, explained */}
      <div className="mt-8 grid gap-6 border-t border-[var(--line-strong)] pt-6 lg:grid-cols-[minmax(0,1fr)_auto]">
        <div id="pipeline-detail" aria-live={running ? 'off' : 'polite'} data-testid="pipeline-detail" className="min-h-[9rem]">
          <p className="fig text-[0.8rem] text-signal">Step {i + 1} of {stages.length} / {s.who}</p>
          <h3 className="display-s mt-2">{s.title}</h3>
          <div className="mt-3 max-w-[44rem] text-soft">{s.body}</div>
        </div>
        <div className="flex items-start gap-2" role="group" aria-label="Step controls">
          <button type="button" className="btn !min-h-10 !px-3" onClick={() => go(i - 1)} disabled={i === 0} aria-label="Previous step">
            <Icon name="arrow-left" size={15} />
          </button>
          {!reduced ? (
            <button type="button" className="btn !min-h-10 !px-3" onClick={toggle} data-testid="pipeline-play">
              <Icon name={playLabel === 'Pause' ? 'pause' : playLabel === 'Replay' ? 'rotate-ccw' : 'play'} size={15} />
              {playLabel}
            </button>
          ) : null}
          <button type="button" className="btn !min-h-10 !px-3" onClick={() => go(i + 1)} disabled={i === last} aria-label="Next step">
            <Icon name="arrow-right" size={15} />
          </button>
        </div>
      </div>

      {/* The dot runs along the connector into the current step: down on phones, across from md. */}
      <style>{`
        .pipe-dot { left: calc(1.2rem - 5px); top: -1.6rem; animation: pipe-down 0.9s var(--ease-out) both; }
        @keyframes pipe-down { from { transform: translateY(-1.6rem); opacity: 0 } 20% { opacity: 1 } to { transform: translateY(1.6rem); opacity: 0 } }
        @media (min-width: 48rem) {
          .pipe-dot { left: -1.2rem; top: calc(1.2rem - 5px); animation-name: pipe-across; }
          @keyframes pipe-across { from { transform: translateX(-3rem); opacity: 0 } 20% { opacity: 1 } to { transform: translateX(1.6rem); opacity: 0 } }
        }
      `}</style>
    </div>
  );
}

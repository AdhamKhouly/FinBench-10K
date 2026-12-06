'use client';

import { useMotionValueEvent, useScroll } from 'motion/react';
import { type CSSProperties, useRef, useState } from 'react';
import { Chip } from '@/components/ds';
import { useHydrated, useReducedMotionPref } from '@/lib/hooks';

export interface HandoverStep {
  id: string;
  name: string;
  /** One sentence: what the model is handed. */
  body: string;
  /** Mean input tokens per call, formatted, and as a share of the largest. */
  tokens: string;
  share: number;
}

const PAGES = 24;
const CHUNKS = [2, 5, 8, 11, 14, 17, 20, 23];
const TOP = PAGES - 1;
const SX = -1.62; // centre of the filing stack, in page widths from the middle of the stage
const FX = 1.22; // centre of the frame that stands for the model's context

interface Pose { x: number; y: number; r: number; s: number; h: number; o: number }

/** Where page i sits in each of the four arrangements. */
function pose(i: number, state: number): Pose {
  const pile = { x: i * 0.012, y: -i * 0.017, r: ((i * 37) % 7) * 0.5 - 1.5 };
  const stack: Pose = { x: SX + pile.x, y: 0.22 + pile.y, r: pile.r, s: 1, h: 1.3, o: 1 };
  if (state === 1) return { ...stack, x: FX + pile.x, r: pile.r * 0.5 };
  const k = CHUNKS.indexOf(i);
  if (state === 2 && k >= 0) return { x: FX + (k % 2 ? 0.56 : -0.56), y: -0.63 + Math.floor(k / 2) * 0.42 + 0.22, r: 0, s: 1, h: 0.34, o: 1 };
  if (state === 3 && i === TOP) return { x: FX, y: 0.22, r: 0, s: 1.9, h: 0.34, o: 1 };
  return { ...stack, o: state === 0 ? 1 : 0.42 };
}

function Stage({ state, row, className = '' }: { state: number; row: { label: string; value: string }; className?: string }) {
  return (
    <div className={`relative ${className}`} style={{ '--pw': 'clamp(4.4rem, 10.2vw, 9.4rem)', '--ph': 'calc(var(--pw) * 1.3)' } as CSSProperties} aria-hidden="true" data-state={state}>
      {/* the model's context: what is inside this frame is all the model can read */}
      <div
        className="absolute left-1/2 top-1/2 border border-dashed border-[var(--line-strong)]"
        style={{ width: 'calc(var(--pw) * 2.55)', height: 'calc(var(--pw) * 2.35)', margin: 'calc(var(--pw) * -0.95) 0 0 calc(var(--pw) * -0.055)' }}
      >
        <span className="label absolute -top-6 left-0 whitespace-nowrap">Given to the model</span>
        <span className="fig absolute left-2 top-2 border border-amber-deep/60 bg-amber/25 px-1.5 py-0.5 text-[0.62rem] text-paper-ink">the question</span>
        <span className={`fig absolute inset-x-0 top-1/2 text-center text-xs text-muted transition-opacity duration-500 ${state === 0 ? 'opacity-100' : 'opacity-0'}`}>no filing text</span>
      </div>
      <span className="label absolute left-1/2 top-1/2 whitespace-nowrap" style={{ transform: 'translate(calc(var(--pw) * -2.16), calc(var(--pw) * -1.05))' }}>The filing</span>
      {Array.from({ length: PAGES }, (_, i) => {
        const p = pose(i, state);
        const slip = state === 3 && i === TOP;
        return (
          <div
            key={i}
            className="handover-page overflow-hidden"
            style={{
              '--k': i,
              '--ph': `calc(var(--pw) * ${p.h})`,
              transform: `translate(calc(var(--pw) * ${p.x}), calc(var(--pw) * ${p.y})) rotate(${p.r}deg) scale(${p.s})`,
              opacity: p.o,
              zIndex: i,
            } as CSSProperties}
          >
            {slip ? (
              <span className="hl fig flex h-full items-center justify-between gap-2 px-[8%] text-paper-ink" style={{ fontSize: 'calc(var(--pw) * 0.074)' }}>
                <span>{row.label}</span><span className="font-medium">{row.value}</span>
              </span>
            ) : (
              <span className="absolute inset-x-[11%] inset-y-[9%]" style={{ backgroundImage: 'repeating-linear-gradient(to bottom, rgb(20 17 15 / 0.2) 0 1.5px, transparent 1.5px calc(var(--pw) * 0.062))' }} />
            )}
          </div>
        );
      })}
    </div>
  );
}

/** Four ways to hand over the same filing, shown as one stack of pages rearranged as the reader scrolls:
 *  nothing, the whole stack, eight chunks, one excerpt. Token figures are measured means. */
export function Handover({ steps, row }: { steps: HandoverStep[]; row: { label: string; value: string } }) {
  const ref = useRef<HTMLDivElement>(null);
  const hydrated = useHydrated();
  const reduced = useReducedMotionPref();
  const [state, setState] = useState(0);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  useMotionValueEvent(scrollYProgress, 'change', (v) => setState(Math.min(steps.length - 1, Math.max(0, Math.floor(v * steps.length * 0.999)))));

  const goTo = (i: number) => {
    const el = ref.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const span = el.offsetHeight - window.innerHeight;
    window.scrollTo({ top: top + (span * (i + 0.5)) / steps.length, behavior: 'smooth' });
  };

  // Reduced motion: the four arrangements as four stills.
  if (hydrated && reduced) {
    return (
      <ol className="grid gap-x-8 gap-y-12 md:grid-cols-2" data-testid="handover-reduced">
        {steps.map((s, i) => (
          <li key={s.id} className="border-t border-[var(--line-strong)] pt-4">
            <Stage state={i} row={row} className="h-[19rem] overflow-hidden" />
            <p className="fig text-xs text-muted">{s.id}</p>
            <h3 className="display-s mt-1">{s.name}</h3>
            <p className="mt-2 text-[0.95rem] text-soft">{s.body}</p>
            <p className="numeral mt-3 text-5xl">{s.tokens}</p>
            <p className="small mt-1">input tokens per call, mean</p>
          </li>
        ))}
      </ol>
    );
  }

  const cur = steps[state] ?? steps[0];
  return (
    <div ref={ref} style={{ height: `calc(100svh + ${steps.length * 62}svh)` }} data-testid="handover" data-state={cur?.id}>
      <div className="sticky top-14 flex h-[calc(100svh-3.5rem)] flex-col">
        <Stage state={state} row={row} className="min-h-0 flex-1" />
        <div className="pb-5">
          <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
            <div className="max-w-md" aria-live="polite">
              <p className="display-s"><span className="fig mr-3 align-middle text-sm text-signal">{cur?.id}</span>{cur?.name}</p>
              <p className="mt-2 text-[0.98rem] text-soft">{cur?.body}</p>
            </div>
            <p className="flex items-baseline gap-3">
              <span className="numeral text-[clamp(2.6rem,6vw,5rem)]" data-testid="handover-tokens">{cur?.tokens}</span>
              <span className="small">input tokens<br />per call, mean</span>
            </p>
          </div>
          <div className="relative mt-3 h-[3px] bg-surface-3" aria-hidden="true">
            <div className="absolute inset-y-0 left-0 bg-[var(--fg)] transition-[width] duration-700 ease-[var(--ease-in-out)]" style={{ width: `${Math.max(0.6, (cur?.share ?? 0) * 100)}%` }} />
          </div>
          <ol className="mt-4 grid grid-cols-4 gap-x-3">
            {steps.map((s, i) => (
              <li key={s.id}>
                <button type="button" onClick={() => goTo(i)} aria-current={i === state ? 'step' : undefined} data-step={s.id} className="group block w-full border-t border-rule pt-2 text-left aria-[current=step]:border-[var(--fg)]">
                  <span className="fig block text-[0.68rem] text-muted group-aria-[current=step]:text-signal">{s.id}</span>
                  <span className="block text-[0.82rem] font-medium leading-tight text-soft group-aria-[current=step]:text-fg sm:text-[0.95rem]">{s.name}</span>
                  <span className="fig mt-0.5 block text-[0.68rem] text-muted sm:text-xs">{s.tokens}</span>
                </button>
              </li>
            ))}
          </ol>
          <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1"><Chip kind="measured" /><span className="small">Token figures. The drawing of pages is not to scale.</span></p>
        </div>
      </div>
    </div>
  );
}

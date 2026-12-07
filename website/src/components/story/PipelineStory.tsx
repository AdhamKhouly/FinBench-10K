'use client';

import { useMotionValueEvent, useScroll, useTransform } from 'motion/react';
import dynamic from 'next/dynamic';
import { useRef, useState } from 'react';
import { Chip } from '@/components/ds';
import { Stage3D } from '@/components/stage3d/Stage3D';
import { useHydrated, useReducedMotionPref } from '@/lib/hooks';
import type { ScenePick } from './FilingScene';
import { PipelineFigure } from './PipelineFigure';
import type { SceneFacts } from './sceneTextures';

export interface StoryStep { title: string; body: string; fact: string }
export interface StoryChunk { rank: number; id: string; lines: string; score: number; text: string }
export interface StoryMissed { qid: string; lines: string; text: string; note: string }

const FilingScene = dynamic(() => import('./FilingScene'), { ssr: false, loading: () => null });

type Picked = { kind: 'chunk'; rank: number } | { kind: 'miss' } | null;

/** The text of one chunk the search returned, or of the passage it missed, as it stands in the annual report. */
function ChunkPanel({ picked, chunks, missed, quote, onClose, className = '' }: { picked: Picked; chunks: StoryChunk[]; missed: StoryMissed; quote: string; onClose: () => void; className?: string }) {
  if (!picked) return null;
  const c = picked.kind === 'chunk' ? chunks.find((x) => x.rank === picked.rank) : undefined;
  const miss = picked.kind === 'miss';
  const text = miss ? missed.text : c?.text ?? '';
  return (
    <aside className={`night border bg-night-2 ${miss ? 'border-vermilion-night' : 'border-accent/60'} ${className}`} aria-label={miss ? 'Passage the search did not find' : `Retrieved chunk ${c?.rank}`} data-testid="chunk-panel" data-kind={picked.kind}>
      <div className="flex items-start justify-between gap-3 border-b border-rule px-4 py-2.5">
        <p className="fig text-xs leading-relaxed text-soft">
          {miss ? (
            <><span className="text-bad">Not found by the search</span> for question {missed.qid}. Lines {missed.lines}.</>
          ) : (
            <><span className="text-signal">Chunk {c?.rank} of {chunks.length}</span>, {c?.id}. Lines {c?.lines}. Closeness to the question {c?.score.toFixed(4)}.</>
          )}
        </p>
        <button type="button" onClick={onClose} className="fig -mr-2 -mt-1 min-h-9 px-2 text-xs text-soft underline decoration-rule hover:text-fg">Close</button>
      </div>
      <pre className="fig max-h-[11.5rem] overflow-auto whitespace-pre-wrap px-4 py-3 text-[0.72rem] leading-relaxed text-soft lg:max-h-[15rem]" tabIndex={0}>
        {text.split('\n').map((l, i) => (
          <span key={i} className={!miss && quote && l.includes(quote) ? 'bg-highlight text-paper-ink' : miss && /219,823/.test(l) ? 'text-bad' : ''}>{l}{'\n'}</span>
        ))}
      </pre>
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-rule px-4 py-2 text-xs text-muted">
        <Chip kind="measured" />
        {miss ? missed.note : 'Text of the annual report at the lines the search returned for the revenue question.'}
      </p>
    </aside>
  );
}

function ChunkButtons({ picked, chunks, missed, onPick }: { picked: Picked; chunks: StoryChunk[]; missed: StoryMissed; onPick: (p: Picked) => void }) {
  return (
    <div className="mt-4" data-testid="chunk-buttons">
      <p className="small">Read the chunks the search returned:</p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {chunks.map((c) => {
          const on = picked?.kind === 'chunk' && picked.rank === c.rank;
          return (
            <button key={c.id} type="button" className="btn fig min-h-9 min-w-9 px-0 text-xs" aria-pressed={on} aria-label={`Retrieved chunk ${c.rank}, lines ${c.lines}`} onClick={() => onPick(on ? null : { kind: 'chunk', rank: c.rank })}>
              {c.rank}
            </button>
          );
        })}
        <button type="button" className="btn fig min-h-9 border-vermilion-night px-3 text-xs text-bad aria-pressed:text-paper-ink" aria-pressed={picked?.kind === 'miss'} onClick={() => onPick(picked?.kind === 'miss' ? null : { kind: 'miss' })}>
          missed for {missed.qid}
        </button>
      </div>
    </div>
  );
}

export function PipelineStory({ steps, topK, facts, chunks, missed, quote }: { steps: StoryStep[]; topK: number; facts: SceneFacts; chunks: StoryChunk[]; missed: StoryMissed; quote: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const hydrated = useHydrated();
  const reduced = useReducedMotionPref();
  const [active, setActive] = useState(0);
  const [picked, setPicked] = useState<Picked>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const progress = useTransform(scrollYProgress, [0, 1], [0, steps.length - 1]);
  useMotionValueEvent(progress, 'change', (v) => {
    const next = Math.round(v);
    setActive(next);
    // The chunk text belongs to the retrieval step; it closes when the story moves on.
    if (!reduced && (next < 1 || next > 3)) setPicked(null);
  });

  // In the scene the chunk on the top page holds the answer row; the rest follow the retrieval order.
  const answer = chunks.find((c) => c.text.includes(quote));
  const byOrder = answer ? [answer, ...chunks.filter((c) => c !== answer)] : chunks;
  const fromScene = (p: ScenePick) => setPicked(p.kind === 'miss' ? { kind: 'miss' } : { kind: 'chunk', rank: byOrder[p.order]?.rank ?? 1 });

  const goTo = (i: number) => {
    const el = ref.current?.querySelectorAll<HTMLElement>('[data-step]')[i];
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - (window.innerHeight - el.clientHeight) / 2, behavior: 'smooth' });
  };

  // Reduced motion: no scroll-driven scene, just the drawing and the six steps as a list.
  if (hydrated && reduced) {
    return (
      <div data-testid="pipeline-reduced">
        <div className="relative mx-auto max-w-3xl border border-rule p-4 pt-11">
          <Chip kind="illustration" className="absolute right-3 top-3" />
          <PipelineFigure topK={topK} facts={facts} />
        </div>
        <ol className="mt-10 grid gap-x-8 gap-y-8 md:grid-cols-2 lg:grid-cols-3">
          {steps.map((s, i) => (
            <li key={s.title} className="border-t border-rule pt-4">
              <h3 className="display-s">
                <span className="fig mr-2 text-sm text-signal">{i + 1}</span>
                {s.title}
              </h3>
              <p className="mt-2 text-[0.95rem] text-soft">{s.body}</p>
              <p className="fig mt-2 text-sm text-fg">{s.fact}</p>
            </li>
          ))}
        </ol>
        <ChunkButtons picked={picked} chunks={chunks} missed={missed} onPick={setPicked} />
        <ChunkPanel picked={picked} chunks={chunks} missed={missed} quote={quote} onClose={() => setPicked(null)} className="mt-4 max-w-2xl" />
      </div>
    );
  }

  return (
    <div ref={ref} className="relative lg:grid lg:grid-cols-12 lg:gap-x-8">
      <div className="night sticky top-14 z-10 h-[44svh] lg:order-2 lg:col-span-8 lg:h-[calc(100svh-3.5rem)]">
        <div className="relative h-full border-b border-rule lg:border-0">
          <Chip kind="illustration" className="absolute right-0 top-3 z-10" />
          <Stage3D
            className="h-full"
            label="Animated drawing of the RAG pipeline: the annual report is cut into chunks, a search keeps the closest few and sends them to the AI model, and the answer is scored."
            fallback={
              <div className="flex h-full w-full items-center justify-center py-8 lg:py-12">
                <PipelineFigure topK={topK} facts={facts} active={hydrated ? active : -1} className="max-h-full max-w-2xl" />
              </div>
            }
          >
            {({ active: onScreen, onReady }) => <FilingScene progress={progress} topK={topK} facts={facts} active={onScreen} onReady={onReady} onPick={fromScene} />}
          </Stage3D>
          <ChunkPanel picked={picked} chunks={chunks} missed={missed} quote={quote} onClose={() => setPicked(null)} className="absolute inset-x-0 bottom-9 z-20 mx-auto max-w-xl shadow-[0_20px_50px_-10px_rgb(0_0_0/0.9)] lg:left-4 lg:mx-0" />
          <ol className="absolute bottom-1 left-0 flex items-center gap-1" aria-label="Steps of the RAG pipeline">
            {steps.map((s, i) => (
              <li key={s.title}>
                <button type="button" onClick={() => goTo(i)} aria-current={active === i ? 'step' : undefined} className="fig flex min-h-8 items-center gap-2 px-1.5 text-xs text-muted aria-[current=step]:text-fg">
                  <span className="sr-only">Step </span>
                  <span className={active === i ? 'text-signal' : ''}>{String(i + 1).padStart(2, '0')}</span>
                  <span className={active === i ? 'sr-only sm:not-sr-only' : 'sr-only'}>{s.title}</span>
                </button>
              </li>
            ))}
          </ol>
        </div>
      </div>
      <ol className="lg:order-1 lg:col-span-4">
        {steps.map((s, i) => (
          <li key={s.title} data-step={i} className="flex min-h-[62svh] items-center lg:min-h-[82svh]" aria-current={active === i ? 'step' : undefined}>
            <div className={`border-l pl-5 transition-[border-color] duration-500 ${active === i ? 'border-accent' : 'border-rule'}`}>
              <p className="label"><b>{String(i + 1).padStart(2, '0')}</b> / {String(steps.length).padStart(2, '0')}</p>
              <h3 className="display-m mt-3">{s.title}</h3>
              <p className="mt-4 max-w-sm text-[0.98rem] text-soft">{s.body}</p>
              <p className="fig mt-4 max-w-sm border-t border-rule pt-3 text-[0.8rem] leading-relaxed text-fg">{s.fact}</p>
              {i === 2 ? <ChunkButtons picked={picked} chunks={chunks} missed={missed} onPick={setPicked} /> : null}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

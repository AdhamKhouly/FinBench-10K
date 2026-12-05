'use client';

import { useInView, useMotionValueEvent, useScroll, useTransform } from 'motion/react';
import dynamic from 'next/dynamic';
import { useRef, useState } from 'react';
import { Provenance } from '@/components/ui';
import { useHydrated, useReducedMotionPref, useWebGL } from '@/lib/hooks';
import { PipelineFigure } from './PipelineFigure';
import type { SceneFacts } from './sceneTextures';

export interface StoryStep { title: string; body: string; fact: string }

const FilingScene = dynamic(() => import('./FilingScene'), { ssr: false, loading: () => null });

export function PipelineStory({ steps, topK, facts }: { steps: StoryStep[]; topK: number; facts: SceneFacts }) {
  const ref = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const hydrated = useHydrated();
  const reduced = useReducedMotionPref();
  const webgl = useWebGL();
  const [active, setActive] = useState(0);
  // The 3D code is fetched only when the section is about to scroll into view.
  const near = useInView(ref, { once: true, margin: '800px 0px' });
  // The scene renders only while its stage is on screen.
  const onScreen = useInView(stage);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const progress = useTransform(scrollYProgress, [0, 1], [0, steps.length - 1]);
  useMotionValueEvent(progress, 'change', (v) => setActive(Math.round(v)));

  // Reduced motion: no scroll-driven scene, just the drawing and the six steps as a list.
  if (hydrated && reduced) {
    return (
      <div data-testid="pipeline-reduced">
        <div className="panel relative mx-auto max-w-3xl p-4 pt-11">
          <Provenance kind="illustration" className="absolute right-3 top-3" />
          <PipelineFigure topK={topK} facts={facts} />
        </div>
        <ol className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {steps.map((s, i) => (
            <li key={s.title} className="border-t border-rule pt-4">
              <h3 className="text-2xl">
                <span className="fig mr-2 text-base text-ledger">{i + 1}</span>
                {s.title}
              </h3>
              <p className="mt-2 text-soft">{s.body}</p>
              <p className="fig mt-2 text-sm text-ledger">{s.fact}</p>
            </li>
          ))}
        </ol>
      </div>
    );
  }

  const use3d = hydrated && webgl && near;
  return (
    <div ref={ref} className="relative lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-10">
      <div ref={stage} className="sticky top-14 z-10 h-[40svh] bg-ink lg:order-2 lg:h-[calc(100svh-3.5rem)]">
        <div className="relative flex h-full items-center justify-center border-b border-rule lg:border-0">
          <Provenance kind="illustration" className="absolute right-0 top-3 z-10" />
          {use3d ? (
            <div className="scene-stage absolute inset-0 overflow-hidden" aria-hidden="true">
              <FilingScene progress={progress} topK={topK} facts={facts} active={onScreen} />
            </div>
          ) : (
            <div className="flex h-full w-full max-w-2xl items-center py-8 lg:py-12">
              <PipelineFigure topK={topK} facts={facts} active={hydrated ? active : -1} className="max-h-full" />
            </div>
          )}
          <p className="fig absolute bottom-2 left-0 text-xs text-muted" aria-hidden="true">
            {String(active + 1).padStart(2, '0')} / {String(steps.length).padStart(2, '0')} {steps[active]?.title}
          </p>
        </div>
      </div>
      <ol className="lg:order-1">
        {steps.map((s, i) => (
          <li key={s.title} className="flex min-h-[62svh] items-center lg:min-h-[78svh]" aria-current={active === i ? 'step' : undefined}>
            <div className={`border-l-2 pl-5 transition-[opacity,border-color] duration-300 ${active === i ? 'border-ledger opacity-100' : 'border-rule opacity-80'}`}>
              <p className="fig text-sm text-ledger">Step {i + 1} of {steps.length}</p>
              <h3 className="mt-1 text-[clamp(1.7rem,3vw,2.4rem)]">{s.title}</h3>
              <p className="mt-3 max-w-md text-soft">{s.body}</p>
              <p className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                <Provenance kind="measured" />
                <span className="fig text-paper">{s.fact}</span>
              </p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

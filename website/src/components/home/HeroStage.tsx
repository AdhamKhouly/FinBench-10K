'use client';

import dynamic from 'next/dynamic';
import { type ReactNode, useRef } from 'react';
import { Stage3D } from '@/components/stage3d/Stage3D';
import type { SceneFacts } from '@/components/story/sceneTextures';
import type { Orbit } from './HeroScene';

const HeroScene = dynamic(() => import('./HeroScene'), { ssr: false, loading: () => null });

/** The hero's picture: the 3D still life where it can run, else the graded photograph and typeset statement
 *  passed in as `fallback`. The two buttons turn the scene for anyone not using a pointer. */
export function HeroStage({ facts, fallback, className = '' }: { facts: SceneFacts; fallback: ReactNode; className?: string }) {
  const orbit = useRef<Orbit>({ yaw: 0, pitch: 0 });
  const turn = (d: number) => {
    orbit.current.yaw = Math.min(0.55, Math.max(-0.55, orbit.current.yaw + d));
  };
  return (
    <div className={`group/hero relative ${className}`}>
      <Stage3D
        className="h-full"
        mount="idle"
        grab
        testId="hero-stage"
        label={`A still life: Costco's annual report on a desk under a lamp, open at the income statement, with the row ${facts.target} ${facts.value.toLocaleString('en-US')} picked out in amber light.`}
        fallback={fallback}
      >
        {({ active, onReady }) => <HeroScene facts={facts} orbit={orbit} active={active} onReady={onReady} />}
      </Stage3D>
      <div className="pointer-events-none absolute bottom-4 right-4 z-10 hidden items-center gap-1 opacity-0 transition-opacity duration-700 group-has-[[data-ready=true]]/hero:flex group-has-[[data-ready=true]]/hero:opacity-100 sm:right-6" data-testid="hero-controls">
        <span className="fig mr-2 text-[0.68rem] text-muted">Drag to turn the filing</span>
        <button type="button" className="btn pointer-events-auto min-h-9 min-w-9 px-0" aria-label="Turn the scene to the left" onClick={() => turn(-0.22)}>
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M9 2 4 7l5 5" fill="none" stroke="currentColor" strokeWidth="1.5" /></svg>
        </button>
        <button type="button" className="btn pointer-events-auto min-h-9 min-w-9 px-0" aria-label="Turn the scene to the right" onClick={() => turn(0.22)}>
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="m5 2 5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.5" /></svg>
        </button>
      </div>
    </div>
  );
}

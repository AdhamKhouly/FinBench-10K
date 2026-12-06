'use client';

import type { ComponentType } from 'react';
import type { SceneKey } from './DeskScene';
import { Frame, Kicker, s, Title, type SlideProps } from './parts';
import { S1, S2, S3 } from './slides/Question';
import { S4, S5, S6 } from './slides/Ways';
import { S7, S8, S9, S10, S11 } from './slides/Study';
import { S12, S13, S14, S15, S16 } from './slides/Results';
import { S17, S18 } from './slides/Takeaways';

/** One composition per slide id in deck.json. */
const COMPOSITIONS: Record<string, ComponentType<SlideProps>> = {
  'one-simple-question': S1,
  'why-it-matters': S2,
  'meet-the-filing': S3,
  'no-information': S4,
  'give-everything': S5,
  'relevant-part': S6,
  'research-question': S7,
  'our-benchmark': S8,
  'five-experiments': S9,
  'how-it-works': S10,
  'how-we-judge': S11,
  'accuracy-results': S12,
  'efficiency-results': S13,
  'where-rag-struggled': S14,
  'oracle-result': S15,
  'capacity-limitation': S16,
  'learned-and-limits': S17,
  'final-takeaway': S18,
};

/** Slides that put the shared 3D desk behind them, and the state of the desk for each. */
export const SCENES: Record<string, SceneKey> = {
  'one-simple-question': 'desk',
  'no-information': 'empty',
  'give-everything': 'handover',
  'relevant-part': 'chunks',
  'how-it-works': 'pipeline',
};

/** The photograph each slide shows first, so the player can preload the next one. */
export const SLIDE_PHOTO: Record<string, { name: string; sizes: string }> = {
  'one-simple-question': { name: 'desk-lamp-night', sizes: '(max-width: 640px) 100vw, 1200px' },
  'meet-the-filing': { name: 'printed-accounts-1895', sizes: '(max-width: 640px) 50vw, 480px' },
  'give-everything': { name: 'hand-turning-page', sizes: '(max-width: 640px) 1px, 720px' },
  'research-question': { name: 'contract-lamplight', sizes: '(max-width: 640px) 1px, 420px' },
  'our-benchmark': { name: 'warehouse-racking', sizes: '(max-width: 640px) 45vw, 400px' },
  'how-we-judge': { name: 'hand-checklist', sizes: '(max-width: 640px) 1px, 420px' },
  'oracle-result': { name: 'glasses-on-page', sizes: '(max-width: 640px) 1px, 480px' },
  'learned-and-limits': { name: 'account-book-1766', sizes: '(max-width: 640px) 1px, 300px' },
  'final-takeaway': { name: 'library-hall-night', sizes: '(max-width: 640px) 100vw, 1200px' },
};

function Generic(p: SlideProps) {
  return (
    <Frame p={p} surface="night">
      <div className={s.left} style={{ width: 'auto', right: 'var(--pad)' }}>
        <Kicker slide={p.slide} />
        <Title>{p.slide.title}</Title>
        <div className={s.lede}>{p.slide.body?.map((b) => <p key={b}>{b}</p>)}</div>
      </div>
    </Frame>
  );
}

export function Slide(props: SlideProps) {
  const C = COMPOSITIONS[props.slide.id] ?? Generic;
  return <C {...props} />;
}

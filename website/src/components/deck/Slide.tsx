'use client';

import type { ComponentType } from 'react';
import type { SceneKey } from './DeskScene';
import { Frame, Head, s, type SlideProps } from './parts';
import { SData, SHard, SQuestions, STitle } from './slides/Intro';
import { SChecks, SExperiments, SPipeline, SRag, SSteps } from './slides/Method';
import { SAccuracy, SCost, SGrid, SProblems } from './slides/Results';
import { SConclusion, SLearned, SLimits } from './slides/Takeaways';
import { SScreenshots, STable, STradeoff } from './slides/Extra';

export { surfaceFor } from './parts';

/** One composition per visual.type in deck.json, so slides can be reordered or renamed without code changes. */
const COMPOSITIONS: Record<string, ComponentType<SlideProps>> = {
  title: STitle,
  'hard-cases': SHard,
  document: SData,
  questions: SQuestions,
  'experiment-grid': SExperiments,
  chunks: SRag,
  pipeline: SPipeline,
  steps: SSteps,
  checks: SChecks,
  'accuracy-chart': SAccuracy,
  'efficiency-panels': SCost,
  'question-grid': SGrid,
  'big-number': SProblems,
  conclusion: SConclusion,
  tradeoff: STradeoff,
  table: STable,
  screenshots: SScreenshots,
};

/** Slides that put the shared 3D scene behind them, and the state of the scene for each. */
export const SCENES: Record<string, SceneKey> = {
  'can-ai-answer': 'desk',
  'how-rag-works': 'chunks',
  'how-we-built-it': 'pipeline',
};

/** The photograph each slide shows first, so the player can preload the next one. */
export const SLIDE_PHOTO: Record<string, { name: string; sizes: string }> = {};

function Generic(p: SlideProps) {
  return (
    <Frame p={p}>
      <Head p={p} className={s.head} />
    </Frame>
  );
}

export function Slide(props: SlideProps) {
  const v = props.slide.visual as Record<string, unknown> | undefined;
  const type = typeof v?.type === 'string' ? v.type : '';
  const C = type === 'takeaways' ? (Array.isArray(v?.groups) ? SLimits : SLearned) : COMPOSITIONS[type] ?? Generic;
  return <C {...props} />;
}

// The whole project in the order we did it, from planning to publishing. A plain ordered list (no script),
// so it reads well with a screen reader and without JavaScript. Counts come from metrics.json; the full
// walkthrough lives in docs/HOW_WE_DID_IT.md in the repository.
import type { ReactNode } from 'react';
import { REPO_URL } from '@/lib/site';

export type ProjectStep = { title: string; body: ReactNode; tool: string; output: string; when?: string };

export function ProjectSteps({ steps }: { steps: ProjectStep[] }) {
  return (
    <ol className="grid gap-px overflow-hidden rounded-md border border-rule bg-[var(--line)] md:grid-cols-2 xl:grid-cols-3" data-testid="project-steps">
      {steps.map((s, i) => (
        <li key={s.title} className="flex flex-col bg-[var(--surface)] p-5 sm:p-6">
          <p className="flex items-baseline justify-between gap-3">
            <span className="fig text-[1.6rem] leading-none text-signal" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
            {s.when ? <span className="small text-right">{s.when}</span> : null}
          </p>
          <h3 className="mt-4 text-[1.08rem] font-medium leading-snug">
            <span className="sr-only">Step {i + 1}: </span>{s.title}
          </h3>
          <p className="mt-2 text-[0.92rem] text-soft">{s.body}</p>
          <dl className="mt-auto pt-5 text-[0.8rem]">
            <div className="flex gap-2 border-t border-rule py-1.5"><dt className="w-14 shrink-0 text-muted">Tool</dt><dd className="min-w-0 text-fg">{s.tool}</dd></div>
            <div className="flex gap-2 border-t border-rule py-1.5"><dt className="w-14 shrink-0 text-muted">Output</dt><dd className="fig min-w-0 break-words text-fg">{s.output}</dd></div>
          </dl>
        </li>
      ))}
    </ol>
  );
}

export const STEPS_DOC_URL = `${REPO_URL}/blob/main/docs/HOW_WE_DID_IT.md`;
export const GUIDE_URL = `${REPO_URL}/blob/main/docs/EXPERIMENT_GUIDE.md`;

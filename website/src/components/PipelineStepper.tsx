'use client';

import { useState } from 'react';
import { Icon, type IconName } from '@/components/icons';

export interface Stage { title: string; summary: string; detail: string[]; workflows: string[] }

export function PipelineStepper({ stages, workflows, icons = [] }: { stages: Stage[]; workflows: { id: string; name: string; covers: number[] }[]; icons?: IconName[] }) {
  const [i, setI] = useState(0);
  const s = stages[i];
  if (!s) return null;
  return (
    <div>
      <div className="overflow-x-auto pb-2">
        <div className="min-w-[46rem]">
          <ol className="grid grid-cols-6 gap-2" aria-label="Pipeline stages">
            {stages.map((st, k) => (
              <li key={st.title} className="relative">
                <button
                  type="button"
                  onClick={() => setI(k)}
                  aria-pressed={i === k}
                  aria-controls="stage-detail"
                  className="btn h-full w-full flex-col !items-start !justify-start !gap-1 !px-3 !py-3 text-left"
                >
                  <span className="flex w-full items-center justify-between">
                    <span className="fig text-xs opacity-80">{k + 1}</span>
                    {icons[k] ? <Icon name={icons[k]} size={17} className="opacity-85" /> : null}
                  </span>
                  <span className="text-[0.92rem] leading-tight">{st.title}</span>
                </button>
                {k < stages.length - 1 ? <span aria-hidden="true" className="absolute -right-2 top-1/2 z-10 h-px w-2 bg-ledger" /> : null}
              </li>
            ))}
          </ol>
          <ul className="mt-3 grid gap-1.5" aria-label="Which workflow covers which stage">
            {workflows.map((w) => {
              const from = Math.min(...w.covers) + 1;
              const to = Math.max(...w.covers) + 2;
              const on = w.covers.includes(i);
              return (
                <li key={w.id} className="grid grid-cols-6 gap-2">
                  <span
                    style={{ gridColumn: `${from} / ${to}` }}
                    className={`rounded-sm border px-3 py-1.5 text-sm transition-colors ${on ? 'border-ledger bg-ledger/15 text-paper' : 'border-rule text-muted'}`}
                  >
                    <span className="fig mr-2 text-ledger">{w.id}</span>
                    {w.name}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
      <div id="stage-detail" className="panel mt-5 p-5 sm:p-6" aria-live="polite" data-testid="stage-detail">
        <p className="fig text-sm text-ledger">Stage {i + 1} of {stages.length} / {s.workflows.join(', ')}</p>
        <h3 className="mt-1 flex items-center gap-2.5 text-2xl">
          {icons[i] ? <Icon name={icons[i]} size={22} className="text-ledger" /> : null}
          {s.title}
        </h3>
        <p className="mt-2 max-w-3xl text-lg text-paper">{s.summary}</p>
        <ul className="mt-4 grid max-w-3xl gap-2 text-soft">
          {s.detail.map((d) => (
            <li key={d} className="border-l border-rule pl-3">{d}</li>
          ))}
        </ul>
        <div className="mt-5 flex gap-2">
          <button type="button" className="btn" onClick={() => setI((v) => Math.max(0, v - 1))} disabled={i === 0}><Icon name="arrow-left" size={16} />Previous stage</button>
          <button type="button" className="btn" onClick={() => setI((v) => Math.min(stages.length - 1, v + 1))} disabled={i === stages.length - 1}>Next stage<Icon name="arrow-right" size={16} /></button>
        </div>
      </div>
    </div>
  );
}

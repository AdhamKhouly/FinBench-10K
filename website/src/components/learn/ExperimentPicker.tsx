'use client';

/* E0 to E4 as an open-book exam. For each set-up: the analogy, what the model actually received for question
 * C01, and the recorded input tokens of C01's first attempt (measured, passed in from the server). */

import { type ReactNode, useState } from 'react';
import { Chip } from '@/components/ds';

export interface ExpCard {
  id: string;
  name: string;
  exam: string;
  gets: ReactNode;
  model: string;
  tokens: number | null;
  preview: ReactNode;
}

const nf = new Intl.NumberFormat('en-US');

export function ExperimentPicker({ cards, maxTokens }: { cards: ExpCard[]; maxTokens: number }) {
  const [id, setId] = useState('E3');
  const c = cards.find((x) => x.id === id) ?? cards[0]!;
  return (
    <div data-testid="experiment-picker" data-exp={c.id}>
      <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="Choose an experiment">
        {cards.map((x) => (
          <button key={x.id} type="button" aria-pressed={x.id === c.id} onClick={() => setId(x.id)} data-testid={`exp-${x.id}`}
            className={`rounded-[4px] border px-2 py-2 text-center ${x.id === c.id ? 'border-[var(--signal-text)] bg-[color-mix(in_srgb,var(--color-accent)_14%,transparent)] text-fg' : 'border-rule text-soft hover:border-[var(--line-strong)]'}`}>
            <span className="fig block text-[1rem] font-medium">{x.id}</span>
            <span className="hidden text-[0.72rem] leading-tight sm:block">{x.name}</span>
          </button>
        ))}
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]" aria-live="polite">
        <div>
          <p className="label">{c.id} &middot; {c.name}</p>
          <p className="display-s mt-2">{c.exam}</p>
          <p className="mt-3 text-soft">{c.gets}</p>
          <p className="mt-3 text-[0.85rem] text-muted">Model: {c.model}</p>
        </div>
        <div className="min-w-0">
          <p className="label mb-2">What the model received for C01 (Costco total revenue)</p>
          <div className="sheet fig max-h-56 overflow-auto px-3.5 py-3 text-[0.72rem] leading-relaxed" tabIndex={0}>{c.preview}</div>
          <div className="mt-4">
            <p className="flex justify-between text-[0.8rem]"><span className="text-soft">Input tokens, first attempt at C01</span><span className="fig text-fg">{c.tokens == null ? 'n/a' : nf.format(c.tokens)}</span></p>
            <div className="mt-1.5 h-2.5 w-full bg-[var(--line)]" aria-hidden="true"><div className="h-full bg-[var(--signal-text)]" style={{ width: `${c.tokens ? Math.max(0.8, (c.tokens / maxTokens) * 100) : 0}%` }} /></div>
            <p className="caption !max-w-none">Recorded by Vertex AI for each request. <Chip kind="measured" className="ml-1" /></p>
          </div>
        </div>
      </div>
    </div>
  );
}

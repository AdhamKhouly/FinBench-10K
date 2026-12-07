'use client';

/* Embeddings with made-up numbers. Four short sentences get invented three-number "embeddings"; the visitor
 * picks one as the question and sees the cosine similarity to the others, worked out from those invented
 * numbers. The arithmetic is real; the vectors are not from any model. */

import { useState } from 'react';
import { Chip } from '@/components/ds';

const ITEMS = [
  { id: 'q', text: 'What was Costco’s total revenue?', v: [0.9, 0.3, 0.1] },
  { id: 'a', text: 'Total revenue: net sales plus membership fees.', v: [0.85, 0.4, 0.15] },
  { id: 'b', text: 'Sales increased 8% in core merchandise.', v: [0.6, 0.7, 0.1] },
  { id: 'c', text: 'Warehouse properties and leases.', v: [0.1, 0.2, 0.95] },
];
const cos = (a: number[], b: number[]) => {
  const dot = a.reduce((s, x, i) => s + x * b[i]!, 0);
  const n = (x: number[]) => Math.sqrt(x.reduce((s, y) => s + y * y, 0));
  return dot / (n(a) * n(b));
};

export function EmbeddingDemo() {
  const [q, setQ] = useState('q');
  const query = ITEMS.find((x) => x.id === q)!;
  const ranked = ITEMS.filter((x) => x.id !== q).map((x) => ({ ...x, s: cos(query.v, x.v) })).sort((a, b) => b.s - a.s);
  return (
    <div data-testid="embedding-demo">
      <p className="label mb-3">Pick the sentence to search with</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {ITEMS.map((x) => (
          <button key={x.id} type="button" aria-pressed={x.id === q} onClick={() => setQ(x.id)}
            className={`rounded-[4px] border px-3 py-2 text-left text-[0.85rem] ${x.id === q ? 'border-[var(--signal-text)] bg-[color-mix(in_srgb,var(--color-accent)_14%,transparent)] text-fg' : 'border-rule text-soft hover:border-[var(--line-strong)]'}`}>
            {x.text}
            <span className="fig mt-1 block text-[0.72rem] text-muted">[{x.v.join(', ')}]</span>
          </button>
        ))}
      </div>
      <table className="table-set mt-5 w-full text-[0.82rem]">
        <caption className="sr-only">Similarity of the other sentences to the chosen one</caption>
        <thead><tr><th scope="col" className="!text-left">Other sentence</th><th scope="col">Cosine similarity</th></tr></thead>
        <tbody>
          {ranked.map((x) => (
            <tr key={x.id}><td className="!whitespace-normal !text-left">{x.text}</td><td className="fig">{x.s.toFixed(2)}</td></tr>
          ))}
        </tbody>
      </table>
      <p className="caption !max-w-none mt-3"><Chip kind="illustration" className="mr-2" />We made up these three-number lists so you can see the idea. The scores are worked out from them correctly, but real embeddings come from the model and have 768 numbers each.</p>
    </div>
  );
}

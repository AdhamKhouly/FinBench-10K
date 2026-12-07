'use client';

/* Chunking with overlap, scaled down so it fits on screen: chunks of 200 characters that share their last 40
 * with the next one (the same 5-to-1 ratio as our real 1,000 and 200). The text is a real passage from our
 * saved copy of Costco's report. Our real code also cuts only between lines; this demo cuts anywhere. */

import { useState } from 'react';
import { Chip } from '@/components/ds';

const SIZE = 200;
const OVER = 40;

export function ChunkDemo({ text }: { text: string }) {
  const starts: number[] = [];
  for (let s = 0; s < text.length; s += SIZE - OVER) {
    starts.push(s);
    if (s + SIZE >= text.length) break;
  }
  const [k, setK] = useState(1);
  const i = Math.min(k, starts.length - 1);
  const a = starts[i]!;
  const b = Math.min(text.length, a + SIZE);
  const prevEnd = i > 0 ? Math.min(text.length, starts[i - 1]! + SIZE) : a;
  return (
    <div data-testid="chunk-demo" data-chunk={i + 1}>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="btn !min-h-9 !px-3" onClick={() => setK(Math.max(0, i - 1))} disabled={i === 0}>Previous chunk</button>
        <button type="button" className="btn !min-h-9 !px-3" onClick={() => setK(Math.min(starts.length - 1, i + 1))} disabled={i === starts.length - 1} data-testid="chunk-next">Next chunk</button>
        <span className="fig text-[0.85rem] text-soft" aria-live="polite">Chunk {i + 1} of {starts.length}</span>
      </div>
      <p className="sheet fig mt-4 px-3.5 py-3 text-[0.78rem] leading-[1.9]">
        <span className="text-muted">{text.slice(0, a)}</span>
        {i > 0 ? <mark className="rounded-[2px] bg-[color-mix(in_srgb,var(--color-accent)_35%,transparent)] text-fg" data-testid="chunk-overlap">{text.slice(a, prevEnd)}</mark> : null}
        <mark className="rounded-[2px] bg-[color-mix(in_srgb,var(--color-accent)_14%,transparent)] text-fg">{text.slice(prevEnd, b)}</mark>
        <span className="text-muted">{text.slice(b)}</span>
      </p>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[0.82rem] text-soft">
        <li><span className="mr-1.5 inline-block h-3 w-3 align-[-2px] bg-[color-mix(in_srgb,var(--color-accent)_14%,transparent)]" />this chunk</li>
        <li><span className="mr-1.5 inline-block h-3 w-3 align-[-2px] bg-[color-mix(in_srgb,var(--color-accent)_35%,transparent)]" />overlap: also the end of the previous chunk</li>
      </ul>
      <p className="caption !max-w-none mt-3"><Chip kind="illustration" className="mr-2" />Real text from Costco&rsquo;s report, cut at a smaller scale (chunks of {SIZE} characters with a {OVER}-character overlap, the same 5-to-1 ratio as our real 1,000 and 200).</p>
    </div>
  );
}

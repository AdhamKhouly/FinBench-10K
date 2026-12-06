'use client';

import { useState } from 'react';
import { FilingPage, type FilingLine, type LineMark } from '@/components/filing/FilingPage';
import { int } from '@/lib/format';

export interface Candidate {
  key: string;
  /** Row label as printed in the filing. */
  label: string;
  /** Where the row sits, in words. */
  where: string;
  value: string;
  line: number;
  right: boolean;
  note: string;
}

/** The same filing holds several numbers that look like "revenue". Choosing one lights its row on the page. */
export function PlausibleNumbers({ title, totalLines, candidates, statement, segment }: { title: string; totalLines: number; candidates: Candidate[]; statement: FilingLine[]; segment: FilingLine[] }) {
  const [key, setKey] = useState(candidates.find((c) => c.right)?.key ?? candidates[0]?.key ?? '');
  const chosen = candidates.find((c) => c.key === key);
  const marks: Record<number, LineMark> = chosen ? { [chosen.line]: chosen.right ? 'right' : 'wrong' } : {};
  return (
    <div className="grid-12 gap-y-10" data-testid="plausible" data-chosen={key}>
      <div className="lg:col-span-5">
        <div role="radiogroup" aria-label="Three figures in the filing that could be taken for Costco's revenue" className="border-t border-[var(--line-strong)]">
          {candidates.map((c) => {
            const on = c.key === key;
            return (
              <button
                key={c.key}
                type="button"
                role="radio"
                aria-checked={on}
                data-candidate={c.key}
                onClick={() => setKey(c.key)}
                className="group relative block w-full border-b border-rule py-5 pl-5 text-left transition-colors hover:bg-surface-2"
              >
                <span aria-hidden="true" className={`absolute inset-y-0 left-0 w-[3px] origin-top transition-transform duration-500 ${on ? 'scale-y-100' : 'scale-y-0'} ${c.right ? 'bg-amber' : 'bg-vermilion'}`} />
                <span className="flex items-baseline justify-between gap-4">
                  <span className={`numeral text-[clamp(2.2rem,4.4vw,3.6rem)] ${on ? 'text-fg' : 'text-muted'} transition-colors`}>{c.value}</span>
                  <span className="fig shrink-0 text-xs text-muted">line {int(c.line)}</span>
                </span>
                <span className="mt-2 block text-[0.95rem] font-medium text-fg">{c.label}<span className="font-normal text-muted">, {c.where}</span></span>
              </button>
            );
          })}
        </div>
        <p className="mt-5 min-h-[4.5rem] max-w-md text-[0.95rem] text-soft" aria-live="polite" data-testid="plausible-note">
          <strong className={`mr-2 font-medium ${chosen?.right ? 'text-good' : 'text-bad'}`}>{chosen?.right ? 'The answer.' : 'Not the answer.'}</strong>
          {chosen?.note}
        </p>
      </div>
      <div className="lg:col-span-7 lg:col-start-6 lg:pl-6">
        <FilingPage title={title} lines={statement} totalLines={totalLines} marks={marks} highlightEvidence={false} className="relative z-10" />
        <FilingPage title={`${title}, Note 11`} lines={segment} totalLines={totalLines} marks={marks} highlightEvidence={false} className="relative -mt-3 ml-3 sm:ml-14 lg:-mr-6" />
      </div>
    </div>
  );
}

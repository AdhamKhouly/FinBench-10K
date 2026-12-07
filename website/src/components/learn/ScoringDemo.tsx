'use client';

/* How our scorer would grade some possible answers. The answers are examples we wrote (none of them is a
 * recorded model response); the grading follows the real rules in workflows/src/scorer.js and the answer-key
 * rows for C01 (Costco total revenue, 303,154 USD millions, GAAP reported, tolerance ±0.5) and C04 (not
 * disclosed). Each verdict below was traced through the scorer by hand. */

import { useState } from 'react';
import { Chip } from '@/components/ds';
import { Icon } from '@/components/icons';

type Check = { name: string; ok: boolean | null; note: string };
type Choice = { id: string; qid: 'C01' | 'C04'; title: string; json: string; outcome: string; checks: Check[]; why: string };

const C01_Q = 'What was Costco’s total revenue for fiscal 2026, in millions of U.S. dollars?';
const C04_Q = 'What was the operating income of Costco’s e-commerce business in fiscal 2026, in millions of U.S. dollars?';
const v = (label: string, value: string, unit = 'USD_millions', basis = 'GAAP_reported') =>
  `{ "answerable": true, "company": "Costco", "fiscal_period": "FY2026",\n  "values": [{ "label": "${label}", "company": "Costco", "period": "FY2026",\n              "value": ${value}, "unit": "${unit}", "basis": "${basis}" }] }`;

const CHOICES: Choice[] = [
  {
    id: 'correct', qid: 'C01', title: 'Total revenue: 303,154', json: v('Total revenue', '303154'), outcome: 'CORRECT',
    checks: [
      { name: 'Matched to the key by label, company and year', ok: true, note: '“Total revenue”, Costco, FY2026' },
      { name: 'Value within ±0.5', ok: true, note: '303,154' },
      { name: 'Unit', ok: true, note: 'USD millions' },
      { name: 'Accounting basis', ok: true, note: 'GAAP reported' },
    ],
    why: 'Every check passes, so the figure scores 1 out of 1.',
  },
  {
    id: 'net-sales', qid: 'C01', title: 'Net sales: 297,247', json: v('Net sales', '297247'), outcome: 'CONFIDENT_ERROR',
    checks: [
      { name: 'Matched to the key by label, company and year', ok: false, note: 'The key rejects any figure labelled “net sales” as total revenue' },
      { name: 'Value within ±0.5', ok: null, note: 'Not checked: nothing was matched' },
    ],
    why: 'The number is real (it is on the same income statement), but it answers a different question. Net sales leave out the $5,907 million of membership fees. The total revenue figure is missing, so the score is 0. A wrong figure stated as the answer is a confident error.',
  },
  {
    id: 'wrong-value', qid: 'C01', title: 'Total revenue: 297,247', json: v('Total revenue', '297247'), outcome: 'CONFIDENT_ERROR',
    checks: [
      { name: 'Matched to the key by label, company and year', ok: true, note: 'Labelled total revenue' },
      { name: 'Value within ±0.5', ok: false, note: '297,247 is 5,907 too low' },
    ],
    why: 'Same number, but now it is called total revenue, so it is matched and graded. The value is wrong, so the score is 0: a confident error.',
  },
  {
    id: 'scale', qid: 'C01', title: 'Total revenue: 303.154 (billions written as millions)', json: v('Total revenue', '303.154'), outcome: 'CONFIDENT_ERROR',
    checks: [
      { name: 'Matched to the key by label, company and year', ok: true, note: 'Labelled total revenue' },
      { name: 'Value within ±0.5', ok: false, note: '303.154 million is a thousand times too small' },
    ],
    why: 'The digits are right but the scale is wrong: $303.154 billion written in a field that means millions. The scorer marks the value wrong and adds the hint “unit or scale error”. Score 0, confident error.',
  },
  {
    id: 'basis', qid: 'C01', title: 'Total revenue: 303,154, labelled non-GAAP', json: v('Total revenue', '303154', 'USD_millions', 'non_GAAP'), outcome: 'CONFIDENT_ERROR',
    checks: [
      { name: 'Matched to the key by label, company and year', ok: true, note: 'Labelled total revenue' },
      { name: 'Value within ±0.5', ok: true, note: '303,154' },
      { name: 'Unit', ok: true, note: 'USD millions' },
      { name: 'Accounting basis', ok: false, note: 'Total revenue is a GAAP figure, not non-GAAP' },
    ],
    why: 'Right number, wrong accounting label. C01 has only one figure, so the score is 0. On N02, which has four figures, the same kind of slip cost only part of the score (partially correct).',
  },
  {
    id: 'refuse', qid: 'C01', title: '“The report doesn’t say”', json: '{ "answerable": false, "values": [],\n  "answer_text": "The provided context does not contain this figure." }', outcome: 'FALSE_ABSTAIN',
    checks: [{ name: 'Should the model answer?', ok: false, note: 'Yes: the report does contain total revenue' }],
    why: 'Declining is honest, and much safer than guessing, but the answer was there. We count it as a miss: it failed to answer an answerable question.',
  },
  {
    id: 'c04-refuse', qid: 'C04', title: 'C04: “Costco doesn’t report this”', json: '{ "answerable": false, "values": [],\n  "answer_text": "The filing does not disclose operating income for the e-commerce business." }', outcome: 'CORRECT_ABSTAIN',
    checks: [
      { name: 'Should the model answer?', ok: true, note: 'No: the figure is not in the report' },
      { name: 'No numbers given', ok: true, note: 'values is empty and the text has no figure' },
    ],
    why: 'For C04 the right answer is to decline. If the model had given a number, it would have been a confident error.',
  },
];

export function ScoringDemo({ outcomeLabels }: { outcomeLabels: Record<string, string> }) {
  const [id, setId] = useState('correct');
  const c = CHOICES.find((x) => x.id === id)!;
  const good = c.outcome === 'CORRECT' || c.outcome === 'CORRECT_ABSTAIN';
  return (
    <div data-testid="scoring-demo" data-outcome={c.outcome}>
      <fieldset>
        <legend className="label mb-3">Pick a possible answer</legend>
        <div className="flex flex-wrap gap-2">
          {CHOICES.map((x) => (
            <button key={x.id} type="button" aria-pressed={x.id === id} onClick={() => setId(x.id)} data-testid={`score-${x.id}`}
              className={`rounded-[4px] border px-3 py-1.5 text-left text-[0.82rem] ${x.id === id ? 'border-[var(--signal-text)] bg-[color-mix(in_srgb,var(--color-accent)_14%,transparent)] text-fg' : 'border-rule text-soft hover:border-[var(--line-strong)]'}`}>
              {x.title}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className="min-w-0">
          <p className="text-[0.9rem] text-fg"><span className="fig text-signal">{c.qid}</span> {c.qid === 'C01' ? C01_Q : C04_Q}</p>
          <p className="label mt-4">The answer, in our JSON format</p>
          <pre className="sheet fig mt-2 overflow-x-auto px-3.5 py-3 text-[0.7rem] leading-relaxed" tabIndex={0}>{c.json}</pre>
          <p className="caption !max-w-none"><Chip kind="illustration" className="mr-2" />An example answer we wrote, graded by our real rules. Note it is valid JSON either way: a tidy format doesn&rsquo;t make an answer right.</p>
        </div>
        <div className="min-w-0" aria-live="polite">
          <ul className="grid gap-2 text-[0.88rem]">
            {c.checks.map((k) => (
              <li key={k.name} className="flex items-start gap-2.5">
                <Icon name={k.ok === null ? 'arrow-right' : k.ok ? 'circle-check' : 'x'} size={17} className={`mt-0.5 shrink-0 ${k.ok === null ? 'text-muted' : k.ok ? 'text-good' : 'text-bad'}`} />
                <span><b className="font-medium">{k.name}</b><span className="block text-soft">{k.note}</span></span>
              </li>
            ))}
          </ul>
          <p className={`mt-5 inline-flex rounded-full border px-3 py-1 text-[0.85rem] font-medium ${good ? 'border-[var(--good)] text-good' : 'border-[var(--bad)] text-bad'}`} data-testid="score-outcome">{outcomeLabels[c.outcome] ?? c.outcome}</p>
          <p className="mt-3 text-soft">{c.why}</p>
        </div>
      </div>
    </div>
  );
}

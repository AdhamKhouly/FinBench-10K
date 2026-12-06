import type { ReactNode } from 'react';

/** Says where a figure or picture comes from: a measured value or an explanatory drawing. */
export function Provenance({ kind, className = '' }: { kind: 'measured' | 'illustration'; className?: string }) {
  const measured = kind === 'measured';
  return <span className={`chip ${measured ? 'chip-measured' : 'chip-illustration'} ${className}`}>{measured ? 'Measured' : 'Illustration'}</span>;
}

export function PageIntro({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="wrap pb-8 pt-14 md:pt-24">
      <h1 className="display-l max-w-5xl">{title}</h1>
      <div className="prose-fb lede mt-6">{children}</div>
    </div>
  );
}

export function Section({ id, title, lead, children, className = '' }: { id?: string; title: string; lead?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section id={id} aria-labelledby={id ? `${id}-h` : undefined} className={`wrap py-10 md:py-14 ${className}`}>
      <h2 id={id ? `${id}-h` : undefined} className="section-rule display-m max-w-3xl">
        {title}
      </h2>
      {lead ? <div className="prose-fb mt-3">{lead}</div> : null}
      <div className="mt-7">{children}</div>
    </section>
  );
}

const OUTCOME_STYLE: Record<string, string> = {
  CORRECT: 'bg-ledger text-ink',
  CORRECT_ABSTAIN: 'bg-ledger/25 text-ledger ring-1 ring-inset ring-ledger',
  FALSE_ABSTAIN: 'bg-amber text-ink',
  PARTIAL: 'bg-amber/25 text-amber ring-1 ring-inset ring-amber',
  CONFIDENT_ERROR: 'bg-fail text-ink',
  EXEC_FAIL: 'hatch text-soft ring-1 ring-inset ring-rule',
};
export const outcomeClass = (o: string): string => OUTCOME_STYLE[o] ?? 'bg-ink-3 text-soft';

export function Stat({ label, value, note, tone = 'paper' }: { label: string; value: ReactNode; note?: ReactNode; tone?: 'paper' | 'ledger' | 'amber' }) {
  const color = tone === 'ledger' ? 'text-ledger' : tone === 'amber' ? 'text-amber' : 'text-paper';
  return (
    <div className="border-t border-rule pt-3">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className={`fig mt-1 text-[1.7rem] leading-tight ${color}`}>{value}</dd>
      {note ? <dd className="mt-1 text-sm text-muted">{note}</dd> : null}
    </div>
  );
}

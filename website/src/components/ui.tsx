import type { ReactNode } from 'react';

/** Says where a figure or picture comes from: a measured value or an explanatory drawing. */
export function Provenance({ kind, className = '' }: { kind: 'measured' | 'illustration'; className?: string }) {
  const measured = kind === 'measured';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[0.72rem] font-medium leading-5 ${
        measured ? 'border-ledger/50 text-ledger' : 'border-amber/50 text-amber'
      } ${className}`}
    >
      <span aria-hidden="true" className={`h-1.5 w-1.5 ${measured ? 'rounded-full bg-ledger' : 'rotate-45 bg-amber'}`} />
      {measured ? 'Measured' : 'Illustration'}
    </span>
  );
}

export function PageIntro({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="wrap pb-8 pt-12 md:pt-20">
      <h1 className="max-w-4xl text-[clamp(2.2rem,5.2vw,4rem)]">{title}</h1>
      <div className="prose-fb mt-5 text-lg">{children}</div>
    </div>
  );
}

export function Section({ id, title, lead, children, className = '' }: { id?: string; title: string; lead?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section id={id} aria-labelledby={id ? `${id}-h` : undefined} className={`wrap py-10 md:py-14 ${className}`}>
      <h2 id={id ? `${id}-h` : undefined} className="section-rule max-w-3xl text-[clamp(1.6rem,3.2vw,2.4rem)]">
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

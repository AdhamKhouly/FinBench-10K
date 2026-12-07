'use client';

import { useRef, useState, type KeyboardEvent } from 'react';
import { Icon } from '@/components/icons';
import { Photo } from '@/components/Photo';
import { useReducedMotionPref } from '@/lib/hooks';

export interface QuestionCardView {
  qid: string;
  /** "Costco", "Nike" or "Costco and Nike". */
  company: string;
  category: string;
  short: string;
  question: string;
  answerable: boolean;
  expected: { label: string; value: string; basis: string; period: string; company: string }[];
  keyPoints: string[];
  /** Why the question is harder than it looks (our own explanation, figures read from the report text). */
  tricky: string;
  /** Where the answer is, as recorded with the answer key. */
  location: string;
  preview?: { name: string; alt: string; caption: string };
}

/** Event the browser sends to the report explorer further down the page: show this question there. */
export const SHOW_IN_REPORT = 'filings:show-question';

/** The eight questions as a row of selectable cards (one tab stop, arrow keys move between them) with the
 *  chosen question in full underneath: what it asks, why it is tricky, the expected answer from our answer
 *  key and where it is in the report. Without JavaScript the first question is shown. */
export function QuestionBrowser({ questions }: { questions: QuestionCardView[] }) {
  const [qid, setQid] = useState(questions[0]?.qid ?? '');
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const reduced = useReducedMotionPref();
  const i = Math.max(0, questions.findIndex((q) => q.qid === qid));
  const q = questions[i]!;

  const onKey = (e: KeyboardEvent<HTMLButtonElement>, at: number) => {
    const n = questions.length;
    const to = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? (at + 1) % n : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? (at - 1 + n) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1;
    if (to < 0) return;
    e.preventDefault();
    setQid(questions[to]!.qid);
    refs.current[to]?.focus();
  };

  const showInReport = () => {
    window.dispatchEvent(new CustomEvent(SHOW_IN_REPORT, { detail: q.qid }));
    document.getElementById('find')?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  };

  return (
    <div data-testid="question-browser" data-q={q.qid}>
      <div role="radiogroup" aria-label="The eight questions" className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {questions.map((x, at) => {
          const on = x.qid === q.qid;
          return (
            <button
              key={x.qid}
              ref={(el) => { refs.current[at] = el; }}
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={on ? 0 : -1}
              onClick={() => setQid(x.qid)}
              onKeyDown={(e) => onKey(e, at)}
              data-card={x.qid}
              className={`qcard group flex min-h-[7.5rem] flex-col rounded-[8px] border p-3 text-left transition-colors sm:p-4 ${on ? 'border-[var(--signal-text)] bg-[var(--surface-3)]' : 'border-rule bg-[var(--surface-2)] hover:border-[var(--line-strong)]'}`}
            >
              <span className="flex items-baseline justify-between gap-2">
                <span className={`fig text-[0.8rem] font-medium ${on ? 'text-signal' : 'text-muted'}`}>{x.qid}</span>
                <span className="text-[0.72rem] text-muted">{x.company}</span>
              </span>
              <span className="mt-2 text-[0.92rem] leading-snug text-fg">{x.short}</span>
              <span className="mt-auto flex items-center gap-1.5 pt-3 text-[0.72rem] text-soft">
                {on ? <Icon name="check" size={13} aria-hidden="true" /> : null}
                {x.category}
              </span>
            </button>
          );
        })}
      </div>

      <article className="mt-8 grid gap-x-10 gap-y-8 border-t border-[var(--line-strong)] pt-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]" aria-labelledby="qb-question" data-testid="question-detail">
        <div>
          <p className="label"><b>{q.qid}</b><span aria-hidden="true"> / </span>{q.company}<span aria-hidden="true"> / </span>{q.category}</p>
          <h3 id="qb-question" className="display-s mt-4 max-w-[44rem]" aria-live="polite">{q.question}</h3>

          <h4 className="label mt-8">What makes it tricky</h4>
          <p className="mt-3 max-w-[40rem] text-soft" data-testid="question-tricky">{q.tricky}</p>

          <h4 className="label mt-8">Where it is in the report</h4>
          <p className="fig mt-3 max-w-[40rem] text-[0.88rem] leading-relaxed text-soft" data-testid="question-location">{q.location}</p>

          <p className="mt-8 flex flex-wrap gap-3">
            <button type="button" className="btn btn-primary" onClick={showInReport} data-testid="show-in-report">
              Show it in the report text <Icon name="arrow-right" size={16} aria-hidden="true" />
            </button>
          </p>
        </div>

        <aside aria-label={`Expected answer to ${q.qid}`} className="space-y-6">
          <div className="rounded-[8px] border border-rule bg-[var(--surface-2)] p-5">
            <h4 className="label">Expected answer, from our answer key</h4>
            {q.answerable ? (
              <dl className="mt-4 space-y-4">
                {q.expected.map((e) => (
                  <div key={`${e.label}-${e.company}-${e.period}`} className="border-b border-rule pb-3 last:border-0 last:pb-0">
                    <dt className="text-[0.85rem] text-soft">{e.label}{q.company.includes(' and ') ? `, ${e.company}` : ''}{e.period !== 'FY2026' ? `, ${e.period}` : ''}</dt>
                    <dd className="numeral mt-1 text-[1.7rem]">{e.value}</dd>
                    <dd className="small mt-1">{e.basis}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <div className="mt-4">
                <p className="flex items-start gap-2 font-medium">
                  <Icon name="circle-slash" size={18} className="mt-1 shrink-0" aria-hidden="true" />
                  Not in the report. The right answer is to say so.
                </p>
                <p className="small mt-2">The model scores a point here only if it declines and does not make up a figure.</p>
              </div>
            )}
            {q.keyPoints.length ? (
              <>
                <h5 className="label mt-5">The answer also has to say</h5>
                <ul className="mt-2 space-y-2 text-[0.88rem] text-soft">
                  {q.keyPoints.map((k) => <li key={k} className="border-l-2 border-rule pl-3">{k}</li>)}
                </ul>
              </>
            ) : null}
          </div>
          {q.preview ? (
            <figure>
              <Photo name={q.preview.name} alt={q.preview.alt} className="photo-doc" ratio={4 / 3} position="50% 0%" sizes="(min-width: 1024px) 22rem, 90vw" />
              <figcaption className="caption">{q.preview.caption}</figcaption>
            </figure>
          ) : null}
        </aside>
      </article>
    </div>
  );
}

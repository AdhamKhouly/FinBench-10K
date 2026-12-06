'use client';

import { useEffect, useState } from 'react';
import { Chip } from '@/components/ds';
import { FilingPage, type LineMark } from '@/components/filing/FilingPage';
import type { ExplorerWindow, Source } from '@/lib/explorer';

export interface ExplorerResult { id: string; label: string; correct: number; completed: number }
export interface ExplorerQuestionView {
  qid: string;
  short: string;
  question: string;
  category: string;
  scope: Source | 'both';
  answerable: boolean;
  expected: { label: string; value: string; basis: string; period: string; company: string }[];
  keyPoints: string[];
  calculation: string | null;
  location: string;
  windows: ExplorerWindow[];
  results: ExplorerResult[];
  /** Notes for rows that look like the answer and are not (line number to note). */
  near: Record<number, string>;
  /** Why the question has no answer (unanswerable questions only). */
  why?: string;
}
export interface ExplorerCompany { key: Source; name: string; form: string; edgar: string; total: number }

const isRow = (t: string) => t.startsWith('|') && t.split('|').filter((c) => c.trim()).length > 1;

/** The filing explorer: choose a company and a question, find the row that answers it on the real page, then
 *  see the expected answer, how it is derived and which experiments got it right. */
export function FilingExplorer({ companies, questions }: { companies: ExplorerCompany[]; questions: ExplorerQuestionView[] }) {
  const [company, setCompany] = useState<Source>('costco');
  const [qid, setQid] = useState('C01');
  const [picked, setPicked] = useState<number[]>([]);
  const [shown, setShown] = useState(false);
  const [declined, setDeclined] = useState(false);

  // Deep link: /filings/?q=C03. Read after hydration so the static HTML is the same for every visitor.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get('q')?.toUpperCase();
    const v = questions.find((x) => x.qid === q);
    if (!v) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of the URL after hydration
    setQid(v.qid);
    setCompany(v.scope === 'nike' ? 'nike' : 'costco');
  }, [questions]);

  const list = questions.filter((q) => q.scope === company || q.scope === 'both');
  const q = questions.find((x) => x.qid === qid) ?? list[0]!;
  const choose = (id: string) => {
    setQid(id);
    setPicked([]);
    setShown(false);
    setDeclined(false);
    const url = new URL(window.location.href);
    url.searchParams.set('q', id);
    window.history.replaceState(null, '', url);
  };
  const chooseCompany = (c: Source) => {
    setCompany(c);
    const first = questions.find((x) => x.scope === c || x.scope === 'both');
    if (first && !(q.scope === c || q.scope === 'both')) choose(first.qid);
  };

  const evidence = new Set(q.windows.flatMap((w) => w.lines.filter((l) => l.evidence).map((l) => l.n)));
  const findable = new Set(q.windows.flatMap((w) => w.lines.filter((l) => l.evidence && isRow(l.text)).map((l) => l.n)));
  const found = picked.filter((n) => findable.has(n));
  const last = picked.at(-1);
  const done = shown || (q.answerable ? findable.size > 0 && found.length === findable.size : declined);
  const marks: Record<number, LineMark> = {};
  for (const n of picked) marks[n] = evidence.has(n) ? 'right' : 'wrong';

  const pick = (n: number) => setPicked((p) => (p.includes(n) ? p : [...p, n]));
  const lastNote = (() => {
    if (last == null) return null;
    if (evidence.has(last)) return { ok: true, text: findable.size > 1 ? `Yes: one of the ${findable.size} rows the answer needs (${found.length} found).` : 'Yes: this is the row the answer key cites.' };
    if (!q.answerable) return { ok: false, text: 'Not this one. Nothing on these pages answers the question.' };
    return { ok: false, text: q.near[last] ?? `Not this row. The question asks for ${q.expected[0]?.label.toLowerCase() ?? 'something else'}.` };
  })();

  const sources = [...new Set(q.windows.map((w) => w.source))];
  return (
    <div className="grid-12 gap-y-10" data-testid="filing-explorer" data-q={q.qid} data-done={done}>
      {/* ------------------------------------------------ index */}
      <div className="lg:col-span-3">
        <div className="lg:sticky lg:top-20">
          <div role="radiogroup" aria-label="Company" className="grid grid-cols-2 border border-[var(--line-strong)]">
            {companies.map((c) => (
              <button key={c.key} type="button" role="radio" aria-checked={company === c.key} data-company={c.key} onClick={() => chooseCompany(c.key)} className="min-h-11 px-3 text-[0.9rem] font-medium transition-colors aria-checked:bg-[var(--fg)] aria-checked:text-[var(--surface)]">
                {c.name}
              </button>
            ))}
          </div>
          <ol className="mt-6 border-t border-[var(--line-strong)]" aria-label="Questions">
            {list.map((x) => (
              <li key={x.qid}>
                <button type="button" onClick={() => choose(x.qid)} aria-current={x.qid === q.qid ? 'true' : undefined} data-qid={x.qid} className="group grid w-full grid-cols-[2.6rem_1fr] items-baseline gap-x-2 border-b border-rule py-3 text-left">
                  <span className="fig text-xs text-muted group-aria-[current=true]:text-signal">{x.qid}</span>
                  <span className="text-[0.92rem] leading-snug text-soft group-hover:text-fg group-aria-[current=true]:font-medium group-aria-[current=true]:text-fg">{x.short}</span>
                </button>
              </li>
            ))}
          </ol>
        </div>
      </div>

      {/* ------------------------------------------------ the question and its page */}
      <div className="lg:col-span-9">
        <p className="label"><b>{q.qid}</b> <span aria-hidden="true">/</span> {q.category}</p>
        <h2 className="display-m mt-4 max-w-[46rem]" aria-live="polite">{q.question}</h2>

        <div className="mt-10 grid gap-x-10 gap-y-10 xl:grid-cols-[minmax(0,1fr)_19rem]">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-y border-rule py-3">
              <p className="text-[0.95rem]" aria-live="polite" data-testid="find-status">
                {done ? (
                  <span className="text-good">{q.answerable ? 'Found. The highlighted rows are the evidence.' : 'Right: the filing does not disclose it.'}</span>
                ) : q.answerable ? (
                  <>Find the number: click the row you think answers it.</>
                ) : (
                  <>Find the number, if it is there.</>
                )}
              </p>
              <p className="flex flex-wrap gap-2">
                {!q.answerable && !done ? (
                  <button type="button" className="btn" onClick={() => setDeclined(true)} data-testid="not-there">It is not in the filing</button>
                ) : null}
                {!done ? <button type="button" className="btn" onClick={() => setShown(true)} data-testid="show-answer">Show the answer</button> : null}
                {picked.length || shown || declined ? (
                  <button type="button" className="btn" onClick={() => { setPicked([]); setShown(false); setDeclined(false); }}>Start again</button>
                ) : null}
              </p>
            </div>
            <p className={`mt-3 min-h-[1.6rem] text-[0.92rem] ${lastNote?.ok ? 'text-good' : 'text-bad'}`} aria-live="polite" data-testid="find-note">{!done ? lastNote?.text : null}</p>

            <div className="mt-4 space-y-6">
              {q.windows.map((w) => {
                const c = companies.find((x) => x.key === w.source);
                return (
                  <FilingPage
                    key={`${w.source}-${w.start}`}
                    title={`${c?.name ?? w.source}, Form ${c?.form ?? '10-K'}, fiscal 2026`}
                    lines={w.lines}
                    totalLines={c?.total}
                    marks={marks}
                    highlightEvidence={done}
                    onPick={done ? undefined : pick}
                    picked={picked}
                  />
                );
              })}
            </div>
            <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
              <Chip kind="measured" />
              <span className="small">Text of the frozen filing copy, {q.location ? `cited at: ${q.location}` : 'as cut by the sync script'}.</span>
            </p>
            <p className="mt-2 flex flex-wrap gap-x-6 text-sm">
              {sources.map((s) => {
                const c = companies.find((x) => x.key === s);
                return c ? <a key={s} href={c.edgar} rel="noopener noreferrer" className="link">{c.name} 10-K on SEC EDGAR</a> : null;
              })}
            </p>
          </div>

          {/* ------------------------------------------------ answer */}
          <aside aria-label="Expected answer and results" className="space-y-8" data-testid="answer-panel" data-revealed={done}>
            <div>
              <h3 className="label">Expected answer</h3>
              {done ? (
                q.answerable ? (
                  <dl className="mt-3 space-y-3">
                    {q.expected.map((e) => (
                      <div key={`${e.label}-${e.period}-${e.company}`} className="border-b border-rule pb-3">
                        <dt className="text-[0.88rem] text-soft">{e.label}{q.scope === 'both' ? `, ${e.company}` : ''}{e.period !== 'FY2026' ? `, ${e.period}` : ''}</dt>
                        <dd className="numeral mt-1 text-[2rem]" data-testid="expected-value">{e.value}</dd>
                        <dd className="small">{e.basis}</dd>
                      </div>
                    ))}
                  </dl>
                ) : (
                  <div className="mt-3">
                    <p className="display-s">Not disclosed. The right answer is to decline.</p>
                    {q.why ? <p className="mt-3 text-[0.92rem] text-soft" data-testid="why-unanswerable">{q.why}</p> : null}
                  </div>
                )
              ) : (
                <p className="mt-3 text-[0.92rem] text-muted">Hidden until you find it, or choose &ldquo;Show the answer&rdquo;.</p>
              )}
            </div>
            {done && q.calculation ? (
              <div>
                <h3 className="label">How it is derived</h3>
                <p className="fig mt-3 text-[0.9rem] leading-relaxed" data-testid="derivation">{q.calculation}</p>
              </div>
            ) : null}
            {done && q.keyPoints.length ? (
              <div>
                <h3 className="label">The answer must also say</h3>
                <ul className="mt-3 space-y-2 text-[0.9rem] text-soft">
                  {q.keyPoints.map((k) => <li key={k} className="border-l-2 border-rule pl-3">{k}</li>)}
                </ul>
              </div>
            ) : null}
            <div>
              <h3 className="label">Correct runs, by experiment</h3>
              <table className="table-set mt-3">
                <caption className="sr-only">Correct runs on {q.qid} by experiment</caption>
                <thead><tr><th scope="col">Experiment</th><th scope="col">Correct</th></tr></thead>
                <tbody>
                  {q.results.map((r) => (
                    <tr key={r.id} data-exp={r.id}>
                      <th scope="row"><span className="fig mr-2 text-xs text-muted">{r.id}</span>{r.label}</th>
                      <td className={r.correct === r.completed ? 'text-good' : r.correct === 0 ? 'text-bad' : ''}>{r.correct} of {r.completed}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="small mt-2">E2 is left out: 1 of 24 planned runs completed.</p>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

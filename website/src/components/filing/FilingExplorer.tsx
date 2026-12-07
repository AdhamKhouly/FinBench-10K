'use client';

import { useEffect, useRef, useState } from 'react';
import { Chip } from '@/components/ds';
import { Icon } from '@/components/icons';
import { FilingPage, type LineMark } from '@/components/filing/FilingPage';
import { SHOW_IN_REPORT } from '@/components/filing/QuestionBrowser';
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

/** The report explorer: choose a company and a question, find the row that answers it in the text of our saved
 *  copy of the report, then see the expected answer, how it is calculated and how often the model got it right.
 *  The question browser higher up the page can switch the question here (SHOW_IN_REPORT event). */
export function FilingExplorer({ companies, questions, e2Note }: { companies: ExplorerCompany[]; questions: ExplorerQuestionView[]; e2Note: string }) {
  const [company, setCompany] = useState<Source>('costco');
  const [qid, setQid] = useState('C01');
  const [picked, setPicked] = useState<number[]>([]);
  const [shown, setShown] = useState(false);
  const [declined, setDeclined] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);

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

  // "Show it in the report text" in the question browser: switch to that question and move focus here.
  useEffect(() => {
    const onShow = (e: Event) => {
      const v = questions.find((x) => x.qid === (e as CustomEvent<string>).detail);
      if (!v) return;
      setCompany(v.scope === 'nike' ? 'nike' : 'costco');
      choose(v.qid);
      heading.current?.focus({ preventScroll: true });
    };
    window.addEventListener(SHOW_IN_REPORT, onShow);
    return () => window.removeEventListener(SHOW_IN_REPORT, onShow);
  });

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
    if (evidence.has(last)) return { ok: true, text: findable.size > 1 ? `Yes: one of the ${findable.size} rows the answer needs (${found.length} found so far).` : 'Yes: this is the row our answer key points to.' };
    if (!q.answerable) return { ok: false, text: 'Not this one. Nothing in this part of the report answers the question.' };
    return { ok: false, text: q.near[last] ?? `Not this row. The question asks for ${q.expected[0]?.label.toLowerCase() ?? 'something else'}.` };
  })();

  const sources = [...new Set(q.windows.map((w) => w.source))];
  return (
    <div className="grid-12 gap-y-10" data-testid="filing-explorer" data-q={q.qid} data-done={done}>
      {/* ------------------------------------------------ index */}
      <div className="lg:col-span-3">
        <div className="lg:sticky lg:top-20">
          <p className="label mb-3" id="explorer-company">Report</p>
          <div role="radiogroup" aria-labelledby="explorer-company" className="grid grid-cols-2 overflow-hidden rounded-[6px] border border-[var(--line-strong)]">
            {companies.map((c) => (
              <button key={c.key} type="button" role="radio" aria-checked={company === c.key} data-company={c.key} onClick={() => chooseCompany(c.key)} className="min-h-11 px-3 text-[0.9rem] font-medium transition-colors aria-checked:bg-[var(--fg)] aria-checked:text-[var(--surface)]">
                {c.name}
              </button>
            ))}
          </div>
          <p className="label mb-3 mt-7" id="explorer-questions">Question</p>
          <ol className="border-t border-[var(--line-strong)]" aria-labelledby="explorer-questions">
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
        <h3 ref={heading} tabIndex={-1} id="find-question" className="display-s mt-4 max-w-[46rem] text-[clamp(1.4rem,2.3vw,2rem)] focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-4" aria-live="polite">{q.question}</h3>

        <div className="mt-10 grid gap-x-10 gap-y-10 xl:grid-cols-[minmax(0,1fr)_19rem]">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-y border-rule py-3">
              <p className="text-[0.95rem]" aria-live="polite" data-testid="find-status">
                {done ? (
                  <span className="inline-flex items-start gap-2 text-good"><Icon name="circle-check" size={18} className="mt-0.5 shrink-0" aria-hidden="true" />{q.answerable ? 'Found. The highlighted rows are the ones the answer comes from.' : 'Right: the report does not disclose it.'}</span>
                ) : q.answerable ? (
                  <>Try it yourself: click the row you think answers the question.</>
                ) : (
                  <>Try it yourself: find the number, if it is there.</>
                )}
              </p>
              <p className="flex flex-wrap gap-2">
                {!q.answerable && !done ? (
                  <button type="button" className="btn" onClick={() => setDeclined(true)} data-testid="not-there">It isn&rsquo;t in the report</button>
                ) : null}
                {!done ? <button type="button" className="btn" onClick={() => setShown(true)} data-testid="show-answer">Show the answer</button> : null}
                {picked.length || shown || declined ? (
                  <button type="button" className="btn" onClick={() => { setPicked([]); setShown(false); setDeclined(false); }}>Start again</button>
                ) : null}
              </p>
            </div>
            <p className={`mt-3 flex min-h-[1.6rem] items-start gap-2 text-[0.92rem] ${lastNote?.ok ? 'text-good' : 'text-bad'}`} aria-live="polite" data-testid="find-note">
              {!done && lastNote ? <><Icon name={lastNote.ok ? 'check' : 'x'} size={16} className="mt-0.5 shrink-0" aria-hidden="true" /><span>{lastNote.text}</span></> : null}
            </p>

            <div className="mt-4 space-y-6">
              {q.windows.map((w) => {
                const c = companies.find((x) => x.key === w.source);
                return (
                  <FilingPage
                    key={`${w.source}-${w.start}`}
                    title={`${c?.name ?? w.source} annual report (Form ${c?.form ?? '10-K'}), fiscal 2026`}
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
              <span className="small">Text from our saved copy of the report: exactly what the model read. Line numbers count from the top of that text file.</span>
            </p>
            <p className="mt-2 flex flex-wrap gap-x-6 text-sm">
              {sources.map((s) => {
                const c = companies.find((x) => x.key === s);
                return c ? <a key={s} href={c.edgar} rel="noopener noreferrer" className="link">Original {c.name} report on SEC EDGAR</a> : null;
              })}
            </p>
          </div>

          {/* ------------------------------------------------ answer */}
          <aside aria-label="Expected answer and results" className="space-y-8" data-testid="answer-panel" data-revealed={done}>
            <div>
              <h4 className="label">Expected answer, from our answer key</h4>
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
                    <p className="display-s">Not in the report. The right answer is to say so.</p>
                    {q.why ? <p className="mt-3 text-[0.92rem] text-soft" data-testid="why-unanswerable">{q.why}</p> : null}
                  </div>
                )
              ) : (
                <p className="mt-3 text-[0.92rem] text-muted">Hidden until you find the row, or choose &ldquo;Show the answer&rdquo;.</p>
              )}
            </div>
            {done && q.calculation ? (
              <div>
                <h4 className="label">How it&rsquo;s calculated</h4>
                <p className="fig mt-3 text-[0.9rem] leading-relaxed" data-testid="derivation">{q.calculation}</p>
              </div>
            ) : null}
            {done && q.keyPoints.length ? (
              <div>
                <h4 className="label">The answer also has to say</h4>
                <ul className="mt-3 space-y-2 text-[0.9rem] text-soft">
                  {q.keyPoints.map((k) => <li key={k} className="border-l-2 border-rule pl-3">{k}</li>)}
                </ul>
              </div>
            ) : null}
            <div>
              <h4 className="label">How often the model got it right</h4>
              <table className="table-set mt-3">
                <caption className="sr-only">Correct answers to {q.qid}, by experiment</caption>
                <thead><tr><th scope="col">Experiment</th><th scope="col">Correct</th></tr></thead>
                <tbody>
                  {q.results.map((r) => (
                    <tr key={r.id} data-exp={r.id}>
                      <th scope="row" className="text-[0.88rem]"><span className="fig mr-2 text-xs text-muted">{r.id}</span>{r.label}</th>
                      <td className={r.correct === r.completed ? 'text-good' : r.correct === 0 ? 'text-bad' : ''}>{r.correct} of {r.completed}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="small mt-2">{e2Note}</p>
              <p className="mt-3 text-[0.9rem]"><a href="/experiments/" className="link">Read the recorded answers on the Experiments page</a></p>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

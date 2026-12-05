import { outcomeClass } from '@/components/ui';
import { OUTCOME_LABEL, TAG_LABEL, parseAnswer } from '@/lib/data';
import { int, secs, usd } from '@/lib/format';
import type { Run } from '@/lib/types';

const nf = new Intl.NumberFormat('en-US');

export function AnswerCard({ run, question, note }: { run: Run; question: string; note?: string }) {
  const a = parseAnswer(run);
  const failed = run.final_outcome === 'EXEC_FAIL';
  const components = Object.entries(JSON.parse(run.components_json || '{}') as Record<string, string>);
  const tags = run.error_tags.split(';').map((t) => t.trim()).filter(Boolean);
  return (
    <article className="panel overflow-hidden" data-testid="answer-card" data-run={`${run.experiment_id}-${run.qid}-r${run.run_number}`}>
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-rule px-4 py-3 sm:px-5">
        <div className="min-w-0">
          <p className="fig text-sm text-ledger">
            {run.experiment_id} / {run.qid} / repeat {run.run_number}
          </p>
          <h4 className="mt-1 text-[0.98rem] font-medium leading-snug text-paper">{question}</h4>
        </div>
        <span className={`shrink-0 rounded-sm px-2 py-1 text-xs font-semibold ${outcomeClass(run.final_outcome)}`}>
          {OUTCOME_LABEL[run.final_outcome] ?? run.final_outcome}
        </span>
      </header>

      <div className="space-y-4 px-4 py-4 sm:px-5">
        {note ? <p className="text-sm text-soft">{note}</p> : null}

        {failed ? (
          <div>
            <p className="text-sm text-muted">The API returned no answer after {run.attempts} attempts. Last response:</p>
            <p className="fig mt-2 break-words rounded-sm bg-ink-3 px-3 py-2 text-sm text-fail">{run.error}</p>
          </div>
        ) : a ? (
          <>
            <blockquote className="border-l-2 border-rule pl-4 font-display text-[1.2rem] leading-snug text-paper">{a.answer_text}</blockquote>

            <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
              <div className="flex gap-2">
                <dt className="text-muted">answerable</dt>
                <dd className={`fig ${a.answerable ? 'text-ledger' : 'text-amber'}`}>{String(a.answerable)}</dd>
              </div>
              <div className="flex gap-2">
                <dt className="text-muted">answer key says</dt>
                <dd className="fig text-soft">{String(run.key_answerable)}</dd>
              </div>
            </dl>

            {a.values.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[26rem] border-collapse text-sm">
                  <caption className="pb-1 text-left text-muted">Values returned</caption>
                  <thead>
                    <tr className="border-b border-rule text-left text-muted">
                      <th scope="col" className="py-1.5 pr-3 font-normal">Label</th>
                      <th scope="col" className="py-1.5 pr-3 text-right font-normal">Value</th>
                      <th scope="col" className="py-1.5 pr-3 font-normal">Unit</th>
                      <th scope="col" className="py-1.5 font-normal">Basis</th>
                    </tr>
                  </thead>
                  <tbody>
                    {a.values.map((v, i) => {
                      const status = components[i]?.[1];
                      return (
                        <tr key={i} className="border-b border-rule/60">
                          <th scope="row" className="py-1.5 pr-3 text-left font-normal text-soft">{v.label}</th>
                          <td className="fig py-1.5 pr-3 text-right text-paper">{v.value == null ? 'null' : nf.format(v.value)}</td>
                          <td className="fig py-1.5 pr-3 text-muted">{v.unit}</td>
                          <td className={`fig py-1.5 ${status === 'wrong_basis' ? 'text-amber' : 'text-muted'}`}>
                            {v.basis}
                            {status === 'wrong_basis' ? <span className="ml-2 inline-block whitespace-nowrap rounded-sm bg-amber px-1.5 py-0.5 text-xs font-semibold text-ink">wrong basis</span> : null}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : null}

            {a.evidence.length ? (
              <div>
                <p className="text-sm text-muted">
                  Evidence quoted ({run.quotes_found} of {run.quotes_total} found word for word in the filing)
                </p>
                <ul className="mt-2 space-y-1.5">
                  {a.evidence.map((e, i) => (
                    <li key={i} className="sheet fig overflow-x-auto px-3 py-2 text-[0.78rem] leading-relaxed">
                      <span className="mr-2 text-paper-ink/70">{e.source}</span>
                      {e.quote}
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="text-sm text-muted">No evidence quoted.</p>
            )}

            {run.judge ? (
              <details className="rounded-sm bg-ink-3 px-3 py-2 text-sm">
                <summary className="cursor-pointer text-soft">
                  Judge: {run.judge.key_points_hit} of {run.judge.key_points_total} narrative points confirmed
                </summary>
                <p className="mt-2 text-muted">{run.judge.reasoning}</p>
              </details>
            ) : null}
          </>
        ) : (
          <p className="text-sm text-muted">The answer could not be parsed.</p>
        )}

        {tags.length ? (
          <ul className="flex flex-wrap gap-2" aria-label="Error tags">
            {tags.map((t) => (
              <li key={t} className="rounded-full border border-rule px-2 py-0.5 text-xs text-soft">{TAG_LABEL[t] ?? t}</li>
            ))}
          </ul>
        ) : null}
      </div>

      {!failed ? (
        <footer className="border-t border-rule px-4 py-3 sm:px-5">
          <dl className="fig flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted">
            <div><dt className="inline">input </dt><dd className="inline text-soft">{int(run.input_tokens)} tok</dd></div>
            <div><dt className="inline">output </dt><dd className="inline text-soft">{int(run.output_tokens)}</dd></div>
            <div><dt className="inline">thinking </dt><dd className="inline text-soft">{run.thinking_tokens == null ? 'n/a' : int(run.thinking_tokens)}</dd></div>
            <div><dt className="inline">latency </dt><dd className="inline text-soft">{secs(run.latency_ms)}</dd></div>
            <div><dt className="inline">est. cost </dt><dd className="inline text-soft">{usd(run.est_cost_usd)}</dd></div>
          </dl>
          {a ? (
            <details className="mt-2 text-sm">
              <summary className="cursor-pointer text-soft">Raw JSON answer</summary>
              <pre className="fig mt-2 max-h-80 overflow-auto whitespace-pre-wrap break-words rounded-sm bg-ink p-3 text-xs text-soft" tabIndex={0}>
                {JSON.stringify(a, null, 2)}
              </pre>
            </details>
          ) : null}
        </footer>
      ) : null}
    </article>
  );
}

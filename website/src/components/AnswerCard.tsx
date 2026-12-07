import { BASIS_LABEL } from '@/components/lab/labels';
import { OutcomeBadge } from '@/components/OutcomeBadge';
import { TAG_LABEL, parseAnswer } from '@/lib/data';
import { int, secs, usd } from '@/lib/format';
import type { Run } from '@/lib/types';

const nf = new Intl.NumberFormat('en-US');
const yesNo = (v: boolean | null | undefined) => (v == null ? 'unknown' : v ? 'yes' : 'no');

/** One recorded answer as an example response: the AI's own words exactly as saved, the figures it returned
 *  and how each was scored, the quotes it gave as evidence, and what the call cost. Works on either surface. */
export function AnswerCard({ run, question, note }: { run: Run; question: string; note?: string }) {
  const a = parseAnswer(run);
  const failed = run.final_outcome === 'EXEC_FAIL';
  const components = Object.entries(JSON.parse(run.components_json || '{}') as Record<string, string>);
  const tags = run.error_tags.split(';').map((t) => t.trim()).filter(Boolean);
  return (
    <article className="flex flex-col bg-surface" data-testid="answer-card" data-run={`${run.experiment_id}-${run.qid}-r${run.run_number}`}>
      <header className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5">
        <div className="min-w-0">
          <p className="fig text-[0.78rem] text-muted">
            {run.experiment_id} / {run.qid} / attempt {run.run_number}
          </p>
          <h4 className="mt-1 max-w-[40ch] font-sans text-[0.95rem] font-medium leading-snug tracking-normal">{question}</h4>
        </div>
        <OutcomeBadge outcome={run.final_outcome} className="max-w-[16rem] shrink-0 text-[0.85rem] font-medium leading-tight" />
      </header>

      <div className="space-y-4 px-5 py-4">
        {note ? <p className="border-l-2 border-amber pl-3 text-[0.86rem] text-soft">{note}</p> : null}

        {failed ? (
          <div>
            <p className="text-[0.86rem] text-muted">Google&rsquo;s API returned no answer after {run.attempts} tries. The last error message, as recorded:</p>
            <p className="fig mt-2 break-words border border-rule px-3 py-2 text-[0.78rem] text-soft">{run.error}</p>
          </div>
        ) : a ? (
          <>
            <blockquote className="font-display text-[1.15rem] leading-snug">&ldquo;{a.answer_text}&rdquo;</blockquote>

            <p className="text-[0.78rem] text-muted">
              Said the answer is in the text: <b className="font-medium text-soft">{yesNo(a.answerable)}</b>. Answer key: <b className="font-medium text-soft">{yesNo(run.key_answerable)}</b>.{' '}
              <span className="fig">(answerable = {String(a.answerable)}, key {String(run.key_answerable)})</span>
            </p>

            {a.values.length ? (
              <div className="overflow-x-auto">
                <table className="table-set min-w-[24rem] text-[0.8rem]">
                  <caption className="sr-only">Figures the AI returned</caption>
                  <thead>
                    <tr><th scope="col">Label</th><th scope="col">Value</th><th scope="col">Unit</th><th scope="col">Accounting label</th></tr>
                  </thead>
                  <tbody>
                    {a.values.map((v, i) => {
                      const status = components[i]?.[1];
                      return (
                        <tr key={i}>
                          <th scope="row" className="!whitespace-normal text-soft">{v.label}</th>
                          <td>{v.value == null ? 'null' : nf.format(v.value)}</td>
                          <td className="text-muted">{v.unit}</td>
                          <td className={`!font-sans ${status === 'wrong_basis' ? 'text-bad' : 'text-muted'}`}>
                            {BASIS_LABEL[v.basis ?? ''] ?? v.basis}
                            {status === 'wrong_basis' ? <span className="ml-2 whitespace-nowrap border border-current px-1 text-[0.7rem]">wrong label</span> : null}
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
                <p className="small">Quotes given as evidence ({run.quotes_found} of {run.quotes_total} found word for word in the report)</p>
                <ul className="mt-2 space-y-1.5">
                  {a.evidence.map((e, i) => (
                    <li key={i} className="sheet fig overflow-x-auto px-3 py-2 text-[0.72rem] leading-relaxed">
                      <span className="mr-2 text-paper-ink/65">{e.source}</span>
                      {e.quote}
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="small">No quotes given as evidence.</p>
            )}

            {run.judge ? (
              <details className="text-[0.86rem]">
                <summary className="cursor-pointer text-soft">
                  AI judge: {run.judge.key_points_hit} of {run.judge.key_points_total} written points confirmed
                </summary>
                <p className="mt-2 text-muted">{run.judge.reasoning}</p>
              </details>
            ) : null}
          </>
        ) : (
          <p className="small">The answer was not in the required format, so it could not be read.</p>
        )}

        {tags.length ? (
          <ul className="flex flex-wrap gap-x-3 gap-y-1 text-[0.75rem] text-soft" aria-label="What went wrong">
            {tags.map((t) => (
              <li key={t} className="border-b border-dotted border-[var(--fg-muted)]">{TAG_LABEL[t] ?? t}</li>
            ))}
          </ul>
        ) : null}
      </div>

      {!failed ? (
        <footer className="mt-auto border-t border-rule px-5 py-3">
          <dl className="fig flex flex-wrap gap-x-5 gap-y-1 text-[0.72rem] text-muted">
            <div><dt className="inline">input tokens </dt><dd className="inline text-soft">{int(run.input_tokens)}</dd></div>
            <div><dt className="inline">output </dt><dd className="inline text-soft">{int(run.output_tokens)}</dd></div>
            <div><dt className="inline">thinking </dt><dd className="inline text-soft">{run.thinking_tokens == null ? 'n/a' : int(run.thinking_tokens)}</dd></div>
            <div><dt className="inline">response time </dt><dd className="inline text-soft">{secs(run.latency_ms)}</dd></div>
            <div><dt className="inline">est. cost </dt><dd className="inline text-soft">{usd(run.est_cost_usd)}</dd></div>
          </dl>
          {a ? (
            <details className="mt-2 text-[0.82rem]">
              <summary className="cursor-pointer text-soft">The full answer as recorded (JSON)</summary>
              <pre className="fig mt-2 max-h-80 overflow-auto whitespace-pre-wrap break-words border border-rule p-3 text-[0.72rem] text-soft" tabIndex={0}>
                {JSON.stringify(a, null, 2)}
              </pre>
            </details>
          ) : null}
        </footer>
      ) : null}
    </article>
  );
}

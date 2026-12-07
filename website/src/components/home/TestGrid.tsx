import { Fragment } from 'react';

export interface GridColumn { id: string; name: string; repeats: number }
export interface GridRow { qid: string; label: string }
export type GridCell = 'done' | 'failed';

/** Every planned test as one square: rows are the 8 questions, columns are the attempts in each experiment.
 *  It is a real table, so a screen reader hears "completed" or "no answer" for each cell; failed cells are
 *  hatched and crossed, so the difference never rests on colour. */
export function TestGrid({ columns, rows, cells, failedLabel }: { columns: GridColumn[]; rows: GridRow[]; cells: Record<string, GridCell>; failedLabel: string }) {
  return (
    <div className="max-w-full overflow-x-auto" data-testid="test-grid">
      <table className="border-separate border-spacing-[3px] sm:border-spacing-1">
        <caption className="sr-only">
          Planned tests: each of the {rows.length} questions, by experiment and attempt. Completed means the AI returned an answer; no answer means the API request failed.
        </caption>
        <thead>
          <tr>
            <td />
            {columns.map((c, i) => (
              <th key={c.id} scope="colgroup" colSpan={c.repeats} className={`pb-1 text-left align-bottom font-normal ${i ? 'pl-2 sm:pl-4' : ''}`}>
                <span className="fig block text-xs text-signal">{c.id}</span>
                <span className="hidden max-w-[7.5rem] text-[0.78rem] leading-tight text-soft md:block">{c.name}</span>
              </th>
            ))}
          </tr>
          <tr>
            <td />
            {columns.map((c, i) =>
              Array.from({ length: c.repeats }, (_, r) => (
                <th key={`${c.id}-${r}`} scope="col" className={`fig text-center text-[0.62rem] font-normal text-muted ${i && r === 0 ? 'pl-2 sm:pl-4' : ''}`}>
                  <span className="sr-only">{c.id} attempt </span>{r + 1}
                </th>
              )),
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((q) => (
            <tr key={q.qid}>
              <th scope="row" className="pr-2 text-left font-normal sm:pr-4">
                <span className="fig text-xs text-fg" title={q.label}>{q.qid}</span>
                <span className="sr-only">: {q.label}</span>
              </th>
              {columns.map((c, i) => (
                <Fragment key={c.id}>
                  {Array.from({ length: c.repeats }, (_, r) => {
                    const state = cells[`${c.id}|${q.qid}|${r + 1}`];
                    return (
                      <td key={r} className={i && r === 0 ? 'pl-2 sm:pl-4' : ''} data-cell={state}>
                        {state === 'failed' ? (
                          <span className="hatch relative flex size-[18px] items-center justify-center rounded-[3px] border border-[var(--line-strong)] sm:size-6 lg:size-8" aria-hidden="true">
                            <svg viewBox="0 0 10 10" className="size-2.5 text-muted sm:size-3"><path d="M2 2l6 6M8 2l-6 6" stroke="currentColor" strokeWidth="1.4" /></svg>
                          </span>
                        ) : (
                          <span className="block size-[18px] rounded-[3px] bg-[var(--fg)] sm:size-6 lg:size-8" aria-hidden="true" />
                        )}
                        <span className="sr-only">{state === 'failed' ? failedLabel : 'completed'}</span>
                      </td>
                    );
                  })}
                </Fragment>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

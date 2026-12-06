import { filingExcerpt } from '@/lib/data';
import { int } from '@/lib/format';

/** The income-statement rows around the revenue line, copied from the frozen filing text by the sync script,
 *  set as a page of the filing with the answer row under the highlighter. */
export function FilingSheet({ animate = false, className = '' }: { animate?: boolean; className?: string }) {
  const x = filingExcerpt;
  const target = x.highlight.split('|').map((c) => c.trim()).filter(Boolean)[0];
  return (
    <figure className={`sheet relative overflow-hidden ${className}`}>
      <div className="border-b border-paper-ink/15 px-4 py-3 sm:px-6">
        <p className="fig text-[0.66rem] text-paper-ink/75">{x.source}</p>
        <p className="mt-1 font-display text-[1.3rem] leading-tight tracking-[-0.01em]">{x.heading.charAt(0) + x.heading.slice(1).toLowerCase()}</p>
        <p className="text-xs text-paper-ink/75">{x.note}</p>
      </div>
      <div className="overflow-x-auto px-2 py-2 sm:px-4">
        <table className="w-full min-w-[19rem] border-collapse text-[0.74rem] sm:text-[0.82rem]">
          <caption className="sr-only">Excerpt of the consolidated statements of income from the filing text</caption>
          <thead>
            <tr className="fig text-[0.66rem] text-paper-ink/75">
              <th scope="col" className="px-2 py-1.5 text-left font-normal">52 weeks ended</th>
              {x.columns.map((c) => (
                <th key={c} scope="col" className="px-2 py-1.5 text-right font-normal">{c.replace(/^(\w{3})\w*/, '$1')}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {x.rows.map((r) =>
              r.length === 1 ? (
                <tr key={r[0]}>
                  <th scope="rowgroup" colSpan={4} className="px-2 pb-1 pt-3 text-left text-[0.66rem] font-medium tracking-wide text-paper-ink/75">{r[0]}</th>
                </tr>
              ) : (
                <tr key={r[0]} className={r[0] === target ? `needle font-medium ${animate ? 'needle-animate' : ''}` : 'border-t border-paper-ink/10 font-normal'} data-needle={r[0] === target || undefined}>
                  <th scope="row" className="px-2 py-1.5 text-left font-[number:inherit]">{r[0]}</th>
                  {r.slice(1).map((c, i) => (
                    <td key={i} className={`fig px-2 py-1.5 text-right ${i > 0 && r[0] !== target ? 'text-paper-ink/70' : ''}`}>{c}</td>
                  ))}
                </tr>
              ),
            )}
          </tbody>
        </table>
      </div>
      <figcaption className="border-t border-paper-ink/15 px-4 py-2 text-xs text-paper-ink/75 sm:px-6">
        Line {int(x.line_number)} of {int(x.total_lines)} in the plain-text copy of the filing used by the benchmark.
      </figcaption>
    </figure>
  );
}

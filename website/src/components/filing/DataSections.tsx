/* Server-rendered pieces of the Our Data page (/filings): the two fiscal years on one time axis, and where each
 * question's answer sits in the text of each report. Every date, line number and count comes in as a prop read
 * from src/data; nothing here is typed in by hand. */
import { int, longDate } from '@/lib/format';

const day = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export interface FiscalRow { name: string; start: string; end: string; filed: string }

/** The two fiscal years as bars on one calendar axis, with the day each report was filed and the day we
 *  downloaded both. The same facts are listed as text underneath, so nothing depends on reading the chart. */
export function FiscalTimeline({ rows, downloaded }: { rows: FiscalRow[]; downloaded?: string }) {
  const first = new Date(Math.min(...rows.map((r) => day(r.start))));
  const lastDay = new Date(Math.max(...rows.map((r) => day(r.filed)), downloaded ? day(downloaded) : 0));
  const from = Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), 1);
  const to = Date.UTC(lastDay.getUTCFullYear(), lastDay.getUTCMonth() + 1, 1);
  const pos = (t: number) => `${(((t - from) / (to - from)) * 100).toFixed(2)}%`;
  const ticks: { t: number; label: string; year: string }[] = [];
  for (let d = new Date(from); d.getTime() <= to; d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 3, 1))) {
    ticks.push({ t: d.getTime(), label: MONTHS[d.getUTCMonth()]!, year: String(d.getUTCFullYear()) });
  }

  return (
    <figure className="mt-6" data-testid="fiscal-timeline">
      <div className="relative pb-2 pt-9" aria-hidden="true">
        {downloaded ? (
          <div className="absolute bottom-0 top-0 z-10 border-l border-dashed border-[var(--line-strong)]" style={{ left: pos(day(downloaded)) }}>
            <span className="fig absolute right-1.5 top-0 whitespace-nowrap text-[0.68rem] text-soft">We downloaded both</span>
          </div>
        ) : null}
        <div className="space-y-5">
          {rows.map((r) => (
            <div key={r.name}>
              <p className="mb-1.5 text-[0.85rem] font-medium">{r.name}</p>
              <div className="relative h-9 rounded-[4px] bg-[var(--surface-3)]">
                <div
                  className="absolute inset-y-0 flex items-center overflow-hidden rounded-[4px] bg-[var(--fg)] px-2 text-[0.72rem] font-medium text-[var(--surface)]"
                  style={{ left: pos(day(r.start)), width: `calc(${pos(day(r.end))} - ${pos(day(r.start))})` }}
                >
                  <span className="truncate">Fiscal 2026</span>
                </div>
                <span
                  className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rotate-45 border-2 border-[var(--surface)] bg-[var(--signal-text)]"
                  style={{ left: pos(day(r.filed)) }}
                />
                <span className="fig absolute top-1/2 ml-2.5 hidden -translate-y-1/2 text-[0.66rem] text-soft md:block" style={{ left: pos(day(r.filed)) }}>filed</span>
              </div>
            </div>
          ))}
        </div>
        <div className="relative mt-3 h-8 border-t border-rule">
          {ticks.map((k) => (
            <span key={k.t} className="fig absolute top-1.5 -translate-x-1/2 text-center text-[0.62rem] leading-tight text-muted first:translate-x-0 last:-translate-x-full" style={{ left: pos(k.t) }}>
              {k.label}<br />{k.year}
            </span>
          ))}
        </div>
      </div>
      <figcaption className="mt-5 grid gap-x-10 gap-y-3 text-[0.9rem] text-soft sm:grid-cols-2">
        {rows.map((r) => (
          <p key={r.name}>
            <span className="font-medium text-fg">{r.name}:</span> fiscal 2026 ended on {longDate(r.end)}; the annual report was filed with
            the SEC on {longDate(r.filed)}{' '}
            <span className="whitespace-nowrap text-muted">(<span aria-hidden="true" className="mr-1 inline-block h-2 w-2 rotate-45 bg-[var(--signal-text)]" />filed)</span>.
          </p>
        ))}
        {downloaded ? <p className="sm:col-span-2">We downloaded both reports on {longDate(downloaded)} (dashed line).</p> : null}
      </figcaption>
    </figure>
  );
}

export interface MapRow { qid: string; short: string; lines: number[] }
export interface MapCompany { key: string; name: string; total: number; rows: MapRow[] }

const span = (lines: number[]) => {
  const s = [...new Set(lines)].sort((a, b) => a - b);
  if (s.length === 1) return `line ${int(s[0])}`;
  // Group consecutive line numbers: 549, 551, 552 -> "549, 551–552".
  const parts: string[] = [];
  let a = s[0]!;
  let b = a;
  for (const n of s.slice(1).concat(Number.NaN)) {
    if (n === b + 1) { b = n; continue; }
    parts.push(a === b ? int(a) : `${int(a)}–${int(b)}`);
    a = n;
    b = n;
  }
  return `lines ${parts.join(', ')}`;
};

/** One strip per report: the whole text from line 1 to the last line, and a tick wherever a question's
 *  evidence is. Shows how far apart the answers are, which is what makes a whole report hard to search. */
export function AnswerMap({ companies }: { companies: MapCompany[] }) {
  return (
    <div className="space-y-12" data-testid="answer-map">
      {companies.map((c) => (
        <div key={c.key}>
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
            <h4 className="font-medium">{c.name} report</h4>
            <p className="fig text-[0.75rem] text-muted">line 1 to line {int(c.total)}</p>
          </div>
          <ul className="mt-3 border-t border-[var(--line-strong)]">
            {c.rows.map((r) => (
              <li key={r.qid} className="grid grid-cols-[3rem_minmax(0,1fr)] items-center gap-x-3 gap-y-1 border-b border-rule py-2.5 sm:grid-cols-[3rem_minmax(0,1fr)_15rem]" data-map={`${c.key}-${r.qid}`}>
                <span className="fig text-[0.8rem] font-medium">{r.qid}</span>
                <span className="relative block h-5 rounded-[3px] bg-[var(--surface-3)]" aria-hidden="true">
                  {[...new Set(r.lines)].map((n) => (
                    <span key={n} className="absolute inset-y-0 w-[3px] -translate-x-1/2 rounded-[1px] bg-[var(--signal-text)]" style={{ left: `${((n - 1) / (c.total - 1)) * 100}%` }} />
                  ))}
                </span>
                <span className="col-start-2 text-[0.8rem] text-soft sm:col-start-3">
                  <span className="sr-only">{r.qid}, {r.short}: </span>
                  {span(r.lines)}
                  {Math.max(...r.lines) - Math.min(...r.lines) < c.total / 20 ? (
                    <span className="text-muted"> ({Math.round(((Math.min(...r.lines) - 1) / c.total) * 100)}% of the way in)</span>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

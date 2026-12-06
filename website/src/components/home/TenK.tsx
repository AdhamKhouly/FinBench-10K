import { Chip, Label } from '@/components/ds';
import { Photo } from '@/components/Photo';
import { Reveal } from '@/components/Reveal';
import { longDate, int } from '@/lib/format';
import type { Filing } from '@/lib/types';

/** "What a 10-K is": a full-bleed photograph with the two filings' real sizes set over it as a ledger. The
 *  thickness of each stack is drawn to scale (characters), so the difference between the two filings is seen. */
export function TenK({ filings, photo, thumbs = {} }: { filings: Filing[]; photo: string; thumbs?: Record<string, string> }) {
  const max = Math.max(...filings.map((f) => f.text_chars));
  return (
    <section aria-labelledby="tenk-h" className="night relative isolate overflow-hidden" id="the-filing">
      <div className="absolute inset-0 -z-10" aria-hidden="true">
        <Photo name={photo} alt="" fill grade="low" drift sizes="100vw" position="30% 25%" />
        <div className="absolute inset-0 bg-[linear-gradient(90deg,rgb(12_11_10/0.96)_0%,rgb(12_11_10/0.88)_45%,rgb(12_11_10/0.74)_100%)]" />
      </div>
      <div className="wrap grid-12 screen gap-y-14">
        <div className="lg:col-span-6">
          <Label n="03">What a 10-K is</Label>
          <h2 id="tenk-h" className="display-l mt-5">The annual report every US public company files.</h2>
          <p className="lede mt-6">
            The business, its risks, and audited financial statements with their notes, in one long document. The answer to a question is usually
            one row of one table in it.
          </p>
        </div>
        <Reveal className="lg:col-span-6 lg:col-start-7 lg:self-end">
          <dl>
          {filings.map((f) => (
            <div key={f.ticker} className="border-t border-[var(--line-strong)] py-6 first:border-t-[var(--fg)]">
              <dt className="flex items-center gap-4">
                {thumbs[f.ticker] ? <Photo name={thumbs[f.ticker]!} alt="" grade="low" ratio={4 / 3} className="w-16 shrink-0 sm:w-20" sizes="80px" /> : null}
                <span className="flex flex-1 flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <span className="display-s">{f.company}</span>
                  <span className="small">Form {f.form}, fiscal {f.fiscal_year}, filed {longDate(f.filing_date)}</span>
                </span>
              </dt>
              <dd className="mt-4 grid grid-cols-3 gap-x-4">
                <span>
                  <span className="numeral block text-[clamp(2rem,4.2vw,3.6rem)]">{int(f.text_chars)}</span>
                  <span className="small">characters</span>
                </span>
                <span>
                  <span className="numeral block text-[clamp(2rem,4.2vw,3.6rem)]">{f.text_tables}</span>
                  <span className="small">tables</span>
                </span>
                <span>
                  <span className="numeral block text-[clamp(2rem,4.2vw,3.6rem)]">{int(f.approx_tokens)}</span>
                  <span className="small">tokens, about</span>
                </span>
              </dd>
              <dd className="mt-4 h-[3px] bg-[var(--line)]" aria-hidden="true">
                <span className="bar-grow block h-full bg-[var(--fg)]" style={{ width: `${(f.text_chars / max) * 100}%` }} />
              </dd>
              <dd className="mt-3 text-sm">
                <a className="link" href={f.source_url} rel="noopener noreferrer">Read it on SEC EDGAR<span className="sr-only"> ({f.company})</span></a>
              </dd>
            </div>
          ))}
          </dl>
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
            <Chip kind="measured" />
            <span className="small">Tokens here are characters divided by four. A model reads, and is billed, in tokens.</span>
          </p>
          <p className="small mt-6 max-w-[32rem]">Behind: a bank&rsquo;s printed statement of accounts, 1895, public domain. Beside each filing: a warehouse aisle (USDA, public domain) and a running track (Kolleen Gladden, CC0).</p>
        </Reveal>
      </div>
    </section>
  );
}

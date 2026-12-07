import { Chip, Label } from '@/components/ds';
import { Photo } from '@/components/Photo';
import { Reveal } from '@/components/Reveal';
import { longDate, int } from '@/lib/format';
import type { Filing } from '@/lib/types';

/** "What a 10-K is": the two filings' real sizes on the plain night surface, with the covers of the two saved
 *  reports beside them as a figure (not behind them), so the figures keep their contrast.
 *  The thickness of each stack is drawn to scale (characters). */
export function TenK({ filings, photo, thumbs = {} }: { filings: Filing[]; photo: string; thumbs?: Record<string, string> }) {
  const max = Math.max(...filings.map((f) => f.text_chars));
  return (
    <section aria-labelledby="tenk-h" className="night relative isolate overflow-hidden" id="the-filing">
      <div className="wrap screen">
        <div className="grid-12 gap-y-14">
        <div className="lg:col-span-7">
          <Label n="03">What a 10-K is</Label>
          <h2 id="tenk-h" className="display-l mt-5">The annual report every US public company files.</h2>
          <p className="lede mt-6">
            The business, its risks, and audited financial statements with their notes, in one long document. The answer to a question is usually
            one row of one table in it.
          </p>
          <Reveal className="mt-14">
            <dl>
              {filings.map((f) => (
                <div key={f.ticker} className="border-t border-[var(--line-strong)] py-6 first:border-t-[var(--fg)]">
                  <dt className="flex items-center gap-4">
                    {thumbs[f.ticker] ? <Photo name={thumbs[f.ticker]!} alt="" ratio={4 / 3} className="w-14 shrink-0 sm:w-[4.5rem]" sizes="72px" /> : null}
                    <span className="flex flex-1 flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                      <span className="display-s">{f.company}</span>
                      <span className="small">Form {f.form}, fiscal {f.fiscal_year}, filed {longDate(f.filing_date)}</span>
                    </span>
                  </dt>
                  <dd className="mt-4 grid grid-cols-3 gap-x-4">
                    <span>
                      <span className="numeral block text-[clamp(1.9rem,3.8vw,3.3rem)]">{int(f.text_chars)}</span>
                      <span className="small">characters</span>
                    </span>
                    <span>
                      <span className="numeral block text-[clamp(1.9rem,3.8vw,3.3rem)]">{f.text_tables}</span>
                      <span className="small">tables</span>
                    </span>
                    <span>
                      <span className="numeral block text-[clamp(1.9rem,3.8vw,3.3rem)]">{int(f.approx_tokens)}</span>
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
          </Reveal>
        </div>
        <figure className="lg:col-span-4 lg:col-start-9 lg:self-center">
          <div className="relative">
            <Photo name={photo} alt="The first pages of the two annual reports we saved: Costco Wholesale Corporation's Form 10-K for the fiscal year ended August 30, 2026, and NIKE, Inc.'s Form 10-K for the fiscal year ended May 31, 2026." sizes="(min-width: 1024px) 28vw, 80vw" className="mx-auto max-w-[22rem] lg:max-w-none" />
          </div>
          <figcaption className="caption mx-auto max-w-[22rem] lg:max-w-none">
            <b>The two reports we used:</b> the cover pages of our saved copies, downloaded from SEC EDGAR. Beside each company: a Costco warehouse (玄史生, CC0) and a wall of running shoes (MarkBuckawicki, CC0), as context only; neither company is involved in this project.
          </figcaption>
        </figure>
        </div>
      </div>
    </section>
  );
}

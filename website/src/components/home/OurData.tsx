import { Chip, Label } from '@/components/ds';
import { Icon } from '@/components/icons';
import { Photo } from '@/components/Photo';
import { Reveal } from '@/components/Reveal';
import { Term } from '@/components/Term';
import { int, longDate } from '@/lib/format';
import type { Filing } from '@/lib/types';

export interface DataQuestion { qid: string; label: string; category: string; answerable: boolean }
export interface QuestionGroup { title: string; questions: DataQuestion[] }

/** Section 3 of the home page: the two annual reports (sizes to scale) beside their cover pages, then the eight
 *  questions grouped by company. Links on to /filings for the detail. */
export function OurData({ filings, groups, coverPhoto, thumbs = {} }: { filings: Filing[]; groups: QuestionGroup[]; coverPhoto: string; thumbs?: Record<string, string> }) {
  const max = Math.max(...filings.map((f) => f.text_chars));
  const total = groups.reduce((n, g) => n + g.questions.length, 0);
  return (
    <section aria-labelledby="data-h" id="data" className="paper section-pad overflow-x-clip">
      <div className="wrap">
        <div className="grid-12 gap-y-6">
          <div className="lg:col-span-7">
            <Label n="03">Our data</Label>
            <h2 id="data-h" className="display-l mt-5">Two annual reports and {total} questions</h2>
          </div>
          <p className="lede lg:col-span-4 lg:col-start-9 lg:self-end">
            We downloaded Costco&rsquo;s and Nike&rsquo;s fiscal 2026 reports from <Term k="edgar">SEC EDGAR</Term> and saved fixed copies, so every test read exactly the same text.
          </p>
        </div>

        <div className="mt-14 grid-12 gap-y-12">
          <Reveal className="lg:col-span-7">
            <dl>
              {filings.map((f) => (
                <div key={f.ticker} className="border-t border-rule py-6 first:border-t-[var(--line-strong)]">
                  <dt className="flex items-center gap-4">
                    {thumbs[f.ticker] ? <Photo name={thumbs[f.ticker]!} alt="" ratio={4 / 3} className="w-14 shrink-0 overflow-hidden rounded-[6px] sm:w-16" sizes="64px" /> : null}
                    <span className="flex flex-1 flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                      <span className="display-s">{f.company}</span>
                      <span className="small">Form {f.form}, <Term k="fiscal-year">fiscal</Term> {f.fiscal_year}, filed {longDate(f.filing_date)}</span>
                    </span>
                  </dt>
                  <dd className="mt-4 grid grid-cols-3 gap-x-4">
                    <span>
                      <span className="numeral block text-[clamp(1.6rem,3vw,2.6rem)]">{int(f.text_chars)}</span>
                      <span className="small">characters</span>
                    </span>
                    <span>
                      <span className="numeral block text-[clamp(1.6rem,3vw,2.6rem)]">{f.text_tables}</span>
                      <span className="small">tables</span>
                    </span>
                    <span>
                      <span className="numeral block text-[clamp(1.6rem,3vw,2.6rem)]">{int(f.approx_tokens)}</span>
                      <span className="small">tokens, roughly</span>
                    </span>
                  </dd>
                  <dd className="mt-4 h-[3px] rounded-full bg-[var(--line)]" aria-hidden="true">
                    <span className="bar-grow block h-full rounded-full bg-accent-deep" style={{ width: `${(f.text_chars / max) * 100}%` }} />
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
              <Chip kind="measured" />
              <span className="small">Length of our plain-text copies; the bars are drawn to scale. Tokens estimated as characters divided by four.</span>
            </p>
          </Reveal>
          <figure className="lg:col-span-4 lg:col-start-9 lg:self-start">
            <Photo name={coverPhoto} alt="The first pages of the two annual reports we saved: Costco Wholesale Corporation's Form 10-K for the fiscal year ended August 30, 2026, and NIKE, Inc.'s Form 10-K for the fiscal year ended May 31, 2026." sizes="(min-width: 1024px) 28vw, 90vw" className="photo-doc overflow-hidden rounded-[6px]" />
            <figcaption className="caption">
              <b>The cover pages of our saved copies.</b> Beside each company name: a Costco warehouse (玄史生, CC0) and a wall of running shoes (MarkBuckawicki, CC0), as context only. Neither company is involved in this project.
            </figcaption>
            <p className="mt-6 text-[0.95rem] text-soft">
              <b className="font-medium text-fg">Why these two?</b> A retailer and a consumer-brand company with different fiscal year-ends and different reporting habits, and reports recent enough that the AI was unlikely to have seen them during training.
            </p>
          </figure>
        </div>

        <div className="mt-20 border-t border-[var(--line-strong)] pt-8">
          <div className="grid-12 gap-y-4">
            <h3 className="display-s lg:col-span-4">The {total} questions</h3>
            <p className="text-soft lg:col-span-7 lg:col-start-6">
              Each one has a single correct answer in our <Term k="answer-key">answer key</Term>. They range from copying one number to reconciling a <Term k="non-gaap">non-GAAP</Term> figure or comparing both companies. One question is unanswerable on purpose: the right response is to say the report doesn&rsquo;t contain it.
            </p>
          </div>
          <div className="mt-8 grid gap-x-10 gap-y-8 md:grid-cols-3">
            {groups.map((g) => (
              <div key={g.title}>
                <p className="label">{g.title} <span className="text-muted">({g.questions.length})</span></p>
                <ul className="mt-3">
                  {g.questions.map((q) => (
                    <li key={q.qid} className="grid grid-cols-[2.6rem_1fr] gap-x-2 border-t border-rule py-2.5 text-[0.95rem]">
                      <span className="fig pt-0.5 text-xs text-muted">{q.qid}</span>
                      <span>
                        <span className="text-fg">{q.label}</span>
                        <span className="small block">
                          {q.category}
                          {q.answerable ? null : (
                            <span className="ml-1.5 inline-flex items-center gap-1 text-fg"><Icon name="circle-slash" size={13} aria-hidden="true" />not in the report</span>
                          )}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <p className="mt-10"><a href="/filings/" className="go">Open the reports and find each answer yourself</a></p>
        </div>
      </div>
    </section>
  );
}

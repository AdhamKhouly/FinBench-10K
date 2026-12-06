import type { Metadata } from 'next';
import { Label } from '@/components/ds';
import { Photo } from '@/components/Photo';
import { ResultsDashboard } from '@/components/ResultsDashboard';
import { metrics } from '@/lib/data';
import { longDate, points } from '@/lib/format';

export const metadata: Metadata = {
  title: 'Results',
  description: 'Accuracy, evidence, consistency, tokens, latency, estimated cost and reliability for every FinBench-10K experiment, from the canonical runs, with filters.',
  alternates: { canonical: '/results' },
};

export default function ResultsPage() {
  const c = metrics.counts;
  return (
    <>
      <section className="night relative overflow-hidden" aria-labelledby="results-h">
        <div className="wrap grid-12 gap-y-10 pb-14 pt-14 lg:pb-20 lg:pt-20">
          <figure className="order-2 lg:order-1 lg:col-span-3">
            <Photo name="account-book-1766" alt="A handwritten account book from 1766: two pages of dated entries with pounds, shillings and pence in ruled columns." ratio={3 / 4} grade="low" position="80% 40%" sizes="(min-width: 1024px) 22vw, 60vw" className="max-w-[18rem]" />
            <figcaption className="caption">A ledger of 1766. The runs below are kept the same way: one line each. Wellcome Collection, CC BY 4.0.</figcaption>
          </figure>
          <div className="order-1 lg:order-2 lg:col-span-8 lg:col-start-5 lg:self-center">
            <Label>The results</Label>
            <h1 id="results-h" className="display-l mt-6">Results from the canonical runs.</h1>
            <p className="lede mt-7">
              {c.planned_runs} planned runs, {c.completed_runs} completed, all on {longDate(metrics.reliability.E1.first_attempt_utc.slice(0, 10))}. Filter by experiment,
              company, category or question; every figure is recomputed from the saved runs with the published definitions.
            </p>
            <p className="mt-8 max-w-[38rem] border-l-2 border-amber pl-4 text-[0.98rem] text-soft" data-testid="caveat">
              <strong className="font-medium text-fg">{c.questions} questions, not {c.completed_flash_runs} independent questions.</strong> The {c.completed_flash_runs} completed runs are repeats of the
              same {c.questions} questions on {c.companies} filings. One question moves a percentage by {points(1 / c.questions)}, and no significance test is reported. Scores are
              provisional until the answer key has human sign-off.
            </p>
          </div>
        </div>
      </section>
      <ResultsDashboard />
    </>
  );
}

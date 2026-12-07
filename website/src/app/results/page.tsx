import type { Metadata } from 'next';
import { Label } from '@/components/ds';
import { Photo } from '@/components/Photo';
import { ResultsDashboard } from '@/components/ResultsDashboard';
import { Term } from '@/components/Term';
import { metrics } from '@/lib/data';
import { longDate, points } from '@/lib/format';

export const metadata: Metadata = {
  title: 'Results',
  description: 'What we found: how accurate Gemini was on Costco’s and Nike’s annual reports, what each set-up cost and how fast it answered, with every detailed metric and filters.',
  alternates: { canonical: '/results' },
};

export default function ResultsPage() {
  const c = metrics.counts;
  return (
    <>
      <section className="night relative overflow-hidden" aria-labelledby="results-h">
        <div className="wrap grid-12 gap-y-10 pb-14 pt-14 lg:pb-20 lg:pt-20">
          <figure className="order-2 lg:order-1 lg:col-span-3">
            <Photo name="report-nike-ebit" alt="Page 34 of Nike's annual report: the reconciliation of net income to EBIT for fiscal 2026, 2025 and 2024. The rows for net income, interest, income tax expense and EBIT are highlighted." className="photo-doc max-w-[18rem]" ratio={3 / 4} position="50% 0%" sizes="(min-width: 1024px) 22vw, 60vw" />
            <figcaption className="caption">Nike&rsquo;s EBIT reconciliation (question N02). In one attempt the AI gave every number right but labelled two lines non-GAAP instead of GAAP, so we scored it as partially correct. Highlight added by us.</figcaption>
          </figure>
          <div className="order-1 lg:order-2 lg:col-span-8 lg:col-start-5 lg:self-center">
            <Label>Results</Label>
            <h1 id="results-h" className="display-l mt-6">What did we find?</h1>
            <p className="lede mt-7">
              We asked Gemini {c.questions} questions about Costco&rsquo;s and Nike&rsquo;s fiscal 2026 annual reports, giving it different amounts of the report each time. This page answers three questions: how accurate the AI
              was, how much it cost and how fast it was. All tests ran on {longDate(metrics.reliability.E1.first_attempt_utc.slice(0, 10))}.
            </p>
            <div className="mt-8 max-w-[40rem] space-y-3 border-l-2 border-accent pl-4 text-[0.98rem] text-soft" data-testid="caveat">
              <p>
                <strong className="font-medium text-fg">{c.questions} questions, not {c.completed_flash_runs} independent questions.</strong> We planned {c.planned_runs} tests and {c.completed_runs} completed: {c.completed_flash_runs} with
                Gemini 3.8 Flash and {c.completed_argon_runs} with the larger Gemini 4 Argon. The main comparison uses the {c.completed_flash_runs} Flash tests, which repeat the same {c.questions} questions, so a question missed in
                every attempt moves a percentage by {points(1 / c.questions).replace(' pts', ' points')}.
              </p>
              <p>
                Scores are <Term k="provisional">provisional</Term>: the answer key is awaiting manual verification by a second person.
              </p>
            </div>
          </div>
        </div>
      </section>
      <ResultsDashboard />
    </>
  );
}

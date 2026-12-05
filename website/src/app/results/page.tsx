import type { Metadata } from 'next';
import { ResultsDashboard } from '@/components/ResultsDashboard';
import { PageIntro } from '@/components/ui';
import { metrics } from '@/lib/data';
import { longDate } from '@/lib/format';

export const metadata: Metadata = {
  title: 'Results Dashboard',
  description: 'Accuracy, evidence, tokens, latency, estimated cost and reliability for every FinBench-10K experiment, from the canonical runs.',
  alternates: { canonical: '/results' },
};

export default function ResultsPage() {
  return (
    <>
      <PageIntro title="Results from the canonical runs">
        <p>
          {metrics.counts.planned_runs} planned runs, {metrics.counts.completed_runs} completed, all on {longDate(metrics.reliability.E1.first_attempt_utc.slice(0, 10))}. Filter by experiment, company,
          category or question; every figure is recomputed from the saved runs with the same definitions as the published metrics.
        </p>
      </PageIntro>
      <ResultsDashboard />
    </>
  );
}

import type { Metadata } from 'next';
import { Label } from '@/components/ds';
import { FilingExplorer, type ExplorerCompany, type ExplorerQuestionView } from '@/components/filing/FilingExplorer';
import { CATEGORY_LABEL, COMPARABLE, QIDS, QUESTION_SHORT, SHORT_LABEL, filingBySource, metrics } from '@/lib/data';
import { cellsOf, explorer, lineOf, type Source } from '@/lib/explorer';
import { int, unitValue } from '@/lib/format';

export const metadata: Metadata = {
  title: 'The filings',
  description: `The ${QIDS.length} benchmark questions on their pages of the Costco and Nike fiscal 2026 10-K filings: find the row, see the expected answer and which experiments got it right.`,
};

const BASIS: Record<string, string> = {
  GAAP_reported: 'GAAP, as reported',
  non_GAAP: 'non-GAAP',
  company_defined_KPI: 'as the company defines it',
  derived_from_GAAP: 'calculated from GAAP figures',
};

export default function FilingsPage() {
  const companies: ExplorerCompany[] = (['costco', 'nike'] as Source[]).map((key) => {
    const f = filingBySource(key);
    return { key, name: key === 'costco' ? 'Costco' : 'Nike', form: f?.form ?? '10-K', edgar: f?.source_url ?? '', total: explorer.total_lines[key] };
  });

  // Rows of the revenue question that look like the answer and are not.
  const near: Record<number, string> = {};
  const ns = explorer.find.rows.find((r) => r.key === 'net_sales');
  const us = explorer.find.rows.find((r) => r.key === 'us_segment');
  const fees = explorer.questions.C01?.windows.flatMap((w) => w.lines).find((l) => /^\| Membership fees/.test(l.text));
  if (ns) near[ns.n] = `Close. Net sales leaves out ${cellsOf(fees?.text ?? '')[1] ?? 'the'} membership fees, which are revenue too.`;
  if (us && lineOf('C01', 'costco', us.n)) near[us.n] = 'Same label, wrong table: this is the United States segment, not the whole company.';

  const questions: ExplorerQuestionView[] = QIDS.map((qid) => {
    const m = metrics.questions[qid]!;
    const x = explorer.questions[qid]!;
    return {
      qid,
      short: QUESTION_SHORT[qid] ?? qid,
      question: m.question,
      category: CATEGORY_LABEL[m.category] ?? m.category,
      scope: m.company_scope as Source | 'both',
      answerable: m.answerable,
      expected: m.expected.map((e) => ({ label: e.label, value: unitValue(e.value, e.unit), basis: BASIS[e.basis] ?? e.basis, period: e.period, company: e.company })),
      keyPoints: m.key_points,
      calculation: x.calculation,
      location: x.location,
      windows: x.windows,
      results: COMPARABLE.map((e) => ({ id: e, label: SHORT_LABEL[e], correct: metrics.by_experiment_question[e][qid]?.n_correct ?? 0, completed: metrics.by_experiment_question[e][qid]?.n_completed ?? 0 })),
      near: qid === 'C01' ? near : {},
      why: m.answerable
        ? undefined
        : 'E-commerce sits inside “Other Businesses” (line 154). Costco’s segments follow geography, and operating income is given only for the United States, Canada, Other International and in total (Note 11). E-commerce sales are allocated to merchandise categories (line 1561). No e-commerce profit figure exists.',
    };
  });

  return (
    <div className="paper">
      <header className="wrap grid-12 gap-y-6 pb-14 pt-14 md:pt-24">
        <div className="lg:col-span-8">
          <Label>The filings</Label>
          <h1 className="display-l mt-5">Every question, on its page of the 10-K.</h1>
        </div>
        <p className="lede lg:col-span-4 lg:self-end">
          {QIDS.length} questions, two filings of {int(explorer.total_lines.costco)} and {int(explorer.total_lines.nike)} lines. Find the row yourself, then see what the
          model was expected to say.
        </p>
      </header>
      <div className="wrap pb-28">
        <FilingExplorer companies={companies} questions={questions} />
      </div>
    </div>
  );
}

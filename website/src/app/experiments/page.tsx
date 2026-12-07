import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Label } from '@/components/ds';
import { ExperimentExplorer, type Example } from '@/components/ExperimentExplorer';
import { Bench } from '@/components/lab/Bench';
import { Photo } from '@/components/Photo';
import { MODEL_LABEL, metrics } from '@/lib/data';
import { longDate } from '@/lib/format';
import { labQuestions } from '@/lib/lab';
import { findRun } from '@/lib/runs';
import type { ExpId } from '@/lib/types';

export const metadata: Metadata = {
  title: 'Experiment laboratory',
  description: 'Compare the recorded answers to the same question with no context, the full filing, retrieval and an oracle excerpt, and watch the scorer grade each one check by check.',
  alternates: { canonical: '/experiments' },
};

// Saved runs shown as specimens for each experiment, and why. The content itself is read from canonical_runs.json.
const PICKS: Record<ExpId, [string, number, string][]> = {
  E0: [
    ['C01', 1, 'With no filing the model declines. The figure exists, so this counts against accuracy.'],
    ['C04', 1, 'The one question with no answer in the filing. Declining is correct here, and it is the only correct E0 result.'],
  ],
  E1: [
    ['C01', 1, 'A correct structured answer with the table row quoted as evidence.'],
    ['C02', 1, 'The figure is right, but one quoted passage is not word for word in the filing. Unsupported quotes appeared only in E1, on this question.'],
    ['N01', 1, 'A narrative point: the filing has no line called operating income. The judge confirms the answer says so.'],
  ],
  E2: [
    ['C01', 1, 'The only larger-model run that returned an answer. One run is not a sample.'],
    ['C04', 1, 'What the other planned runs look like: no answer, an API capacity error.'],
  ],
  E3: [
    ['C03', 1, 'The retrieval miss. The segment table was not among the retrieved chunks, and the model says so instead of guessing.'],
    ['N02', 2, 'All four figures are right. Two adjustment lines are labelled non-GAAP where the key says GAAP, so the case is partially correct.'],
    ['N02', 1, 'The same question and the same retrieved context, one repeat earlier. Here the labels are right.'],
    ['C01', 1, 'Retrieval working as intended: the revenue row was in the top chunks.'],
  ],
  E4: [
    ['C01', 1, 'The same answer as the full filing, from a short hand-picked excerpt.'],
    ['C03', 1, 'The question retrieval missed. With the segment table in the excerpt, the model answers it.'],
    ['N01', 1, 'Narrative point confirmed by the judge. Its note on the evidence is worth reading.'],
  ],
};

export default function ExperimentsPage() {
  const day = longDate(metrics.reliability.E1.first_attempt_utc.slice(0, 10));
  const recorded = `Recorded on ${day} — no live model call`;
  const flash = MODEL_LABEL[metrics.experiments.E1.model] ?? metrics.experiments.E1.model;
  const examples = Object.fromEntries(
    (Object.keys(PICKS) as ExpId[]).map((e) => [
      e,
      PICKS[e].flatMap(([qid, rep, note]): Example[] => {
        const run = findRun(e, qid, rep);
        return run ? [{ run, note, question: metrics.questions[qid]?.question ?? qid }] : [];
      }),
    ]),
  ) as Record<ExpId, Example[]>;

  return (
    <>
      {/* ================================================================ night: the laboratory */}
      <section className="night relative overflow-hidden" aria-labelledby="lab-h">
        <div className="wrap grid-12 gap-y-10 pb-16 pt-14 lg:pb-24 lg:pt-20">
          <div className="lg:col-span-7 lg:self-center">
            <Label>The experiment laboratory</Label>
            <h1 id="lab-h" className="display-l mt-6">Five experiments. One question at a time.</h1>
            <p className="lede mt-7">
              Pick a question. See what the model said when it had nothing, the whole filing, a few retrieved passages or the exact page, and watch the
              scorer decide.
            </p>
            <p className="lab-recorded mt-8">{recorded}</p>
            <p className="mt-8 flex flex-wrap gap-x-8 gap-y-1">
              <a href="#bench" className="go">Go to the bench</a>
              <a href="#setups" className="go text-soft">The five set-ups</a>
            </p>
          </div>
          <figure className="lg:col-span-4 lg:col-start-9">
            <Photo name="report-costco-income-statement" alt="Page 37 of Costco's annual report: the consolidated statements of income for fiscal 2026, 2025 and 2024. The total revenue row, 303,154 million dollars for fiscal 2026, is highlighted." className="photo-doc" ratio={4 / 3} position="50% 30%" sizes="(min-width: 1024px) 30vw, 100vw" priority />
            <figcaption className="caption">The page behind question C01: Costco&rsquo;s income statement, from our saved copy of the report. Every reply on this page is the saved text of one recorded call. Highlight added by us.</figcaption>
          </figure>
        </div>
      </section>

      {/* ================================================================ paper: the bench */}
      <section id="bench" className="paper section-pad scroll-mt-14" aria-labelledby="bench-h">
        <div className="wrap">
          <div className="grid-12 gap-y-6">
            <div className="lg:col-span-7">
              <Label n="01">The bench</Label>
              <h2 id="bench-h" className="display-l mt-5">One question, four ways to read the filing.</h2>
            </div>
            <p className="lede lg:col-span-4 lg:col-start-9 lg:self-end">Same model, same prompt. The only difference between the columns is what the model could read.</p>
          </div>
          <div className="mt-12">
            <Bench questions={labQuestions()} recorded={recorded} model={flash} />
          </div>
        </div>
      </section>

      {/* ================================================================ night: the five set-ups */}
      <section id="setups" className="night section-pad scroll-mt-14" aria-labelledby="setups-h">
        <div className="wrap">
          <div className="grid-12 gap-y-6">
            <div className="lg:col-span-7">
              <Label n="02">The five set-ups</Label>
              <h2 id="setups-h" className="display-l mt-5">What each experiment hands the model.</h2>
            </div>
            <p className="lede lg:col-span-4 lg:col-start-9 lg:self-end">E2 is here as a completion record only: {metrics.by_experiment.E2.n_completed} of {metrics.by_experiment.E2.n_planned} runs came back.</p>
          </div>
          <div className="mt-12">
            <Suspense fallback={<ExperimentExplorer examples={examples} selected="E0" />}>
              <ExperimentExplorer examples={examples} />
            </Suspense>
          </div>
        </div>
      </section>
    </>
  );
}

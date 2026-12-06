import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ExperimentExplorer, type Example } from '@/components/ExperimentExplorer';
import { ScoreWalkthrough } from '@/components/ScoreWalkthrough';
import { PageIntro, Section } from '@/components/ui';
import { metrics } from '@/lib/data';
import { findRun } from '@/lib/runs';
import { buildScoreCase, type ScoreCase } from '@/lib/scorecase';
import type { ExpId } from '@/lib/types';

export const metadata: Metadata = {
  title: 'Experiment Explorer',
  description: 'What each of the five experiments sent to the model, how they differ, what was measured, and real answers from the canonical runs.',
  alternates: { canonical: '/experiments' },
};

// Which saved runs to show for each experiment, and why. The content itself is read from canonical_runs.json.
const PICKS: Record<ExpId, [string, number, string][]> = {
  E0: [
    ['C01', 1, 'With no filing the model declines. The figure exists, so this counts against accuracy.'],
    ['C04', 1, 'The one question with no answer in the filing. Declining is correct here, and it is the only correct E0 result.'],
  ],
  E1: [
    ['C01', 1, 'A correct structured answer with the table row quoted as evidence.'],
    ['C02', 1, 'The figure is right, but one of the quoted passages is not word for word in the filing. Unsupported quotes appeared only in E1, on this question.'],
    ['N01', 1, 'A question with a narrative point: the filing has no line called operating income. The judge confirms the answer says so.'],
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

// Saved runs the scoring walkthrough can replay: a partial score, a correct answer, a wrong refusal,
// a correct refusal and an answer that also needed the judge.
const SCORED: [ExpId, string, number][] = [['E3', 'N02', 2], ['E1', 'C01', 1], ['E3', 'C03', 1], ['E0', 'C04', 1], ['E1', 'N01', 1]];

export default function ExperimentsPage() {
  const scored = SCORED.flatMap(([e, qid, rep]): ScoreCase[] => {
    const run = findRun(e, qid, rep);
    const q = metrics.questions[qid];
    const c = run && q ? buildScoreCase(run, q) : null;
    return c ? [c] : [];
  });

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
      <PageIntro title="Five experiments. Only the context changes.">
        <p>
          Pick an experiment to see what the model was given, how the setup differs from the others, what was measured, and answers taken from the saved
          runs.
        </p>
      </PageIntro>
      <Suspense fallback={<ExperimentExplorer examples={examples} selected="E0" />}>
        <ExperimentExplorer examples={examples} />
      </Suspense>
      {scored.length ? (
        <Section
          id="scoring"
          title="Watch one saved answer get scored"
          lead={
            <p>
              The scorer applies the same fixed checks to every reply, in this order. Pick a saved run and follow it through. Each verdict shown is the
              one stored with that run; nothing is re-scored in your browser.
            </p>
          }
        >
          <ScoreWalkthrough cases={scored} />
        </Section>
      ) : null}
    </>
  );
}

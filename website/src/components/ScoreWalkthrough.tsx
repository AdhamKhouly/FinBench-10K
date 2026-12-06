'use client';

import { useInView } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { Icon, type IconName } from '@/components/icons';
import { Provenance, outcomeClass } from '@/components/ui';
import { OUTCOME_LABEL, TAG_LABEL } from '@/lib/data';
import { useReducedMotionPref } from '@/lib/hooks';
import type { ScoreCase, Verdict } from '@/lib/scorecase';

interface Check {
  key: string;
  icon: IconName;
  title: string;
  /** What the check asks, shown before the verdict is in. */
  ask: string;
  /** What the scorer found, shown with the verdict. */
  plain: string;
  verdict: Verdict;
  /** The model's reply next to the key. Differences are marked only once the check has run. */
  body: (revealed: boolean) => React.ReactNode;
}

const FIELD_ICON: Record<string, IconName> = { value: 'hash', unit: 'ruler', basis: 'tag' };

function Mark({ verdict, shown, delay = 0 }: { verdict: Verdict; shown: boolean; delay?: number }) {
  const tone = verdict === 'pass' ? 'bg-ledger text-ink' : verdict === 'fail' ? 'bg-amber text-ink' : 'border border-rule text-muted';
  return (
    <span
      className={`score-mark inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${shown ? tone : 'border border-rule text-transparent'}`}
      data-shown={shown}
      data-verdict={shown ? verdict : 'pending'}
      style={{ animationDelay: `${delay}ms` }}
    >
      {shown ? (
        verdict === 'pass' ? <Icon name="check" size={13} strokeWidth={3} /> : verdict === 'fail' ? <Icon name="x" size={13} strokeWidth={3} /> : <span aria-hidden="true" className="h-px w-2 bg-muted" />
      ) : null}
      <span className="sr-only">{shown ? (verdict === 'pass' ? 'passed' : verdict === 'fail' ? 'failed' : 'not applicable') : 'not checked yet'}</span>
    </span>
  );
}

function checksOf(c: ScoreCase): Check[] {
  const out: Check[] = [];
  out.push({
    key: 'abstention',
    icon: 'circle-slash',
    title: 'Answer or decline',
    ask: 'Did the model answer when it should, and decline when it should?',
    plain: c.abstention.key ? 'The filing holds the answer, so the model should answer.' : 'The filing does not disclose this figure, so the right reply is to decline.',
    verdict: c.abstention.verdict,
    body: () => (
      <p className="fig text-[0.8rem] text-soft">
        model: answerable = {String(c.abstention.model)} <span className="text-muted">/ key: {String(c.abstention.key)}</span>
      </p>
    ),
  });
  if (c.noValues) {
    out.push({
      key: 'values',
      icon: 'hash',
      title: 'Value, unit and basis',
      ask: 'Is every expected figure there, with the right value, unit and accounting basis?',
      plain: c.abstention.key ? 'The model returned no figure, so there is nothing to grade and the numeric score is 0.' : 'No figure was returned, which is what the key expects here.',
      verdict: c.abstention.key ? 'fail' : 'pass',
      body: () => <p className="fig text-[0.8rem] text-soft">values returned: 0</p>,
    });
  } else {
    for (const comp of c.components) {
      out.push({
        key: `c-${comp.name}`,
        icon: 'scale',
        title: comp.keyLabel,
        ask: 'Does this figure match the key in value, then unit, then accounting basis?',
        plain: comp.status === 'correct' ? 'The figure matches the key in value, unit and accounting basis.' : comp.status === 'wrong_basis' ? 'The number and unit are right, but it is filed under the wrong accounting basis, so it earns no credit.' : `Scored as ${comp.status.replace(/_/g, ' ')}.`,
        verdict: comp.status === 'correct' ? 'pass' : 'fail',
        body: (revealed) => (
          <ul className="grid gap-1.5 sm:grid-cols-3">
            {comp.fields.map((f) => {
              const bad = revealed && f.verdict === 'fail';
              return (
                <li key={f.field} className={`rounded-sm px-2 py-1.5 transition-colors duration-300 ${bad ? 'bg-amber/15 ring-1 ring-inset ring-amber/60' : 'bg-ink-3'}`} data-field={f.field} data-verdict={revealed ? f.verdict : 'pending'}>
                  <span className="flex items-center gap-1.5 text-xs text-muted">
                    <Icon name={FIELD_ICON[f.field] ?? 'hash'} size={13} />
                    {f.field}
                    {revealed && f.verdict !== 'skipped' ? <Icon name={f.verdict === 'pass' ? 'check' : 'x'} size={13} strokeWidth={2.6} className={`ml-auto ${bad ? 'text-amber' : 'text-ledger'}`} /> : null}
                  </span>
                  <span className={`fig mt-0.5 block break-words text-[0.8rem] ${bad ? 'text-amber' : 'text-paper'}`}>{f.got}</span>
                  <span className={`fig block text-[0.72rem] ${bad ? 'text-soft' : 'text-muted'}`}>key: {f.want}</span>
                </li>
              );
            })}
          </ul>
        ),
      });
    }
  }
  out.push({
    key: 'entity',
    icon: 'building-2',
    title: 'Company and period',
    ask: 'Is the answer about the right company and the right fiscal year?',
    plain: c.entity.verdict === 'skipped' ? 'Checked only when the model gives an answer to grade.' : 'The answer must name the expected company and fiscal year.',
    verdict: c.entity.verdict,
    body: () => (
      <p className="fig text-[0.8rem] text-soft">
        {c.entity.company}, {c.entity.period}
        {c.entity.wantCompany && c.entity.verdict !== 'skipped' ? <span className="text-muted"> / key: {c.entity.wantCompany}, {c.entity.wantPeriod}</span> : null}
      </p>
    ),
  });
  out.push({
    key: 'evidence',
    icon: 'quote',
    title: 'Evidence quotes',
    ask: 'Can each quoted passage be found, word for word, in the filing it names?',
    plain: c.evidence.total === 0 ? 'The reply quoted no passage, so there is nothing to look up.' : 'Each quoted passage is searched for, word for word, in the filing it names. This is reported next to the outcome; it does not change it.',
    verdict: c.evidence.verdict,
    body: (revealed) => <p className="fig text-[0.8rem] text-soft">{revealed ? `${c.evidence.found} of ${c.evidence.total} quotes found verbatim` : `${c.evidence.total} ${c.evidence.total === 1 ? 'quote' : 'quotes'} to look up`}</p>,
  });
  if (c.narrative) {
    out.push({
      key: 'narrative',
      icon: 'message-square-text',
      title: 'Narrative point',
      ask: 'Does the answer also make the statement the key requires?',
      plain: 'This question also needs a statement, not only a number. An LLM judge confirms it; the judge never changes the numeric score.',
      verdict: c.narrative.verdict,
      body: (revealed) => <p className="fig text-[0.8rem] text-soft">{revealed ? `judge: ${c.narrative?.hit} of ${c.narrative?.total} points confirmed` : `${c.narrative?.total} narrative ${c.narrative?.total === 1 ? 'point' : 'points'} for the judge`}</p>,
    });
  }
  return out;
}

const STEP_MS = 850;

export function ScoreWalkthrough({ cases }: { cases: ScoreCase[] }) {
  const root = useRef<HTMLDivElement>(null);
  const seen = useInView(root, { once: true, margin: '0px 0px -25% 0px' });
  const reduced = useReducedMotionPref();
  const [index, setIndex] = useState(0);
  const c = cases[index] ?? cases[0];
  const checks = c ? checksOf(c) : [];
  const total = checks.length;
  // Server render, no JavaScript and reduced motion all show the finished scoring.
  const [step, setStep] = useState<number | null>(null);
  const done = step == null || step >= total;
  const at = step == null ? total : step;

  // First time the block is seen: play it once from the start.
  useEffect(() => {
    if (!seen || reduced) return;
    const t = window.setTimeout(() => setStep(0), 250);
    return () => window.clearTimeout(t);
  }, [seen, reduced]);

  useEffect(() => {
    if (step == null || step >= total) return;
    const t = window.setTimeout(() => setStep((s) => (s == null ? s : s + 1)), STEP_MS);
    return () => window.clearTimeout(t);
  }, [step, total]);

  if (!c) return null;
  const play = (i: number) => {
    setIndex(i);
    setStep(reduced ? null : 0);
  };
  const passed = checks.slice(0, at).filter((k) => k.verdict === 'pass').length;
  const failed = checks.slice(0, at).filter((k) => k.verdict === 'fail').length;
  const partial = c.outcome === 'PARTIAL' || c.outcome === 'FALSE_ABSTAIN';

  return (
    <div ref={root} className="panel overflow-hidden" data-testid="score-walkthrough" data-case={c.id} data-done={done}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule px-4 py-3 sm:px-5">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Saved run to score">
          {cases.map((k, i) => (
            <button key={k.id} type="button" className="btn fig !min-h-10 !px-3 text-[0.82rem]" aria-pressed={i === index} onClick={() => play(i)} data-case-button={k.id}>
              {k.exp} {k.qid} r{k.repeat}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <Provenance kind="measured" />
          <button type="button" className="btn !min-h-10 !px-3" onClick={() => play(index)} data-testid="score-replay">
            <Icon name="rotate-ccw" size={15} /> Replay
          </button>
          {!done ? (
            <button type="button" className="btn !min-h-10 !px-3" onClick={() => setStep(null)} data-testid="score-skip">
              Show result
            </button>
          ) : null}
        </div>
      </div>

      <div className="grid gap-0 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <div className="px-4 py-4 sm:px-5">
          <p className="fig text-sm text-ledger">{c.exp} / {c.qid} / repeat {c.repeat}</p>
          <p className="mt-1 max-w-2xl font-display text-[1.25rem] leading-snug text-paper">{c.question}</p>
          <ol className="mt-5 grid gap-2.5" aria-label="Checks applied by the scorer, in order">
            {checks.map((k, i) => {
              const state = i < at ? 'done' : i === at && !done ? 'active' : 'pending';
              return (
                <li key={`${c.id}-${k.key}`} className="score-row relative rounded-md border border-rule bg-ink px-3 py-3 sm:px-4" data-state={state} data-check={k.key}>
                  <div className="flex items-start gap-3">
                    <span className={`mt-0.5 ${state === 'pending' ? 'text-muted' : 'text-ledger'}`}><Icon name={k.icon} size={18} /></span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-3">
                        <h4 className="font-sans text-[0.95rem] font-medium tracking-normal text-paper">{k.title}</h4>
                        <Mark verdict={k.verdict} shown={state === 'done'} />
                      </div>
                      <p className="mt-0.5 text-sm text-soft">{state === 'done' ? k.plain : k.ask}</p>
                      <div className="mt-2">{k.body(state === 'done')}</div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>

        <aside className="border-t border-rule bg-ink-3/50 px-4 py-5 sm:px-5 lg:border-l lg:border-t-0" aria-label="Result of the scoring">
          <div className="lg:sticky lg:top-24">
            <p className="text-sm text-muted">Checks so far</p>
            <div className="mt-2 flex gap-1" aria-hidden="true">
              {checks.map((k, i) => (
                <span key={k.key} className={`h-2 flex-1 rounded-sm transition-colors duration-300 ${i >= at ? 'bg-ink-3 ring-1 ring-inset ring-rule' : k.verdict === 'pass' ? 'bg-ledger' : k.verdict === 'fail' ? 'bg-amber' : 'bg-muted/60'}`} />
              ))}
            </div>
            <p className="fig mt-2 text-sm text-soft">
              {passed} passed, {failed} failed, {at - passed - failed} not applicable, {total - at} to go
            </p>

            <div className="mt-6 border-t border-rule pt-5" role="status" aria-live="polite">
              {done ? (
                <div className="score-verdict" data-testid="score-verdict">
                  <p className="text-sm text-muted">Outcome class</p>
                  <p className="mt-1.5">
                    <span className={`inline-block rounded-sm px-2.5 py-1 text-sm font-semibold ${outcomeClass(c.outcome)}`}>{OUTCOME_LABEL[c.outcome] ?? c.outcome}</span>
                  </p>
                  {c.numericScore != null ? (
                    <>
                      <p className="mt-5 text-sm text-muted">Numeric score</p>
                      <p className={`fig mt-1 text-[2.6rem] leading-none ${partial ? 'text-amber' : 'text-ledger'}`} data-testid="score-numeric">
                        {c.numericScore}
                        <span className="ml-2 text-base text-muted">of 1</span>
                      </p>
                      <div className="mt-3 h-2 overflow-hidden rounded-sm bg-ink-3 ring-1 ring-inset ring-rule" aria-hidden="true">
                        <div className={`score-fill h-full ${partial ? 'bg-amber' : 'bg-ledger'}`} style={{ width: `${c.numericScore * 100}%` }} />
                      </div>
                      <p className="mt-2 text-sm text-soft">Only components that are right in value, unit and basis earn their weight. The outcome is correct only at a score of 1.</p>
                    </>
                  ) : (
                    <p className="mt-4 text-sm text-soft">An unanswerable question has no figure to grade, so it has no numeric score. Declining without stating a figure is the correct outcome.</p>
                  )}
                  {c.tags.length ? (
                    <ul className="mt-4 flex flex-wrap gap-2" aria-label="Error tags">
                      {c.tags.map((t) => (
                        <li key={t} className="rounded-full border border-rule px-2 py-0.5 text-xs text-soft">{TAG_LABEL[t] ?? t}</li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ) : (
                <p className="text-soft" data-testid="score-pending" aria-hidden="true">
                  Scoring check {Math.min(at + 1, total)} of {total}&hellip;
                </p>
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

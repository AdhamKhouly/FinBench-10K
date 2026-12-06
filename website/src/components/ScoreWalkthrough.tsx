'use client';

import { useInView } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { Icon, type IconName } from '@/components/icons';
import { Chip } from '@/components/ds';
import { OUTCOME_LABEL, TAG_LABEL } from '@/lib/data';
import { useReducedMotionPref } from '@/lib/hooks';
import type { ScoreCase, Verdict } from '@/lib/scorecase';

/* The scoring sheet. One saved run goes through the scorer's checks in order: answer or decline, each
 * figure (value, then unit, then basis), company and period, evidence quotes, and the judge's narrative
 * points where the key has them. Every verdict shown is the one stored with the run (components_json and
 * the saved l2/l7/quote/narrative fields); nothing is re-scored here. */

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
const FIELD_NAME: Record<string, string> = { value: 'Value', unit: 'Unit', basis: 'Basis' };

function Mark({ verdict, shown }: { verdict: Verdict; shown: boolean }) {
  const tone = verdict === 'pass' ? 'border-good text-good' : verdict === 'fail' ? 'border-bad text-bad' : 'border-rule text-muted';
  return (
    <span
      className={`score-mark inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-[1.5px] ${shown ? tone : 'border-dashed border-rule text-transparent'}`}
      data-shown={shown}
      data-verdict={shown ? verdict : 'pending'}
    >
      {shown ? (verdict === 'pass' ? <Icon name="check" size={15} strokeWidth={2.6} /> : verdict === 'fail' ? <Icon name="x" size={15} strokeWidth={2.6} /> : <span aria-hidden="true" className="h-px w-2.5 bg-current" />) : null}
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
      <p className="fig text-[0.78rem] text-soft">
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
      body: () => <p className="fig text-[0.78rem] text-soft">values returned: 0</p>,
    });
  } else {
    for (const comp of c.components) {
      out.push({
        key: `c-${comp.name}`,
        icon: 'scale',
        title: comp.keyLabel,
        ask: 'Does this figure match the key in value, then unit, then accounting basis?',
        plain:
          comp.status === 'correct'
            ? 'Matches the key in value, unit and basis.'
            : comp.status === 'wrong_basis'
              ? 'Right number and unit, filed under the wrong accounting basis: no credit.'
              : `Scored as ${comp.status.replace(/_/g, ' ')}.`,
        verdict: comp.status === 'correct' ? 'pass' : 'fail',
        body: (revealed) => (
          <ul className="grid gap-px overflow-hidden border border-rule bg-[var(--line)] sm:grid-cols-3">
            {comp.fields.map((f) => {
              const bad = revealed && f.verdict === 'fail';
              return (
                <li key={f.field} className={`grid grid-cols-[4.5rem_minmax(0,1fr)_auto] items-baseline gap-x-2 px-2 py-1.5 transition-colors duration-300 sm:block ${bad ? 'bg-[color-mix(in_srgb,var(--bad-fill)_7%,var(--surface))]' : 'bg-surface'}`} data-field={f.field} data-verdict={revealed ? f.verdict : 'pending'}>
                  <span className="flex items-center gap-1 text-[0.7rem] text-muted">
                    <Icon name={FIELD_ICON[f.field] ?? 'hash'} size={12} />
                    {FIELD_NAME[f.field]}
                    {revealed && f.verdict !== 'skipped' ? <Icon name={f.verdict === 'pass' ? 'check' : 'x'} size={12} strokeWidth={2.8} className={`ml-auto ${bad ? 'text-bad' : 'text-good'}`} /> : null}
                  </span>
                  <span className={`fig mt-0.5 block break-words text-[0.76rem] ${bad ? 'text-bad' : 'text-fg'}`}>{f.got}</span>
                  <span className="fig block break-words text-right text-[0.68rem] text-muted sm:text-left">key {f.want}</span>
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
      <p className="fig text-[0.78rem] text-soft">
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
    plain: c.evidence.total === 0 ? 'No passage quoted, so nothing to look up.' : 'Each quote is searched for, word for word, in the filing it names. Reported beside the outcome; it does not change it.',
    verdict: c.evidence.verdict,
    body: (revealed) => <p className="fig text-[0.78rem] text-soft">{revealed ? `${c.evidence.found} of ${c.evidence.total} quotes found verbatim` : `${c.evidence.total} ${c.evidence.total === 1 ? 'quote' : 'quotes'} to look up`}</p>,
  });
  if (c.narrative) {
    out.push({
      key: 'narrative',
      icon: 'message-square-text',
      title: 'Narrative point',
      ask: 'Does the answer also make the statement the key requires?',
      plain: 'This question also needs a statement. An LLM judge confirms it; the judge never changes the numeric score.',
      verdict: c.narrative.verdict,
      body: (revealed) => <p className="fig text-[0.78rem] text-soft">{revealed ? `judge: ${c.narrative?.hit} of ${c.narrative?.total} points confirmed` : `${c.narrative?.total} narrative ${c.narrative?.total === 1 ? 'point' : 'points'} for the judge`}</p>,
    });
  }
  return out;
}

const STEP_MS = 850;
const VERDICT_TONE: Record<string, string> = {
  CORRECT: 'text-good border-good',
  CORRECT_ABSTAIN: 'text-good border-good',
  PARTIAL: 'text-signal border-[var(--signal-text)]',
  FALSE_ABSTAIN: 'text-bad border-bad',
  CONFIDENT_ERROR: 'text-bad border-bad',
};

export interface ScorePreset { id: string; label: string }

/** The scoring sheet for one saved run. `current` is the run under the glass; when it changes, the checks
 *  replay from the top (or the result shows at once with reduced motion). The first time the sheet is seen it
 *  plays by itself. Server render, no JavaScript and reduced motion all show the finished scoring. */
export function ScoreWalkthrough({ current, presets = [], onPreset, heading }: { current: ScoreCase; presets?: ScorePreset[]; onPreset?: (id: string) => void; heading?: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const seen = useInView(root, { once: true, margin: '0px 0px -25% 0px' });
  const reduced = useReducedMotionPref();
  const c = current;
  const checks = checksOf(c);
  const total = checks.length;
  const [step, setStep] = useState<number | null>(null);
  const shownId = useRef(c.id);
  const done = step == null || step >= total;
  const at = step == null ? total : step;

  // First time the sheet is seen: play it once from the start.
  useEffect(() => {
    if (!seen || reduced) return;
    const t = window.setTimeout(() => setStep(0), 250);
    return () => window.clearTimeout(t);
  }, [seen, reduced]);

  // A different run under the glass: score it from the top.
  useEffect(() => {
    if (shownId.current === c.id) return;
    shownId.current = c.id;
    setStep(reduced ? null : 0);
  }, [c.id, reduced]);

  useEffect(() => {
    if (step == null || step >= total) return;
    const t = window.setTimeout(() => setStep((s) => (s == null ? s : s + 1)), STEP_MS);
    return () => window.clearTimeout(t);
  }, [step, total]);

  const passed = checks.slice(0, at).filter((k) => k.verdict === 'pass').length;
  const failed = checks.slice(0, at).filter((k) => k.verdict === 'fail').length;

  return (
    <div ref={root} className="score-sheet" data-testid="score-walkthrough" data-case={c.id} data-done={done}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-b border-[var(--line-strong)] pb-3">
        <div className="min-w-0">{heading ?? <p className="fig text-sm text-soft">{c.exp} / {c.qid} / repeat {c.repeat}</p>}</div>
        <div className="flex items-center gap-2">
          <Chip kind="measured" />
          <button type="button" className="btn !min-h-10 !px-3" onClick={() => setStep(reduced ? null : 0)} data-testid="score-replay">
            <Icon name="rotate-ccw" size={15} /> Replay
          </button>
          {!done ? (
            <button type="button" className="btn !min-h-10 !px-3" onClick={() => setStep(null)} data-testid="score-skip">
              Show result
            </button>
          ) : null}
        </div>
      </div>

      {presets.length ? (
        <div className="mt-3 flex flex-wrap items-center gap-1.5" role="group" aria-label="Runs worth studying">
          <span className="mr-1 text-xs text-muted">Worth studying:</span>
          {presets.map((p) => (
            <button key={p.id} type="button" className="btn fig !min-h-9 !px-2.5 text-[0.78rem]" aria-pressed={p.id === c.id} onClick={() => onPreset?.(p.id)} data-case-button={p.id}>
              {p.label}
            </button>
          ))}
        </div>
      ) : null}

      <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <ol className="grid" aria-label="Checks applied by the scorer, in order">
          {checks.map((k, i) => {
            const state = i < at ? 'done' : i === at && !done ? 'active' : 'pending';
            return (
              <li key={`${c.id}-${k.key}`} className="score-row relative grid grid-cols-[1.5rem_minmax(0,1fr)_auto] gap-x-3 border-b border-rule py-3" data-state={state} data-check={k.key}>
                <span className={`fig pt-0.5 text-xs ${state === 'pending' ? 'text-muted' : 'text-signal'}`}>{String(i + 1).padStart(2, '0')}</span>
                <div className="min-w-0">
                  <h4 className="flex items-center gap-2 font-sans text-[0.95rem] font-medium tracking-normal text-fg">
                    <Icon name={k.icon} size={15} className="shrink-0 text-muted" />
                    <span className="min-w-0">{k.title}</span>
                  </h4>
                  <p className="mt-0.5 text-[0.86rem] text-soft">{state === 'done' ? k.plain : k.ask}</p>
                  <div className="mt-2">{k.body(state === 'done')}</div>
                </div>
                <Mark verdict={k.verdict} shown={state === 'done'} />
              </li>
            );
          })}
        </ol>

        <aside aria-label="Result of the scoring" className="lg:border-l lg:border-rule lg:pl-6">
          <div className="lg:sticky lg:top-28">
            <p className="label">Checks so far</p>
            <div className="mt-2 flex gap-[3px]" aria-hidden="true">
              {checks.map((k, i) => (
                <span key={k.key} className={`h-1.5 flex-1 transition-colors duration-300 ${i >= at ? 'bg-[var(--line)]' : k.verdict === 'pass' ? 'bg-[var(--good-fill)]' : k.verdict === 'fail' ? 'bg-[var(--bad-fill)]' : 'bg-[var(--fg-muted)]'}`} />
              ))}
            </div>
            <p className="fig mt-2 text-[0.78rem] text-soft">
              {passed} passed, {failed} failed, {at - passed - failed} not applicable, {total - at} to go
            </p>

            <div className="mt-6 border-t border-[var(--line-strong)] pt-5" role="status" aria-live="polite">
              {done ? (
                <div className="score-verdict" data-testid="score-verdict">
                  <p className="label">Outcome class</p>
                  <p className={`score-stamp mt-3 inline-block border-2 px-3 py-1.5 font-display text-[1.6rem] leading-none ${VERDICT_TONE[c.outcome] ?? 'text-soft border-rule'}`}>{OUTCOME_LABEL[c.outcome] ?? c.outcome}</p>
                  {c.numericScore != null ? (
                    <>
                      <p className="label mt-6">Numeric score</p>
                      <p className="numeral mt-2 text-[3.2rem]" data-testid="score-numeric">
                        {c.numericScore}
                        <span className="ml-2 font-sans text-base tracking-normal text-muted">of 1</span>
                      </p>
                      <div className="mt-3 h-1.5 bg-[var(--line)]" aria-hidden="true">
                        <div className="score-fill h-full bg-[var(--fg)]" style={{ width: `${c.numericScore * 100}%` }} />
                      </div>
                      <p className="mt-3 text-[0.86rem] text-soft">Only figures right in value, unit and basis earn their weight. The outcome is correct only at 1.</p>
                    </>
                  ) : (
                    <p className="mt-4 text-[0.86rem] text-soft">No figure to grade, so no numeric score. Declining without stating a figure is the correct outcome.</p>
                  )}
                  {c.tags.length ? (
                    <ul className="mt-4 flex flex-wrap gap-x-3 gap-y-1 text-[0.78rem] text-soft" aria-label="Error tags">
                      {c.tags.map((t) => (
                        <li key={t} className="border-b border-dotted border-[var(--fg-muted)]">{TAG_LABEL[t] ?? t}</li>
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

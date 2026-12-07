'use client';

/* A simulation of WF-B's planning step (workflows/src/b_plan.js), so a visitor can see what dry_run,
 * skip_completed and max_model_calls do. It runs nothing and costs nothing. The rules copied from the code:
 *   - with skip_completed, runs that already have an OK row are skipped;
 *   - with dry_run, the plan is shown and no model is called;
 *   - otherwise, if the plan needs more calls than max_model_calls, the workflow stops before the first call;
 *   - if nothing is left, it reports "nothing to run". */

import { useState } from 'react';
import { Icon } from '@/components/icons';

export function DryRunSim({ planned, mainRunDone }: { planned: number; mainRunDone: number }) {
  const [dry, setDry] = useState(true);
  const [skip, setSkip] = useState(true);
  const [done, setDone] = useState(mainRunDone);
  const [limit, setLimit] = useState(planned);
  const completed = Math.max(0, Math.min(planned, done));
  const plan = skip ? planned - completed : planned;
  const blocked = !dry && plan > 0 && plan > limit;
  const calls = dry || blocked ? 0 : plan;
  const state = plan === 0 ? 'nothing' : dry ? 'preview' : blocked ? 'blocked' : 'run';

  const toggle = (on: boolean, set: (v: boolean) => void, label: string, id: string) => (
    <div>
      <p className="label mb-2" id={`${id}-l`}>{label}</p>
      <div className="grid grid-cols-2 gap-1" role="group" aria-labelledby={`${id}-l`}>
        {[true, false].map((v) => (
          <button key={String(v)} type="button" aria-pressed={on === v} onClick={() => set(v)} data-testid={`${id}-${v}`}
            className={`rounded-[4px] border px-2 py-1.5 text-[0.82rem] ${on === v ? 'border-[var(--signal-text)] bg-[color-mix(in_srgb,var(--color-accent)_14%,transparent)] text-fg' : 'border-rule text-muted'}`}>
            <span className="fig">{String(v)}</span>
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <div className="panel p-5 sm:p-6" data-testid="dryrun-sim" data-state={state} data-calls={calls}>
      <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-[var(--signal-text)] px-3 py-1 text-[0.78rem] text-signal">
        <Icon name="circle-check" size={14} />Simulation: this runs nothing and costs nothing
      </p>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {toggle(dry, setDry, 'dry_run', 'sim-dry')}
        {toggle(skip, setSkip, 'skip_completed', 'sim-skip')}
        <div>
          <label className="label mb-2 block" htmlFor="sim-done">Already finished (OK rows)</label>
          <input id="sim-done" type="number" min={0} max={planned} value={done} onChange={(e) => setDone(Number(e.target.value) || 0)} className="w-full rounded-[4px] border border-rule bg-transparent px-2 py-1.5 fig text-[0.9rem]" data-testid="sim-done" />
        </div>
        <div>
          <label className="label mb-2 block" htmlFor="sim-limit">max_model_calls</label>
          <input id="sim-limit" type="number" min={0} value={limit} onChange={(e) => setLimit(Number(e.target.value) || 0)} className="w-full rounded-[4px] border border-rule bg-transparent px-2 py-1.5 fig text-[0.9rem]" data-testid="sim-limit" />
        </div>
      </div>

      <dl className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-md border border-rule bg-[var(--line)] sm:grid-cols-4">
        {[
          ['Planned runs', planned],
          ['Already finished', completed],
          ['Left to send', plan],
          ['Real model calls', calls],
        ].map(([k, v]) => (
          <div key={String(k)} className="bg-[var(--surface)] p-3">
            <dt className="text-[0.78rem] text-muted">{k}</dt>
            <dd className="fig mt-1 text-[1.4rem] text-fg" data-testid={`sim-${String(k).toLowerCase().replace(/\s+/g, '-')}`}>{v}</dd>
          </div>
        ))}
      </dl>

      <p className="mt-5 text-[0.95rem] text-fg" aria-live="polite" data-testid="sim-message">
        {state === 'nothing' ? 'Nothing to run: every planned run already has an OK row.' : null}
        {state === 'preview' ? `Preview only. WF-B lists the ${plan} requests it would send, with their run IDs and context sizes, but sends nothing to Gemini.` : null}
        {state === 'blocked' ? `Stopped before the first call: the plan needs ${plan} calls, more than max_model_calls = ${limit}. Raise the limit to approve it, or preview it with dry_run = true.` : null}
        {state === 'run' ? `Sends ${plan} requests to Gemini, one at a time, and saves every answer (or error) as a row in Google Sheets.` : null}
      </p>
      <p className="small mt-3">
        Try our real main run: 104 planned, 4 already finished, skip_completed = true. The plan was 100 calls. When the access token expired, we ran it again with the same settings, and only the unfinished runs were sent.
        {skip ? '' : ' With skip_completed = false, finished runs would be sent again and their answers duplicated.'}
      </p>
    </div>
  );
}

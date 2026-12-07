'use client';

/* "How we ran it": the three n8n workflows as cards. Each card says what goes in, what happens inside, what
 * comes out, what we configured and what comes next, and opens to show the real settings node, read from the
 * exported workflow files by scripts/sync-data.mjs. The WF-B card also shows the difference between a preview
 * (dry_run = true) and a real run. Nothing here runs a model or holds a credential: it describes the
 * experiment we already ran. */

import { type ReactNode, useState } from 'react';
import { Term } from '@/components/Term';
import { Icon, type IconName } from '@/components/icons';

export interface Setting { name: string; type: string; value: string | number | boolean }
export interface RunCard {
  id: string;
  title: string;
  icon: IconName;
  input: ReactNode;
  inside: ReactNode[];
  output: ReactNode;
  configured: ReactNode;
  next: ReactNode;
  node: string;
  settings: Setting[];
  /** What we set for the main run, where it differs from the file. */
  used?: Record<string, string>;
}
export interface PreviewFacts { fullPlan: number; mainRunCalls: number; skipped: number }

const MEANING: Record<string, string> = {
  embed_location: 'Google region that runs the embedding model',
  github_base_url: 'Where the files are loaded from, pinned to one commit',
  retrieval_method: 'embedding = search by meaning; bm25 = keyword search (not used)',
  embedding_model: 'Model that turns text into numbers',
  embedding_dimensions: '0 = the model’s default length (768 numbers)',
  embed_batch_size: 'Texts per embedding request',
  chunk_size: 'Most characters in one chunk',
  chunk_overlap: 'Characters repeated between neighbouring chunks',
  top_k: 'Chunks kept per company for each question',
  location: 'Vertex AI location for the models',
  experiments: 'Which experiments to run: E0 to E4, a list, or ALL',
  question_filter: 'Which questions: IDs, a list, or ALL',
  model_id: 'Model for E0, E1, E3 and E4',
  large_model_id: 'Model for E2',
  runs: 'Repeats of each question in E1 to E4',
  e0_runs: 'Repeats in E0',
  first_run_number: 'Number of the first repeat',
  temperature: 'Empty = not sent, so the model default applies',
  max_output_tokens: 'Longest answer allowed',
  thinking_level: 'How much the model thinks before answering',
  prompt_version: 'Which instructions file',
  schema_version: 'Which answer-format file',
  pilot_mode: 'Only questions marked pilot = Y (all 8 are)',
  dry_run: 'true = preview the plan, call no model',
  max_model_calls: 'Cost limit: stop before the first call if the plan is bigger',
  skip_completed: 'Skip runs that already have an OK row',
  wait_seconds: 'Pause between two requests',
  judge_mode: 'required = judge only what code can’t check; all; off',
  judge_model_id: 'Model used as the AI judge',
  judge_version: 'Which judge instructions file',
  judge_temperature: 'Keeps the judge as consistent as possible',
  judge_max_output_tokens: 'Longest judge reply',
  max_judge_calls: 'Cost limit for judge calls',
  include_legacy_rows: 'Score old rows without a run ID?',
  official_settings: 'Score only runs made with these model settings',
  price_sheet_json: 'Prices per million tokens, for the cost estimate',
};

const show = (v: Setting['value']) => (v === '' ? '(empty)' : typeof v === 'string' && v.startsWith('{') ? 'Flash $0.75 / $3.75, Argon $4.00 / $20.00 (in / out)' : String(v).replace(/^https:\/\/raw\.githubusercontent\.com\//, '…/'));

export function RunWorkflows({ cards, preview }: { cards: RunCard[]; preview: PreviewFacts }) {
  const [open, setOpen] = useState<string | null>(null);
  const [mode, setMode] = useState<'preview' | 'real'>('preview');
  return (
    <div data-testid="run-workflows">
      <ol className="grid gap-6 lg:grid-cols-3">
        {cards.map((c, k) => {
          const isOpen = open === c.id;
          return (
            <li key={c.id} className="panel flex flex-col p-5 sm:p-6" data-testid={`run-card-${c.id}`}>
              <p className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--signal-text)] text-signal"><Icon name={c.icon} size={19} /></span>
                <span>
                  <span className="fig block text-[0.78rem] text-signal">Step {k + 1} &middot; {c.id}</span>
                  <span className="block text-[1.12rem] font-medium leading-snug">{c.title}</span>
                </span>
              </p>
              <dl className="mt-5 grid gap-3 text-[0.9rem]">
                <div><dt className="label">Goes in</dt><dd className="mt-1 text-soft">{c.input}</dd></div>
                <div>
                  <dt className="label">Happens inside</dt>
                  <dd className="mt-1"><ol className="grid list-decimal gap-1 pl-5 text-soft">{c.inside.map((x, j) => <li key={j}>{x}</li>)}</ol></dd>
                </div>
                <div><dt className="label">Comes out</dt><dd className="mt-1 text-soft">{c.output}</dd></div>
                <div><dt className="label">What we configured</dt><dd className="mt-1 text-soft">{c.configured}</dd></div>
                <div><dt className="label">Next</dt><dd className="mt-1 flex items-start gap-1.5 text-soft"><Icon name="arrow-right" size={15} className="mt-1 shrink-0 text-signal" />{c.next}</dd></div>
              </dl>

              {c.id === 'WF-B' ? (
                <div className="mt-5 rounded-md border border-rule p-4" data-testid="run-mode" data-mode={mode}>
                  <p className="label">Preview (<Term k="dry-run">dry run</Term>) or real run?</p>
                  <div className="mt-2 grid grid-cols-2 gap-1" role="group" aria-label="Choose preview or real run">
                    <button type="button" aria-pressed={mode === 'preview'} onClick={() => setMode('preview')} className={`rounded-[4px] border px-2 py-1.5 text-[0.8rem] ${mode === 'preview' ? 'border-[var(--signal-text)] text-fg' : 'border-rule text-muted'}`}><span className="fig">dry_run = true</span></button>
                    <button type="button" aria-pressed={mode === 'real'} onClick={() => setMode('real')} className={`rounded-[4px] border px-2 py-1.5 text-[0.8rem] ${mode === 'real' ? 'border-[var(--signal-text)] text-fg' : 'border-rule text-muted'}`}><span className="fig">dry_run = false</span></button>
                  </div>
                  {mode === 'preview' ? (
                    <ul className="mt-3 grid gap-1.5 text-[0.85rem] text-soft">
                      <li className="flex gap-2"><Icon name="check" size={15} className="mt-0.5 shrink-0 text-good" /><span>Builds the full plan: {preview.fullPlan} runs, each with its <Term k="run-id">run ID</Term></span></li>
                      <li className="flex gap-2"><Icon name="check" size={15} className="mt-0.5 shrink-0 text-good" />Shows every request in the Dry Run Preview node</li>
                      <li className="flex gap-2"><Icon name="x" size={15} className="mt-0.5 shrink-0 text-muted" />Calls no model, costs nothing, writes no row</li>
                    </ul>
                  ) : (
                    <ul className="mt-3 grid gap-1.5 text-[0.85rem] text-soft">
                      <li className="flex gap-2"><Icon name="check" size={15} className="mt-0.5 shrink-0 text-good" /><span>Stops first if the plan is bigger than <span className="fig">max_model_calls</span>, the <Term k="cost-limit">cost limit</Term></span></li>
                      <li className="flex gap-2"><Icon name="check" size={15} className="mt-0.5 shrink-0 text-good" />Sends one request at a time to Gemini and saves every reply, or error, as a row</li>
                      <li className="flex gap-2"><Icon name="check" size={15} className="mt-0.5 shrink-0 text-good" />Skips runs that already worked: our main run sent {preview.mainRunCalls} of {preview.fullPlan}, because {preview.skipped} were done</li>
                    </ul>
                  )}
                </div>
              ) : null}

              <button
                type="button"
                className="btn mt-5 !min-h-10 self-start !px-3"
                aria-expanded={isOpen}
                aria-controls="run-settings-panel"
                onClick={() => setOpen(isOpen ? null : c.id)}
                data-testid={`run-settings-${c.id}`}
              >
                <Icon name="chevron-right" size={15} className={`transition-transform ${isOpen ? 'rotate-90' : ''}`} />{isOpen ? 'Hide' : 'Show'} the settings
              </button>
            </li>
          );
        })}
      </ol>
      {(() => {
        const c = cards.find((x) => x.id === open);
        if (!c) return null;
        return (
          <div id="run-settings-panel" className="panel mt-6 overflow-x-auto p-5 sm:p-6" tabIndex={0} role="region" aria-label={`${c.id} settings`} data-testid="run-settings-panel">
            <p className="label mb-3">{c.id} &middot; {c.title}: settings</p>
            <table className="table-set w-full text-[0.8rem]">
              <caption className="small mb-2 text-left">Node &ldquo;{c.node}&rdquo;, as exported{c.used ? '; “we used” where we changed it for the main run' : ''}. The cloud project is left out.</caption>
              <thead><tr><th scope="col" className="!text-left">Setting</th><th scope="col" className="!text-left">Value</th><th scope="col" className="!text-left">Meaning</th></tr></thead>
              <tbody>
                {c.settings.map((s) => (
                  <tr key={s.name}>
                    <th scope="row" className="fig !whitespace-nowrap !text-left font-normal">{s.name}</th>
                    <td className="fig !whitespace-normal !text-left break-words">{show(s.value)}{c.used?.[s.name] ? <span className="block text-signal">we used: {c.used[s.name]}</span> : null}</td>
                    <td className="min-w-[12rem] !whitespace-normal !text-left text-soft">{MEANING[s.name] ?? ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      })()}
    </div>
  );
}

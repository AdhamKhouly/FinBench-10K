'use client';

/* RAG, step by step, on one real question from our runs (C03 by default). Five steps: cut the report into
 * chunks, turn each chunk into an embedding, find the closest chunks, send them to the model, compare the
 * response with the answer key. Every number shown comes from the server (metrics.json, retrieval_chunks.json
 * and the recorded runs). The only drawn element is the row of bars that stands for an embedding, and it is
 * labelled as an illustration. Controls: step buttons, previous / next, and Play (steps forward every few
 * seconds, stops at the end). Arrow keys move between steps. With reduced motion nothing plays by itself and
 * nothing animates; each step is a still with its own text. */

import { type KeyboardEvent, type ReactNode, useEffect, useState } from 'react';
import { Chip } from '@/components/ds';
import { Icon } from '@/components/icons';
import { Term } from '@/components/Term';
import { useReducedMotionPref } from '@/lib/hooks';

export interface RagChunk { rank: number; id: string; lines: string; score: number; preview: string }
export interface RagData {
  qid: string;
  question: string;
  company: string;
  model: string;
  embedModel: string;
  chunkSize: number;
  overlap: number;
  topK: number;
  /** Chunks indexed per company, from metrics.retrieval.*.chunks_indexed. */
  counts: { company: string; n: number }[];
  /** The full text of one retrieved chunk. */
  sample: { id: string; lines: string; text: string };
  ranked: RagChunk[];
  /** The passage the search did not return (Note 11 segment table). */
  missed: { start: number; end: number; rows: string[]; highlight: string };
  maxRetrievedLine: number;
  contextChars: number;
  tokens: { selected: number; entire: number };
  expected: { label: string; value: string }[];
  keyQuotes: { label: string; quote: string; found: boolean }[];
  answerText: string;
  outcomes: ReactNode;
  idealCase: ReactNode;
}

const PLAY_MS = 6500;
const STEPS = ['Break the report into chunks', 'Turn each chunk into an embedding', 'Find the most relevant chunks', 'Send them to the AI', 'Compare with the expected answer'];
const nf = new Intl.NumberFormat('en-US');

/** Deterministic bar heights for the embedding illustration (not real values). */
function bars(seed: string, n: number): number[] {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return Array.from({ length: n }, () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h >>> 0) % 1000) / 1000;
  });
}

export function RagWalkthrough({ data }: { data: RagData }) {
  const reduced = useReducedMotionPref();
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(false);
  const last = STEPS.length - 1;
  const running = playing && !reduced && i < last;

  useEffect(() => {
    if (!running) return;
    const t = window.setTimeout(() => setI((v) => Math.min(last, v + 1)), PLAY_MS);
    return () => window.clearTimeout(t);
  }, [running, i, last]);

  const go = (k: number) => {
    setPlaying(false);
    setI(Math.max(0, Math.min(last, k)));
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(i + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(i - 1); }
  };
  const playLabel = running ? 'Pause' : i >= last ? 'Start again' : 'Play';
  const onPlay = () => {
    if (running) { setPlaying(false); return; }
    if (i >= last) setI(0);
    setPlaying(true);
  };

  return (
    <div data-testid="rag-walkthrough" data-step={i + 1}>
      {/* step index */}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
        <ol className="grid grid-cols-5 gap-1.5" aria-label="Steps of retrieval" onKeyDown={onKey}>
          {STEPS.map((t, k) => (
            <li key={t} className="min-w-0">
              <button
                type="button"
                onClick={() => go(k)}
                aria-current={k === i ? 'step' : undefined}
                aria-controls="rag-panel"
                className={`flex h-full w-full flex-col items-start gap-1 border-t-[3px] pt-2 text-left transition-colors ${k === i ? 'border-[var(--signal-text)] text-fg' : k < i ? 'border-[var(--line-strong)] text-soft' : 'border-rule text-muted'}`}
              >
                <span className="fig text-[0.75rem]">{k + 1}</span>
                <span className="hidden text-[0.88rem] leading-tight sm:block">{t}</span>
                <span className="sr-only sm:hidden">{t}</span>
              </button>
            </li>
          ))}
        </ol>
        <div className="flex gap-2" role="group" aria-label="Walkthrough controls">
          <button type="button" className="btn !min-h-10 !px-3" onClick={() => go(i - 1)} disabled={i === 0} aria-label="Previous step"><Icon name="arrow-left" size={15} /><span className="hidden sm:inline">Previous</span></button>
          {!reduced ? (
            <button type="button" className="btn !min-h-10 !px-3" onClick={onPlay} data-testid="rag-play">
              <Icon name={running ? 'pause' : i >= last ? 'rotate-ccw' : 'play'} size={15} />{playLabel}
            </button>
          ) : null}
          <button type="button" className="btn !min-h-10 !px-3" onClick={() => go(i + 1)} disabled={i === last} aria-label="Next step"><span className="hidden sm:inline">Next</span><Icon name="arrow-right" size={15} /></button>
        </div>
      </div>

      <div id="rag-panel" className="mt-8" aria-live={running ? 'off' : 'polite'} data-testid="rag-panel">
        <div key={i} className={reduced ? '' : 'arch-body'}>
          <p className="fig text-[0.8rem] text-signal">Step {i + 1} of {STEPS.length}</p>
          <h3 className="display-s mt-2">{STEPS[i]}</h3>
          {i === 0 ? <StepChunks d={data} reduced={reduced} /> : null}
          {i === 1 ? <StepEmbed d={data} /> : null}
          {i === 2 ? <StepSearch d={data} /> : null}
          {i === 3 ? <StepSend d={data} /> : null}
          {i === 4 ? <StepCompare d={data} /> : null}
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- the five steps */

function Two({ text, children }: { text: ReactNode; children: ReactNode }) {
  return (
    <div className="mt-5 grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <div className="max-w-[34rem] space-y-4 text-soft">{text}</div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

function StepChunks({ d, reduced }: { d: RagData; reduced: boolean }) {
  return (
    <Two
      text={
        <>
          <p>
            A whole annual report is far too long to search as one block, so we cut each one into small pieces called <Term k="chunk">chunks</Term>. Each chunk is
            {' '}{nf.format(d.chunkSize)} characters long (about a paragraph) and repeats the last {d.overlap} characters of the one before it, so a sentence that falls on a cut still appears whole in one of them.
          </p>
          <p>We also cut only between lines, so a row of a financial table is never split in half.</p>
          <p>
            That gave us {d.counts.map((c, k) => <span key={c.company}>{k ? ' and ' : ''}<b className="font-medium text-fg">{nf.format(c.n)} {c.company} chunks</b></span>)}. Each square here is one of them.
          </p>
        </>
      }
    >
      <div className="grid gap-6 sm:grid-cols-2">
        {d.counts.map((c) => (
          <figure key={c.company} className="min-w-0">
            <figcaption className="label mb-2">{c.company}: {nf.format(c.n)} chunks</figcaption>
            <div className="flex flex-wrap gap-[2px]" role="img" aria-label={`${c.n} squares, one for each ${c.company} chunk`}>
              {Array.from({ length: c.n }, (_, k) => (
                <span key={k} className={`h-[7px] w-[7px] rounded-[1px] bg-[var(--line-strong)] ${reduced ? '' : 'rag-cell'}`} style={reduced ? undefined : { animationDelay: `${Math.min(k, 500) * 1.6}ms` }} />
              ))}
            </div>
          </figure>
        ))}
      </div>
      <figure className="mt-7">
        <figcaption className="label mb-2 flex flex-wrap justify-between gap-2"><span>One real chunk: {d.sample.id}</span><span className="normal-case tracking-normal">lines {d.sample.lines} of the saved text, {nf.format(d.sample.text.length)} characters</span></figcaption>
        <pre className="sheet fig max-h-40 overflow-auto whitespace-pre-wrap px-3.5 py-3 text-[0.72rem] leading-relaxed" tabIndex={0}>{d.sample.text}</pre>
      </figure>
      <figure className="mt-6" aria-label={`How chunks overlap: each chunk shares its last ${d.overlap} characters with the next one`}>
        <div className="relative h-14" aria-hidden="true">
          <span className="absolute left-0 top-0 flex h-6 w-[62%] items-center rounded-[3px] border border-[var(--line-strong)] bg-surface-3 px-2 text-[0.72rem] text-soft">chunk n</span>
          <span className="absolute left-[50%] top-8 flex h-6 w-[50%] items-center justify-end rounded-[3px] border border-[var(--line-strong)] bg-surface-3 px-2 text-[0.72rem] text-soft">chunk n + 1</span>
          <span className="absolute left-[50%] top-0 h-14 w-[12%] rounded-[3px] border border-dashed border-[var(--signal-text)] bg-[color-mix(in_srgb,var(--color-accent)_14%,transparent)]" />
        </div>
        <figcaption className="caption !max-w-none">The shaded part ({d.overlap} characters) appears in both chunks. <Chip kind="illustration" className="ml-1" /></figcaption>
      </figure>
      <style>{`.rag-cell { animation: rag-in 0.5s var(--ease-out) both; } @keyframes rag-in { from { transform: scale(0); } to { transform: none; } }`}</style>
    </Two>
  );
}

function Vector({ seed, label }: { seed: string; label: string }) {
  const v = bars(seed, 36);
  return (
    <div className="min-w-0">
      <p className="text-[0.8rem] text-muted">{label}</p>
      <div className="mt-2 flex h-12 items-end gap-[2px] border-b border-rule" aria-hidden="true">
        {v.map((h, k) => <span key={k} className="w-full min-w-[2px] rounded-t-[1px] bg-[var(--signal-text)]" style={{ height: `${12 + h * 88}%`, opacity: 0.45 + h * 0.55 }} />)}
      </div>
      <p className="fig mt-1 text-[0.72rem] text-muted">[ number, number, number, &hellip; ]</p>
    </div>
  );
}

function StepEmbed({ d }: { d: RagData }) {
  return (
    <Two
      text={
        <>
          <p>
            A computer can&rsquo;t compare meanings directly, so we sent every chunk to Google&rsquo;s embedding model ({d.embedModel}, through <Term k="vertex-ai">Vertex AI</Term>).
            It returns an <Term k="embedding">embedding</Term>: a long list of numbers that represents what the text is about.
          </p>
          <p>The question gets the same treatment. Two texts about similar things end up with similar lists of numbers, even when they use different words.</p>
          <p>We did this once for all {d.counts.map((c) => nf.format(c.n)).join(' + ')} chunks and saved the results, so every repeat of a question searched the same index.</p>
        </>
      }
    >
      <div className="grid gap-6">
        <div className="grid items-center gap-4 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1.3fr)]">
          <p className="sheet fig line-clamp-4 px-3 py-2 text-[0.72rem]">{d.sample.text.slice(0, 220)}&hellip;</p>
          <Icon name="arrow-right" size={20} className="hidden text-signal sm:block" />
          <Vector seed={d.sample.id} label={`Embedding of chunk ${d.sample.id}`} />
        </div>
        <div className="grid items-center gap-4 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1.3fr)]">
          <p className="rounded-[4px] border border-[var(--line-strong)] px-3 py-2 text-[0.85rem] text-fg">&ldquo;{d.question}&rdquo;</p>
          <Icon name="arrow-right" size={20} className="hidden text-signal sm:block" />
          <Vector seed={d.qid} label={`Embedding of question ${d.qid}`} />
        </div>
        <p className="caption !max-w-none"><Chip kind="illustration" className="mr-2" />The bars stand for the numbers in each list. They show the idea; the real lists are much longer and their values aren&rsquo;t shown on this site.</p>
      </div>
    </Two>
  );
}

function StepSearch({ d }: { d: RagData }) {
  const total = d.counts.find((c) => c.company === d.company)?.n ?? 0;
  const picked = new Map(d.ranked.map((c) => [Number(c.id.split('-')[1]), c.rank]));
  const lo = Math.min(...d.ranked.map((c) => c.score));
  const hi = Math.max(...d.ranked.map((c) => c.score));
  const axisLo = Math.floor(lo * 20) / 20 - 0.05;
  return (
    <Two
      text={
        <>
          <p>
            Next we measured how close the question&rsquo;s embedding is to every chunk&rsquo;s embedding and kept the <b className="font-medium text-fg">{d.topK} closest chunks</b> from {d.company}&rsquo;s report.
            The closeness score is a <Term k="similarity">similarity score</Term>: the higher, the closer in meaning.
          </p>
          <p>
            For {d.qid} the eight scores were very close together ({hi.toFixed(4)} down to {lo.toFixed(4)}), so no chunk stood out as a clear match.
          </p>
          <p>
            All eight came from lines {Math.min(...d.ranked.map((c) => Number(c.lines.split('-')[0])))} to {nf.format(d.maxRetrievedLine)} of the saved text. The table with the answer, Costco&rsquo;s segment note (Note 11), starts at line {nf.format(d.missed.start)}.
          </p>
        </>
      }
    >
      <figure>
        <figcaption className="label mb-2">The {d.topK} chosen among {nf.format(total)} {d.company} chunks</figcaption>
        <div className="flex flex-wrap gap-[2px]" role="img" aria-label={`${total} squares; the ${d.topK} retrieved chunks are filled and numbered by rank`}>
          {Array.from({ length: total }, (_, k) => {
            const r = picked.get(k);
            return r ? (
              <span key={k} className="relative h-[7px] w-[7px] rounded-[1px] bg-[var(--color-accent)] outline outline-2 outline-offset-1 outline-[var(--signal-text)]" title={`Rank ${r}`} />
            ) : (
              <span key={k} className="h-[7px] w-[7px] rounded-[1px] bg-[var(--line)]" />
            );
          })}
        </div>
        <p className="caption">Squares in report order. Filled: the chunks the search returned. <Chip kind="measured" className="ml-1" /></p>
      </figure>
      <table className="table-set mt-5 w-full text-[0.8rem]">
        <caption className="sr-only">The {d.topK} chunks retrieved for {d.qid}, with their similarity scores</caption>
        <thead><tr><th scope="col">Rank</th><th scope="col">Chunk</th><th scope="col" className="hidden sm:table-cell">Starts with</th><th scope="col">Similarity</th></tr></thead>
        <tbody>
          {d.ranked.map((c) => (
            <tr key={c.id}>
              <td>{c.rank}</td>
              <td className="fig whitespace-nowrap">{c.id}<span className="block text-[0.68rem] text-muted">lines {c.lines}</span></td>
              <td className="hidden max-w-[16rem] truncate !text-left text-soft sm:table-cell">{c.preview.replace(/\s+/g, ' ')}</td>
              <td className="min-w-[7rem]">
                <span className="flex items-center justify-end gap-2">
                  <span className="hidden h-1.5 w-16 bg-[var(--line)] sm:block" aria-hidden="true"><span className="block h-full bg-[var(--signal-text)]" style={{ width: `${((c.score - axisLo) / (hi - axisLo)) * 100}%` }} /></span>
                  {c.score.toFixed(4)}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Two>
  );
}

function StepSend({ d }: { d: RagData }) {
  const ratio = d.tokens.selected / d.tokens.entire;
  return (
    <Two
      text={
        <>
          <p>
            The {d.topK} chunks ({nf.format(d.contextChars)} characters in all) went into the prompt together with the question and our fixed instructions, and n8n sent the request to {d.model} through <Term k="vertex-ai">Vertex AI</Term>.
          </p>
          <p>The instructions were the same in every experiment: answer only from the text provided, say so if the answer isn&rsquo;t there, and quote the lines you used.</p>
          <p>
            That is the whole point of RAG: for this question the AI read {nf.format(d.tokens.selected)} <Term k="token">tokens</Term> instead of {nf.format(d.tokens.entire)} for the entire report, so it costs much less.
            The risk is that the right passage may not be among the chunks.
          </p>
        </>
      }
    >
      <div className="grid items-center gap-5 sm:grid-cols-[minmax(0,1.2fr)_auto_minmax(0,1fr)]">
        <div className="grid gap-1.5" aria-label={`The prompt: ${d.topK} retrieved chunks, the question and the instructions`}>
          {d.ranked.map((c) => (
            <span key={c.id} className="flex items-center justify-between rounded-[3px] border border-rule bg-surface-2 px-2.5 py-1 text-[0.72rem]"><span className="fig text-soft">{c.id}</span><span className="truncate pl-3 text-muted">{c.preview.replace(/\s+/g, ' ').slice(0, 34)}</span></span>
          ))}
          <span className="mt-1 rounded-[3px] border border-[var(--line-strong)] px-2.5 py-1.5 text-[0.78rem] text-fg">Question {d.qid}</span>
          <span className="rounded-[3px] border border-[var(--line-strong)] px-2.5 py-1.5 text-[0.78rem] text-fg">Instructions and response format</span>
        </div>
        <Icon name="arrow-right" size={22} className="mx-auto rotate-90 text-signal sm:rotate-0" />
        <div className="rounded-md border border-[var(--signal-text)] p-4 text-center">
          <Icon name="sparkles" size={22} className="mx-auto text-signal" />
          <p className="mt-2 font-medium">{d.model}</p>
          <p className="text-[0.8rem] text-muted">on Vertex AI</p>
        </div>
      </div>
      <figure className="mt-7">
        <figcaption className="label mb-3">Tokens the AI read for {d.qid}</figcaption>
        <div className="grid gap-2 text-[0.8rem]">
          <div className="grid grid-cols-[8.5rem_minmax(0,1fr)] items-center gap-3"><span className="text-soft">Selected chunks</span><span className="flex items-center gap-2"><span className="h-3 bg-[var(--signal-text)]" style={{ width: `${Math.max(ratio * 100, 1.2)}%` }} /><span className="fig">{nf.format(d.tokens.selected)}</span></span></div>
          <div className="grid grid-cols-[8.5rem_minmax(0,1fr)] items-center gap-3"><span className="text-soft">Entire report</span><span className="flex items-center gap-2"><span className="h-3 flex-1 bg-[var(--line-strong)]" /><span className="fig">{nf.format(d.tokens.entire)}</span></span></div>
        </div>
        <p className="caption">Input tokens recorded for this question with automatically selected sections (E3) and with the entire annual report (E1). <Chip kind="measured" className="ml-1" /></p>
      </figure>
    </Two>
  );
}

function StepCompare({ d }: { d: RagData }) {
  return (
    <Two
      text={
        <>
          <p>Finally our automated scoring system compared the response with the answer key.</p>
          <p>
            Here the search had found the consolidated total revenue (it is on the income statement), but not the table with the United States figure. The model said it couldn&rsquo;t find the figure and declined, the same way in all three attempts. It didn&rsquo;t guess a number.
          </p>
          <p>Because the question does have an answer in the report, declining counts as a miss: the search, not the model&rsquo;s reading, was the weak link.</p>
          <div className="text-[0.95rem]">{d.idealCase}</div>
        </>
      }
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="border-t border-[var(--line-strong)] pt-3">
          <p className="label">What the answer key expects</p>
          <dl className="mt-3 grid gap-2">
            {d.expected.map((e) => (
              <div key={e.label}><dt className="text-[0.8rem] text-muted">{e.label}</dt><dd className="fig text-[1.15rem] text-fg">{e.value}</dd></div>
            ))}
          </dl>
        </div>
        <div className="border-t border-[var(--line-strong)] pt-3">
          <p className="label">What the AI answered (attempt 1)</p>
          <blockquote className="mt-3 border-l-2 border-rule pl-3 text-[0.9rem] text-fg">&ldquo;{d.answerText}&rdquo;</blockquote>
          <div className="mt-3 text-[0.85rem]">{d.outcomes}</div>
        </div>
      </div>
      <ul className="mt-6 grid gap-2 border-t border-rule pt-4 text-[0.85rem]" aria-label="Were the rows the answer needs in the retrieved chunks?">
        {d.keyQuotes.map((q) => (
          <li key={q.quote} className="flex items-start gap-2.5">
            <Icon name={q.found ? 'circle-check' : 'x'} size={17} className={`mt-0.5 shrink-0 ${q.found ? 'text-good' : 'text-bad'}`} />
            <span><b className="font-medium">{q.found ? 'Retrieved' : 'Not retrieved'}:</b> {q.label} <span className="fig block break-words text-[0.72rem] text-muted">{q.quote}</span></span>
          </li>
        ))}
      </ul>
      <figure className="mt-6">
        <figcaption className="label mb-2 flex flex-wrap justify-between gap-2"><span className="text-bad">Never retrieved: Note 11 segment table</span><span className="normal-case tracking-normal">lines {nf.format(d.missed.start)}&ndash;{nf.format(d.missed.end)}</span></figcaption>
        <div className="sheet fig overflow-x-auto border-2 border-dashed border-[var(--bad-fill)] px-3 py-2 text-[0.72rem] leading-relaxed" tabIndex={0}>
          {d.missed.rows.map((r, k) => (
            <div key={k} className={r.includes(d.missed.highlight) ? 'hl whitespace-pre' : 'whitespace-pre'}>{r}</div>
          ))}
        </div>
        <p className="caption">From our saved copy of Costco&rsquo;s annual report. The highlight on the answer row is ours.</p>
      </figure>
    </Two>
  );
}

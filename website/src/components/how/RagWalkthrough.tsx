'use client';

/* How our RAG search picked the passages, in nine steps, on any of our eight questions. Everything marked
 * "measured" comes from the server: metrics.json (scores, ranks, line numbers, key quotes, outcomes),
 * retrieval_chunks.json (the full text of every retrieved chunk) and the recorded runs. Two things are drawn
 * and labelled as illustrations: the bars that stand for an embedding, and the comparison picture in step 5.
 * Only the scores of the kept chunks were saved, so the site never shows scores for the other chunks.
 * Controls: a question picker, step buttons, previous / next, Play. Arrow keys move between steps. With
 * reduced motion nothing plays by itself and nothing animates. */

import { type KeyboardEvent, type ReactNode, useEffect, useState } from 'react';
import { Chip } from '@/components/ds';
import { Icon } from '@/components/icons';
import { Term } from '@/components/Term';
import { useReducedMotionPref } from '@/lib/hooks';

export interface RagChunk { rank: number; id: string; lines: string; score: number; text: string }
export interface RagQuestion {
  qid: string;
  short: string;
  question: string;
  /** 'costco', 'nike' or both, in search order. */
  companies: string[];
  ranked: RagChunk[];
  contextChars: number;
  tokens: { selected: number; entire: number };
  keyQuotes: { label: string; quote: string; found: boolean }[];
  outcomes: string[];
  outcomeLabels: Record<string, string>;
  answerText: string;
  /** What happened and why, in a sentence or two. */
  verdict: ReactNode;
  /** A passage the search did not return (C03 only). */
  missed?: { label: string; start: number; end: number; rows: string[]; highlight: string };
}
export interface RagData {
  model: string;
  embedModel: string;
  chunkSize: number;
  overlap: number;
  topK: number;
  /** Chunks indexed per company, from metrics.retrieval.*.chunks_indexed. */
  counts: { key: string; company: string; n: number; chars: number; tables: number }[];
  questions: RagQuestion[];
  initial: string;
}

const PLAY_MS = 6500;
const STEPS = [
  'The annual report',
  'Split it into chunks',
  'Each chunk becomes an embedding',
  'The question becomes an embedding',
  'Compare the question with every chunk',
  'Rank the chunks',
  'Keep the top 8',
  'Send them to Gemini',
  'The answer and its evidence',
];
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
  const [qid, setQid] = useState(data.initial);
  const [open, setOpen] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const last = STEPS.length - 1;
  const running = playing && !reduced && i < last;
  const q = data.questions.find((x) => x.qid === qid) ?? data.questions[0]!;

  useEffect(() => {
    if (!running) return;
    const t = window.setTimeout(() => setI((v) => Math.min(last, v + 1)), PLAY_MS);
    return () => window.clearTimeout(t);
  }, [running, i, last]);

  const go = (k: number) => {
    setPlaying(false);
    setI(Math.max(0, Math.min(last, k)));
  };
  const pick = (id: string) => {
    setQid(id);
    setOpen(null);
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
    <div data-testid="rag-walkthrough" data-step={i + 1} data-qid={q.qid}>
      {/* question picker */}
      <fieldset className="mb-8">
        <legend className="label mb-3">Pick a question from our test</legend>
        <div className="flex flex-wrap gap-2" data-testid="rag-questions">
          {data.questions.map((x) => (
            <button
              key={x.qid}
              type="button"
              onClick={() => pick(x.qid)}
              aria-pressed={x.qid === q.qid}
              className={`rounded-[4px] border px-3 py-1.5 text-left text-[0.8rem] transition-colors ${x.qid === q.qid ? 'border-[var(--signal-text)] bg-[color-mix(in_srgb,var(--color-accent)_14%,transparent)] text-fg' : 'border-rule text-soft hover:border-[var(--line-strong)]'}`}
            >
              <span className="fig font-medium">{x.qid}</span>
              <span className="ml-2 hidden md:inline">{x.short}</span>
            </button>
          ))}
        </div>
        <p className="mt-3 max-w-[48rem] text-[0.92rem] text-fg">&ldquo;{q.question}&rdquo;</p>
      </fieldset>

      {/* step index */}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
        <ol className="grid grid-cols-9 gap-1" aria-label="Steps of retrieval" onKeyDown={onKey}>
          {STEPS.map((t, k) => (
            <li key={t} className="min-w-0">
              <button
                type="button"
                onClick={() => go(k)}
                aria-current={k === i ? 'step' : undefined}
                aria-controls="rag-panel"
                title={t}
                className={`flex h-full w-full flex-col items-start gap-1 border-t-[3px] pt-2 text-left transition-colors ${k === i ? 'border-[var(--signal-text)] text-fg' : k < i ? 'border-[var(--line-strong)] text-soft' : 'border-rule text-muted'}`}
              >
                <span className="fig text-[0.75rem]">{k + 1}</span>
                <span className="hidden text-[0.74rem] leading-tight xl:block">{t}</span>
                <span className="sr-only xl:hidden">{t}</span>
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
        <div key={`${i}-${q.qid}`} className={reduced ? '' : 'arch-body'}>
          <p className="fig text-[0.8rem] text-signal">Step {i + 1} of {STEPS.length} &middot; {q.qid}</p>
          <h3 className="display-s mt-2">{STEPS[i]}</h3>
          {i === 0 ? <StepReport d={data} q={q} /> : null}
          {i === 1 ? <StepChunks d={data} q={q} reduced={reduced} /> : null}
          {i === 2 ? <StepEmbedChunks d={data} q={q} /> : null}
          {i === 3 ? <StepEmbedQuestion d={data} q={q} /> : null}
          {i === 4 ? <StepCompare q={q} reduced={reduced} /> : null}
          {i === 5 ? <StepRank d={data} q={q} open={open} setOpen={setOpen} /> : null}
          {i === 6 ? <StepKeep d={data} q={q} /> : null}
          {i === 7 ? <StepSend d={data} q={q} /> : null}
          {i === 8 ? <StepAnswer q={q} /> : null}
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- shared pieces */

function Two({ text, children }: { text: ReactNode; children: ReactNode }) {
  return (
    <div className="mt-5 grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <div className="max-w-[34rem] space-y-4 text-soft">{text}</div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

function Vector({ seed, label, n = 36 }: { seed: string; label: string; n?: number }) {
  const v = bars(seed, n);
  return (
    <div className="min-w-0">
      <p className="text-[0.8rem] text-muted">{label}</p>
      <div className="mt-2 flex h-12 items-end gap-[2px] border-b border-rule" aria-hidden="true">
        {v.map((h, k) => <span key={k} className="w-full min-w-[2px] rounded-t-[1px] bg-[var(--signal-text)]" style={{ height: `${12 + h * 88}%`, opacity: 0.45 + h * 0.55 }} />)}
      </div>
      <p className="fig mt-1 text-[0.72rem] text-muted">[ number, number, number, &hellip; 768 numbers ]</p>
    </div>
  );
}

const chunkNo = (id: string) => Number(id.split('-')[1]);
const sourceOf = (id: string) => id.split('-')[0] ?? '';
const lineRange = (q: RagQuestion) => {
  const starts = q.ranked.map((c) => Number(c.lines.split('-')[0]));
  const ends = q.ranked.map((c) => Number(c.lines.split('-')[1]));
  return [Math.min(...starts), Math.max(...ends)] as const;
};

/* ---------------------------------------------------------------- the nine steps */

function StepReport({ d, q }: { d: RagData; q: RagQuestion }) {
  const used = d.counts.filter((c) => q.companies.includes(c.key));
  return (
    <Two
      text={
        <>
          <p>We start from our saved plain-text copy of the annual report. It is far too long to send in full every time, and most of it has nothing to do with any one question.</p>
          <p>
            {q.qid} is about {used.map((c) => c.company).join(' and ')}, so the search looks {used.length > 1 ? 'in both reports, one at a time' : `only in ${used[0]?.company}'s report`}.
          </p>
        </>
      }
    >
      <div className="grid gap-5 sm:grid-cols-2">
        {used.map((c) => (
          <figure key={c.key} className="panel p-5">
            <Icon name="file-text" size={26} className="text-signal" />
            <figcaption className="mt-3 font-medium">{c.company} 10-K, fiscal 2026</figcaption>
            <dl className="mt-3 grid gap-1 text-[0.85rem]">
              <div className="flex justify-between gap-3"><dt className="text-muted">Characters</dt><dd className="fig">{nf.format(c.chars)}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted">Tables</dt><dd className="fig">{nf.format(c.tables)}</dd></div>
            </dl>
            <p className="caption mt-3">From our saved copy. <Chip kind="measured" className="ml-1" /></p>
          </figure>
        ))}
      </div>
    </Two>
  );
}

function StepChunks({ d, q, reduced }: { d: RagData; q: RagQuestion; reduced: boolean }) {
  const used = d.counts.filter((c) => q.companies.includes(c.key));
  return (
    <Two
      text={
        <>
          <p>
            We cut each report into small pieces called <Term k="chunk">chunks</Term>, each at most {nf.format(d.chunkSize)} characters (about a paragraph). Small enough to be about one thing, big enough to keep a table row with its heading.
          </p>
          <p>Each chunk repeats up to the last {d.overlap} characters of the one before it (the <Term k="overlap">overlap</Term>), so a sentence that falls on a cut is still whole in one of them. We cut only between lines, so a table row is never split.</p>
          <p>
            That gave {used.map((c, k) => <span key={c.key}>{k ? ' and ' : ''}<b className="font-medium text-fg">{nf.format(c.n)} {c.company} chunks</b></span>)}. Each square is one chunk.
          </p>
        </>
      }
    >
      <div className="grid gap-6 sm:grid-cols-2">
        {used.map((c) => (
          <figure key={c.key} className="min-w-0">
            <figcaption className="label mb-2">{c.company}: {nf.format(c.n)} chunks</figcaption>
            <div className="flex flex-wrap gap-[2px]" role="img" aria-label={`${c.n} squares, one for each ${c.company} chunk`}>
              {Array.from({ length: c.n }, (_, k) => (
                <span key={k} className={`h-[7px] w-[7px] rounded-[1px] bg-[var(--line-strong)] ${reduced ? '' : 'rag-cell'}`} style={reduced ? undefined : { animationDelay: `${Math.min(k, 500) * 1.6}ms` }} />
              ))}
            </div>
          </figure>
        ))}
      </div>
      <figure className="mt-7" aria-label={`How chunks overlap: each chunk shares up to ${d.overlap} characters with the next one`}>
        <div className="relative h-14" aria-hidden="true">
          <span className="absolute left-0 top-0 flex h-6 w-[62%] items-center rounded-[3px] border border-[var(--line-strong)] bg-surface-3 px-2 text-[0.72rem] text-soft">chunk n</span>
          <span className="absolute left-[50%] top-8 flex h-6 w-[50%] items-center justify-end rounded-[3px] border border-[var(--line-strong)] bg-surface-3 px-2 text-[0.72rem] text-soft">chunk n + 1</span>
          <span className="absolute left-[50%] top-0 h-14 w-[12%] rounded-[3px] border border-dashed border-[var(--signal-text)] bg-[color-mix(in_srgb,var(--color-accent)_14%,transparent)]" />
        </div>
        <figcaption className="caption !max-w-none">The shaded part (up to {d.overlap} characters) is in both chunks. <Chip kind="illustration" className="ml-1" /></figcaption>
      </figure>
      <style>{`.rag-cell { animation: rag-in 0.5s var(--ease-out) both; } @keyframes rag-in { from { transform: scale(0); } to { transform: none; } }`}</style>
    </Two>
  );
}

function StepEmbedChunks({ d, q }: { d: RagData; q: RagQuestion }) {
  const sample = q.ranked[0]!;
  return (
    <Two
      text={
        <>
          <p>
            A computer can&rsquo;t compare meanings directly. So we sent every chunk to Google&rsquo;s embedding model, <span className="fig">{d.embedModel}</span>, through <Term k="vertex-ai">Vertex AI</Term>. For each chunk it returns an <Term k="embedding">embedding</Term>: a list of 768 numbers that stands for what the text is about.
          </p>
          <p>Texts about similar things get similar lists, even when they use different words: &ldquo;total revenue&rdquo; and &ldquo;net sales plus membership fees&rdquo; end up close together.</p>
          <p>WF-A sent the {d.counts.map((c) => nf.format(c.n)).join(' + ')} chunks in batches of 20 (40 requests in all) and did this only once.</p>
        </>
      }
    >
      <div className="grid items-center gap-4 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1.3fr)]">
        <p className="sheet fig line-clamp-5 px-3 py-2 text-[0.72rem]">{sample.text.slice(0, 260)}&hellip;</p>
        <Icon name="arrow-right" size={20} className="hidden text-signal sm:block" />
        <Vector seed={sample.id} label={`Embedding of chunk ${sample.id}`} />
      </div>
      <p className="caption !max-w-none mt-4"><Chip kind="illustration" className="mr-2" />The text is a real chunk; the bars only stand for its numbers. The real values weren&rsquo;t saved.</p>
    </Two>
  );
}

function StepEmbedQuestion({ d, q }: { d: RagData; q: RagQuestion }) {
  return (
    <Two
      text={
        <>
          <p>The question goes through the same model and becomes a list of 768 numbers too. Chunks are sent as &ldquo;documents&rdquo; and the question as a &ldquo;query&rdquo;, two modes of {d.embedModel} made for matching questions to passages.</p>
          <p><b className="font-medium text-fg">Only the question text is used.</b> The search never sees our answer key, so it doesn&rsquo;t know where the answer is. It can only look for text that seems close in meaning.</p>
        </>
      }
    >
      <div className="grid items-center gap-4 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1.3fr)]">
        <p className="rounded-[4px] border border-[var(--line-strong)] px-3 py-2 text-[0.85rem] text-fg">&ldquo;{q.question}&rdquo;</p>
        <Icon name="arrow-right" size={20} className="hidden text-signal sm:block" />
        <Vector seed={q.qid} label={`Embedding of question ${q.qid}`} />
      </div>
      <p className="caption !max-w-none mt-4"><Chip kind="illustration" className="mr-2" />The bars only stand for the question&rsquo;s numbers.</p>
    </Two>
  );
}

function StepCompare({ q, reduced }: { q: RagQuestion; reduced: boolean }) {
  const demo = [0.74, 0.71, 0.62, 0.41];
  return (
    <Two
      text={
        <>
          <p>Now WF-A compares the question&rsquo;s numbers with every chunk&rsquo;s numbers, one chunk at a time{q.companies.length > 1 ? ', separately in each report' : ''}.</p>
          <p>
            The comparison is <Term k="cosine">cosine similarity</Term>: it measures how much two lists point the same way. Our code first scales each list to length 1, then multiplies the two lists number by number and adds up the results. The closer the score is to 1, the closer the meaning.
          </p>
          <p>Think of a student with a 200-page textbook: instead of reading every page, they use a smart index to find the sections that seem most related to the question.</p>
        </>
      }
    >
      <figure>
        <div className="grid gap-3" aria-hidden="true">
          {demo.map((s, k) => (
            <div key={k} className="grid grid-cols-[minmax(0,1fr)_4.5rem] items-center gap-3">
              <div className="flex h-7 items-end gap-[2px]">
                {bars(`demo-${k}`, 28).map((h, j) => <span key={j} className="w-full min-w-[2px] rounded-t-[1px] bg-[var(--line-strong)]" style={{ height: `${15 + h * 85}%` }} />)}
              </div>
              <span className={`fig text-right text-[0.85rem] ${reduced ? '' : 'rag-score'}`} style={reduced ? undefined : { animationDelay: `${k * 180}ms` }}>{s.toFixed(2)}</span>
            </div>
          ))}
        </div>
        <figcaption className="caption !max-w-none mt-3"><Chip kind="illustration" className="mr-2" />Four chunks with made-up scores, to show the idea. The real scores are in the next step.</figcaption>
      </figure>
      <pre className="sheet fig mt-6 overflow-x-auto px-3.5 py-2.5 text-[0.75rem]" tabIndex={0}>{'similarity = (q · c) / (|q| × |c|)\n           = sum of q₁c₁ + q₂c₂ + … + q₇₆₈c₇₆₈   (after scaling both to length 1)'}</pre>
      <style>{`.rag-score { animation: rag-fade 0.6s var(--ease-out) both; } @keyframes rag-fade { from { opacity: 0; transform: translateX(-6px); } to { opacity: 1; transform: none; } }`}</style>
    </Two>
  );
}

function StepRank({ d, q, open, setOpen }: { d: RagData; q: RagQuestion; open: string | null; setOpen: (v: string | null) => void }) {
  const hi = Math.max(...q.ranked.map((c) => c.score));
  const lo = Math.min(...q.ranked.map((c) => c.score));
  const axisLo = Math.floor(lo * 20) / 20 - 0.05;
  const chunk = q.ranked.find((c) => c.id === open);
  return (
    <Two
      text={
        <>
          <p>Every chunk now has a <Term k="similarity">similarity score</Term>. WF-A sorts them from highest to lowest{q.companies.length > 1 ? ', separately for each company' : ''}.</p>
          <p>
            These are the real scores of the top {d.topK} for {q.qid}: {hi.toFixed(4)} down to {lo.toFixed(4)}. They are very close together, so no chunk is a clear winner. WF-A saved only these top scores; the scores of the other chunks weren&rsquo;t stored.
          </p>
          <p><b className="font-medium text-fg">Click a chunk</b> to read exactly what the AI was given.</p>
        </>
      }
    >
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={`The ranked chunks for ${q.qid}`}>
        <table className="table-set w-full text-[0.8rem]" data-testid="rag-ranked">
          <caption className="sr-only">The chunks retrieved for {q.qid}, with their similarity scores</caption>
          <thead><tr><th scope="col">Rank</th><th scope="col">Chunk</th><th scope="col" className="hidden sm:table-cell">Starts with</th><th scope="col">Similarity</th></tr></thead>
          <tbody>
            {q.ranked.map((c) => (
              <tr key={c.id} className={open === c.id ? 'bg-[color-mix(in_srgb,var(--color-accent)_12%,transparent)]' : ''}>
                <td>{c.rank}</td>
                <td className="whitespace-nowrap">
                  <button type="button" className="fig underline decoration-dotted underline-offset-4 hover:text-signal" onClick={() => setOpen(open === c.id ? null : c.id)} aria-expanded={open === c.id} aria-controls="rag-chunk" data-testid="rag-chunk-button">
                    {c.id}
                  </button>
                  <span className="block text-[0.68rem] text-muted">lines {c.lines}</span>
                </td>
                <td className="hidden max-w-[16rem] truncate !text-left text-soft sm:table-cell">{c.text.replace(/\s+/g, ' ').slice(0, 70)}</td>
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
      </div>
      <p className="caption">Scores saved by WF-A for this question. <Chip kind="measured" className="ml-1" /></p>
      {chunk ? (
        <figure id="rag-chunk" className="mt-5" data-testid="rag-chunk-text">
          <figcaption className="label mb-2 flex flex-wrap justify-between gap-2"><span>{chunk.id}, rank {chunk.rank}</span><span className="normal-case tracking-normal">lines {chunk.lines}, {nf.format(chunk.text.length)} characters</span></figcaption>
          <pre className="sheet fig max-h-72 overflow-auto whitespace-pre-wrap px-3.5 py-3 text-[0.72rem] leading-relaxed" tabIndex={0}>{chunk.text}</pre>
        </figure>
      ) : null}
    </Two>
  );
}

function StepKeep({ d, q }: { d: RagData; q: RagQuestion }) {
  const [from, to] = lineRange(q);
  return (
    <Two
      text={
        <>
          <p>
            WF-A keeps the <b className="font-medium text-fg">{d.topK} highest-scoring chunks per company</b> (the <Term k="top-k">top k</Term>){q.companies.length > 1 ? `. ${q.qid} needs both reports, so it gets ${q.ranked.length}: ${d.topK} from each` : ''}.
          </p>
          <p>We picked {d.topK} as a practical setting before the run: about 7,000 characters, room for a few tables, still a small part of the report. We didn&rsquo;t test other numbers, so {d.topK} isn&rsquo;t proven to be the best one.</p>
          <p>For {q.qid} the kept chunks come from lines {nf.format(from)} to {nf.format(to)} of the saved text. The filled squares show where they sit in the report.</p>
        </>
      }
    >
      {d.counts.filter((c) => q.companies.includes(c.key)).map((c) => {
        const picked = new Map(q.ranked.filter((x) => sourceOf(x.id) === c.key).map((x) => [chunkNo(x.id) - 1, x.rank]));
        return (
          <figure key={c.key} className="mb-6">
            <figcaption className="label mb-2">The {picked.size} kept among {nf.format(c.n)} {c.company} chunks</figcaption>
            <div className="flex flex-wrap gap-[2px]" role="img" aria-label={`${c.n} squares; the ${picked.size} kept chunks are filled`}>
              {Array.from({ length: c.n }, (_, k) => {
                const r = picked.get(k);
                return r ? (
                  <span key={k} className="h-[7px] w-[7px] rounded-[1px] bg-[var(--color-accent)] outline outline-2 outline-offset-1 outline-[var(--signal-text)]" title={`Rank ${r}`} />
                ) : (
                  <span key={k} className="h-[7px] w-[7px] rounded-[1px] bg-[var(--line)]" />
                );
              })}
            </div>
          </figure>
        );
      })}
      <p className="caption">Squares in report order. Filled: the chunks kept for {q.qid}. <Chip kind="measured" className="ml-1" /></p>
    </Two>
  );
}

function StepSend({ d, q }: { d: RagData; q: RagQuestion }) {
  const ratio = q.tokens.entire ? q.tokens.selected / q.tokens.entire : 0;
  return (
    <Two
      text={
        <>
          <p>
            The kept chunks are joined in rank order with &ldquo;[...]&rdquo; between them ({nf.format(q.contextChars)} characters in all){q.companies.length > 1 ? ', each company under its own heading,' : ''} and placed in the prompt (everything sent to the AI in one request) under &ldquo;CONTEXT&rdquo;, after our fixed instructions and before the question. WF-B sends that to {d.model} on <Term k="vertex-ai">Vertex AI</Term>.
          </p>
          <p>The instructions are the same in every experiment: answer only from the text given, say so if the answer isn&rsquo;t there, and quote the lines you used.</p>
          <p>The chunks were chosen once and saved, so all three attempts at {q.qid} got exactly the same text.</p>
        </>
      }
    >
      <div className="grid items-center gap-5 sm:grid-cols-[minmax(0,1.2fr)_auto_minmax(0,1fr)]">
        <div className="grid gap-1" aria-label={`The prompt: ${q.ranked.length} chunks, the question and the instructions`}>
          <span className="rounded-[3px] border border-[var(--line-strong)] px-2.5 py-1.5 text-[0.78rem] text-fg">Instructions and response format</span>
          {q.ranked.map((c) => (
            <span key={c.id} className="flex items-center justify-between rounded-[3px] border border-rule bg-surface-2 px-2.5 py-0.5 text-[0.7rem]"><span className="fig text-soft">{c.id}</span><span className="truncate pl-3 text-muted">{c.text.replace(/\s+/g, ' ').slice(0, 30)}</span></span>
          ))}
          <span className="rounded-[3px] border border-[var(--line-strong)] px-2.5 py-1.5 text-[0.78rem] text-fg">Question {q.qid}</span>
        </div>
        <Icon name="arrow-right" size={22} className="mx-auto rotate-90 text-signal sm:rotate-0" />
        <div className="rounded-md border border-[var(--signal-text)] p-4 text-center">
          <Icon name="sparkles" size={22} className="mx-auto text-signal" />
          <p className="mt-2 font-medium">{d.model}</p>
          <p className="text-[0.8rem] text-muted">on Vertex AI</p>
        </div>
      </div>
      <figure className="mt-7">
        <figcaption className="label mb-3"><Term k="token">Tokens</Term> the AI read for {q.qid}</figcaption>
        <div className="grid gap-2 text-[0.8rem]">
          <div className="grid grid-cols-[8.5rem_minmax(0,1fr)] items-center gap-3"><span className="text-soft">Kept chunks</span><span className="flex items-center gap-2"><span className="h-3 bg-[var(--signal-text)]" style={{ width: `${Math.max(ratio * 100, 1.2)}%` }} /><span className="fig">{nf.format(q.tokens.selected)}</span></span></div>
          <div className="grid grid-cols-[8.5rem_minmax(0,1fr)] items-center gap-3"><span className="text-soft">Entire report</span><span className="flex items-center gap-2"><span className="h-3 flex-1 bg-[var(--line-strong)]" /><span className="fig">{nf.format(q.tokens.entire)}</span></span></div>
        </div>
        <p className="caption">Input tokens recorded for attempt 1 with the kept chunks (E3) and with the entire report (E1). <Chip kind="measured" className="ml-1" /></p>
      </figure>
    </Two>
  );
}

function StepAnswer({ q }: { q: RagQuestion }) {
  return (
    <Two
      text={
        <>
          <div className="text-[0.95rem]">{q.verdict}</div>
          <ul className="grid gap-1.5" aria-label="Outcome of each of the three attempts">
            {q.outcomes.map((o, k) => (
              <li key={k} className="flex items-center gap-2 text-[0.88rem]" data-outcome={o}><span className="fig text-[0.75rem] text-muted">Attempt {k + 1}</span><span className="text-fg">{q.outcomeLabels[o] ?? o}</span></li>
            ))}
          </ul>
        </>
      }
    >
      <div className="border-t border-[var(--line-strong)] pt-3">
        <p className="label">What the AI answered (attempt 1)</p>
        <blockquote className="mt-3 border-l-2 border-rule pl-3 text-[0.9rem] text-fg">&ldquo;{q.answerText}&rdquo;</blockquote>
      </div>
      {q.keyQuotes.length ? (
        <ul className="mt-6 grid gap-2 border-t border-rule pt-4 text-[0.85rem]" aria-label="Were the lines the answer needs among the kept chunks?">
          {q.keyQuotes.map((k) => (
            <li key={k.quote} className="flex items-start gap-2.5">
              <Icon name={k.found ? 'circle-check' : 'x'} size={17} className={`mt-0.5 shrink-0 ${k.found ? 'text-good' : 'text-bad'}`} />
              <span><b className="font-medium">{k.found ? 'Retrieved' : 'Not retrieved'}:</b> {k.label} <span className="fig block break-words text-[0.72rem] text-muted">{k.quote}</span></span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-6 border-t border-rule pt-4 text-[0.85rem] text-soft">This question has no answer in the report, so there were no lines to find.</p>
      )}
      {q.missed ? (
        <figure className="mt-6">
          <figcaption className="label mb-2 flex flex-wrap justify-between gap-2"><span className="text-bad">{q.missed.label}</span><span className="normal-case tracking-normal">lines {nf.format(q.missed.start)}&ndash;{nf.format(q.missed.end)}</span></figcaption>
          <div className="sheet fig overflow-x-auto border-2 border-dashed border-[var(--bad-fill)] px-3 py-2 text-[0.72rem] leading-relaxed" tabIndex={0}>
            {q.missed.rows.map((r, k) => (
              <div key={k} className={r.includes(q.missed!.highlight) ? 'hl whitespace-pre' : 'whitespace-pre'}>{r}</div>
            ))}
          </div>
          <p className="caption">From our saved copy of Costco&rsquo;s annual report. The highlight on the answer row is ours.</p>
        </figure>
      ) : null}
    </Two>
  );
}

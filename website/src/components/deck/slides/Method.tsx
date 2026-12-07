'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Chunk } from '../facts';
import { arr, cx, fmtInt, Frame, Head, Kicker, R, s, shown, str, Title, vis, type SlideProps } from '../parts';

/** A small picture of how much text each experiment hands the model. Decorative: the words say it too. */
function Glyph({ id }: { id: string }) {
  if (id === 'E0') return <span className={s.glyph} aria-hidden="true"><span className={s.glyphEmpty} /></span>;
  if (id === 'E1' || id === 'E2') return <span className={s.glyph} aria-hidden="true">{[0, 1, 2, 3, 4, 5].map((k) => <span key={k} className={s.glyphPage} />)}</span>;
  if (id === 'E3') return <span className={s.glyph} aria-hidden="true">{[0, 1, 2, 3, 4, 5, 6, 7].map((k) => <span key={k} className={s.glyphChunk} />)}</span>;
  return <span className={s.glyph} aria-hidden="true"><span className={s.glyphPick} /></span>;
}

export function SExperiments(p: SlideProps) {
  const v = vis(p.slide);
  const cards = arr(v.cards);
  const cell = (i: number, children: ReactNode, extra?: string) => (
    <div key={i} className={cx(s.s9Col, extra)} data-on={shown(p, i)} data-exp={str(cards[i]?.id)}>{children}</div>
  );
  return (
    <Frame p={p}>
      <Head p={p} className={s.head} />
      <div className={s.s9Grid}>
        <div className={s.s9RowHead} style={{ borderTop: 0 }} />
        {cards.map((c, i) => cell(i, <p className={s.s9Id}>{str(c.id)}</p>))}
        <div className={s.s9RowHead}>Context<br />(what changes)</div>
        {cards.map((c, i) => cell(i, <><Glyph id={str(c.id)} /><b>{str(c.title)}</b><span className={s.tiny}>{arr<string>(c.lines).join('. ')}</span></>, s.s9Ctx))}
        <div className={s.s9RowHead}>Instructions</div>
        <div className={cx(s.s9Same, s.small)}>Same instructions and the same answer format in every test</div>
        <div className={s.s9RowHead}>Model</div>
        {cards.map((c, i) => cell(i, <span className={cx(s.small, str(c.id) === 'E2' && s.signal)}>{str(c.model)}</span>))}
        <div className={s.s9RowHead}>Planned</div>
        {cards.map((c, i) => cell(i, <span className={cx(s.mono, s.small)}>{fmtInt(p.facts.planned[str(c.id)] ?? 0)} tests</span>))}
      </div>
      <p className={cx(s.tiny, s.s9Note)}>{str(v.note)}</p>
    </Frame>
  );
}

/** Marks the answer row inside a chunk's text. */
function ChunkText({ text, mark }: { text: string; mark: string }) {
  const i = mark ? text.indexOf(mark) : -1;
  if (i < 0) return <>{text}</>;
  const end = text.indexOf('\n', i);
  const j = end < 0 ? text.length : end;
  return (
    <>
      {text.slice(0, i)}
      <mark>{text.slice(i, j)}</mark>
      {text.slice(j)}
    </>
  );
}

export function SRag(p: SlideProps) {
  const v = vis(p.slide);
  const steps = arr(v.steps);
  const stat = (v.stat ?? {}) as Record<string, unknown>;
  const risk = (v.risk ?? {}) as Record<string, unknown>;
  const [open, setOpen] = useState<number | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const costco = p.facts.filings.find((f) => f.short === 'costco');
  const total = costco?.chunks ?? 0;
  const lit = new Set(p.facts.c01.map((c) => c.index));
  const keep = shown(p, 2);
  const now = p.step >= p.total ? -1 : p.step - 1;
  const answerRow = `| ${p.facts.statement.target} |`;
  const hasAnswer = (c: Chunk) => p.facts.answerLine >= c.from && p.facts.answerLine <= c.to;
  const chunk = open == null ? null : p.facts.c01.find((c) => c.rank === open) ?? null;

  useEffect(() => {
    if (open != null) closeRef.current?.focus();
  }, [open]);
  useEffect(() => {
    if (open == null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(null);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open]);

  return (
    <Frame p={p} kind="measured">
      <div className={cx(s.s6Grid, s.glHide)}>
        <div className={s.s6Cells} data-cut={shown(p, 0)} role="img" aria-label={`Costco's report cut into ${total} chunks; the ${lit.size} that the search returned for the total-revenue question are lit.`}>
          {Array.from({ length: total }, (_, i) => (
            <span key={i} className={s.s6Cell} data-lit={keep && lit.has(i)} />
          ))}
        </div>
        <p className={s.tiny} style={{ marginTop: 'calc(var(--u) * 0.8)' }}>
          Costco&rsquo;s report as {fmtInt(total)} chunks of about {fmtInt(p.facts.chunkChars)} characters, in report order. Lit: the {lit.size} returned for question C01, total revenue.
        </p>
      </div>
      <div className={s.scrim} />
      <div className={s.layer}>
        <div className={s.s6Head}>
          <Kicker slide={p.slide} />
          <Title size="s">{p.slide.title}</Title>
          <p className={s.lede} style={{ fontSize: 'calc(var(--u) * 1.3)' }}>{p.slide.body?.[0]}</p>
          <ol className={s.s6Steps}>
            {steps.map((st, i) => (
              <li key={i} className={s.s6Step} data-now={i === now} data-on={shown(p, i)}>
                <b>{str(st.label)}</b>
                <span className={s.tiny}>{str(st.detail)}</span>
              </li>
            ))}
          </ol>
          <R on={shown(p, 3)}>
            <p className={s.small} style={{ marginTop: 'calc(var(--u) * 1)' }}>
              <span className={cx(s.mono, s.signal)}>{str(stat.value)}</span> {str(stat.label)}
            </p>
          </R>
        </div>
        <R on={shown(p, 4)} className={s.s6Risk}>
          <b>{str(risk.title)}</b>
          <span className={s.small}>{str(risk.text)}</span>
        </R>
        {p.live && keep ? <p className={cx(s.s6Hint, s.tiny)}>The {lit.size} chunks it kept for C01. Open one to read exactly what the model was given.</p> : null}
        <R on={keep} className={s.s6Cards}>
          {p.facts.c01.map((c) => {
            const inner = (
              <>
                <span className={s.rank}>#{c.rank}</span> <span>{c.score.toFixed(3)}</span>
                <span className={s.peek}>lines {c.lines}{hasAnswer(c) ? ', holds the answer' : ''}</span>
              </>
            );
            return p.live ? (
              <button
                key={c.id}
                type="button"
                className={s.s6Card}
                data-answer={hasAnswer(c)}
                aria-pressed={open === c.rank}
                aria-label={`Read chunk ${c.rank}, ${c.id}, lines ${c.lines}, similarity ${c.score.toFixed(3)}${hasAnswer(c) ? ', holds the answer' : ''}`}
                data-chunk={c.rank}
                onClick={() => setOpen(open === c.rank ? null : c.rank)}
              >
                {inner}
              </button>
            ) : (
              <span key={c.id} className={s.s6Card} data-answer={hasAnswer(c)}>{inner}</span>
            );
          })}
        </R>
        {p.live && chunk ? (
          <div className={s.s6Reader} role="dialog" aria-modal="false" aria-label={`Chunk ${chunk.rank}, ${chunk.id}`} data-testid="chunk-reader">
            <div className={s.s6ReaderHead}>
              <b>Chunk #{chunk.rank}</b>
              <span>{chunk.id}</span>
              <span>lines {chunk.lines}</span>
              <span>similarity {chunk.score.toFixed(3)}</span>
              <button ref={closeRef} type="button" className={s.s6Close} onClick={() => setOpen(null)}>Close</button>
            </div>
            <div className={s.s6ReaderBody} tabIndex={0}>
              <ChunkText text={chunk.text ?? ''} mark={answerRow} />
            </div>
          </div>
        ) : null}
      </div>
    </Frame>
  );
}

/** The fallback picture of the pipeline slide: report pages, chunks, the model, a row in a sheet. */
function PipelineFigure() {
  return (
    <svg viewBox="0 0 460 210" width="100%" role="img" aria-label="A report becomes a few passages, goes to the model, and comes back as a row in a spreadsheet.">
      {[0, 1, 2, 3, 4].map((k) => <rect key={k} x={14 + k * 3} y={50 - k * 3} width="70" height="92" rx="2" className={s.figPage} />)}
      {[0, 1, 2, 3].map((k) => <rect key={k} x={130} y={56 + k * 24} width="54" height="18" rx="2" className={s.figChunk} />)}
      <path d="M100 100h22M192 100h40M302 100h40" className={s.figArrow} markerEnd="url(#pipeArrow)" />
      <defs>
        <marker id="pipeArrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0 8 4 0 8z" className={s.figHead} /></marker>
      </defs>
      <rect x="236" y="62" width="62" height="76" rx="10" className={s.figModel} />
      <text x="267" y="104" textAnchor="middle" className={s.figText}>Gemini</text>
      <rect x="352" y="56" width="96" height="94" rx="3" className={s.figSheet} />
      {[0, 1, 2, 3, 4].map((k) => (
        <g key={k}>
          <rect x="360" y={66 + k * 16} width="80" height="12" className={k === 4 ? s.figRowNew : s.figRow} />
        </g>
      ))}
    </svg>
  );
}

export function SPipeline(p: SlideProps) {
  const v = vis(p.slide);
  const steps = arr(v.steps);
  const wfs = arr(v.workflows);
  const n = steps.length;
  return (
    <Frame p={p} kind="illustration">
      <div className={cx(s.s10Fig, s.glHide)}><PipelineFigure /></div>
      <div className={cx(s.scrim, s.scrimLow)} />
      <div className={s.layer}>
        <Head p={p} className={s.s10Head} />
        <ol className={s.s10Rail}>
          {steps.map((st, i) => (
            <li key={i} className={s.s10Step} data-on={shown(p, i)} style={{ gridRow: 1 }}>
              <span className={cx(s.mono, s.tiny)}>{i + 1}</span>
              <p className={s.s10Name}>{str(st.label)}</p>
              <p className={s.tiny} style={{ marginTop: 'calc(var(--u) * 0.3)' }}>{str(st.detail)}</p>
            </li>
          ))}
          {wfs.map((w, k) => {
            const covers = arr<number>(w.covers);
            const a = Math.min(...covers) + 1;
            const b = Math.max(...covers) + 2;
            return (
              <li key={str(w.id)} className={cx(s.s10Wf, s.r)} data-on={shown(p, n)} style={{ gridColumn: `${a} / ${b}`, gridRow: k === 1 ? 3 : 2 }}>
                <span className={cx(s.mono, s.signal)} style={{ fontSize: 'calc(var(--u) * 0.85)' }}>{str(w.id)}</span>{' '}
                <span className={s.small} style={{ color: 'var(--fg)' }}>{str(w.name)}</span>
                <span className={cx(s.tiny, s.s10WfDetail)}>{str(w.detail)}</span>
              </li>
            );
          })}
        </ol>
      </div>
    </Frame>
  );
}

/** A numbered list of the project's steps, in two rows of four; visual.groups says which steps appear together. */
export function SSteps(p: SlideProps) {
  const v = vis(p.slide);
  const steps = arr(v.steps);
  const groups = arr<number[]>(v.groups);
  const groupOf = (i: number) => Math.max(0, groups.findIndex((g) => Array.isArray(g) && g.includes(i)));
  return (
    <Frame p={p}>
      <Head p={p} className={s.head} lede={false} />
      <ol className={s.stepsGrid} aria-label="The project's steps, in order">
        {steps.map((st, i) => (
          <R key={i} as="li" on={shown(p, groupOf(i))} className={s.stepsCard}>
            <span className={cx(s.mono, s.stepsNum)} aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
            <span className="sr-only">Step {i + 1}: </span>
            <b className={s.stepsName}>{str(st.label)}</b>
            <span className={s.small}>{str(st.detail)}</span>
          </R>
        ))}
      </ol>
      {p.slide.body?.length ? <div className={cx(s.lede, s.stepsNote)}>{p.slide.body.map((b) => <p key={b}>{b}</p>)}</div> : null}
    </Frame>
  );
}

const unitText = (u: string) => u.replace('USD_millions', 'USD millions').replace('_', ' ');
const basisText = (b: string) => (b === 'non_GAAP' ? 'non-GAAP' : b === 'GAAP_reported' ? 'GAAP' : b.replace(/_/g, ' '));

export function SChecks(p: SlideProps) {
  const v = vis(p.slide);
  const cards = arr(v.cards);
  const [sel, setSel] = useState<number | null>(null);
  const auto = p.step >= p.total ? -1 : p.step - 1;
  const cur = sel ?? auto;
  const reached = sel != null ? cards.length : p.step >= p.total ? cards.length : p.step;
  // The example answer is N02's final line (EBIT) from the answer key; quotes and format come from deck.json.
  const ebit = p.facts.n02[p.facts.n02.length - 1];
  const keys = ['value', 'unit', 'basis', 'company, period', 'quotes', 'format'];
  const vals = ebit
    ? [fmtInt(ebit.value), unitText(ebit.unit), basisText(ebit.basis), `${ebit.company} · ${ebit.period}`, str(cards[4]?.stat), str(cards[5]?.stat)]
    : cards.map((c) => str(c.stat));
  return (
    <Frame p={p} kind="illustration">
      <div className={s.s11Left}>
        <Head p={p} size="s" />
        <div className={s.s11Card} aria-label="The answer form, with example values for question N02">
          <p className={cx(s.mono, s.tiny)} style={{ paddingBottom: 'calc(var(--u) * 0.6)' }}>Answer form, question N02 (example: {ebit?.label ?? 'EBIT'})</p>
          {keys.map((k, i) => (
            <div key={k} className={s.s11Field} data-now={i === cur} data-sep={i >= 4}>
              <span>{k}</span>
              <span>{vals[i]}</span>
            </div>
          ))}
        </div>
      </div>
      <div className={s.s11Checks} data-testid={p.live ? 'six-checks' : undefined} data-current={cur}>
        <p className={s.label}>Decides whether the answer is correct</p>
        {cards.map((c, i) => {
          const body = (
            <>
              <span className={s.mono}>{reached > i ? '✓' : i + 1}</span>
              <span>
                <b>{str(c.title)}</b>
                <span className={s.tiny}>{arr<string>(c.lines).join(' ')}</span>
              </span>
            </>
          );
          const el = p.live ? (
            <button key={i} type="button" className={s.s11Check} aria-pressed={i === cur} data-done={reached > i} data-check={i + 1} data-sep={i >= 4} onClick={() => setSel(i)}>
              {body}
            </button>
          ) : (
            <span key={i} className={s.s11Check} data-done={reached > i} data-sep={i >= 4}>{body}</span>
          );
          return i === 4 ? [<p key="sep" className={s.label} style={{ marginTop: 'calc(var(--u) * 0.9)' }}>Measured and reported separately</p>, el] : el;
        })}
        <p className={cx(s.s11Ask, s.tiny)}>{str(v.note)}</p>
      </div>
    </Frame>
  );
}

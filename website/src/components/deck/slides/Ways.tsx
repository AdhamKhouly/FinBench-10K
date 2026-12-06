'use client';

import { useEffect, useRef, useState } from 'react';
import { Photo } from '@/components/Photo';
import type { Chunk } from '../facts';
import { arr, cx, fmtInt, Frame, Kicker, R, s, shown, str, Title, vis, type SlideProps } from '../parts';

function Reply({ v, on }: { v: Record<string, unknown>; on: boolean }) {
  return (
    <R on={on}>
      <blockquote className={s.quote}>&ldquo;{str(v.quote)}&rdquo;</blockquote>
      <p className={cx(s.quoteSrc, s.tiny)}>{str(v.quote_source)}</p>
    </R>
  );
}

export function S4(p: SlideProps) {
  const v = vis(p.slide);
  const stats = arr(v.stats);
  return (
    <Frame p={p} surface="night" kind="measured" source>
      <div className={cx(s.s4Empty, s.glHide)} aria-hidden="true">
        <p className={s.small}>No filing given.<br />Only the question.</p>
      </div>
      <div className={cx(s.s4Card, s.glHide)} aria-hidden="true">{p.facts.question}</div>
      <div className={cx(s.scrim, s.scrimBoth)} />
      <div className={s.layer}>
        <div className={s.left}>
          <Kicker slide={p.slide} />
          <Title size="s">{p.slide.title}</Title>
          <p className={s.lede}>{p.slide.body?.[0]}</p>
          <Reply v={v} on={shown(p, 0)} />
          <R on={shown(p, 1)} className={cx(s.stats, s.stats2)}>
            {stats.map((x) => (
              <div key={str(x.value)} className={s.stat}>
                <p className={cx(s.numeral, s.statV)}>{str(x.value)}</p>
                <p className={s.tiny} style={{ marginTop: 'calc(var(--u) * 0.3)' }}>{str(x.label)}</p>
              </div>
            ))}
          </R>
          <R on={shown(p, 2)} className={s.bigRow}>
            <p className={cx(s.numeral, s.big, s.good)}>{str(v.value)}</p>
            <p className={s.bigLabel}>{str(v.label)}</p>
          </R>
        </div>
      </div>
    </Frame>
  );
}

export function S5(p: SlideProps) {
  const v = vis(p.slide);
  const stats = arr(v.stats);
  return (
    <Frame p={p} surface="night" kind="measured" source>
      <div className={cx(s.s5Photo, s.glHide)}>
        <Photo name="hand-turning-page" alt="" fill grade="low" sizes="(max-width: 640px) 1px, 720px" />
      </div>
      <div className={cx(s.scrim, s.scrimBoth)} />
      <div className={s.layer}>
        <div className={s.left}>
          <Kicker slide={p.slide} />
          <Title size="s">{p.slide.title}</Title>
          <Reply v={v} on={shown(p, 0)} />
          <R on={shown(p, 1)} className={s.bigRow}>
            <p className={cx(s.numeral, s.big, s.good)} style={{ fontSize: 'calc(var(--u) * 7.4)' }}>{str(v.value)}</p>
            <p className={s.bigLabel}>{str(v.label)}</p>
          </R>
          <R on={shown(p, 2)} className={s.stats}>
            {stats.map((x) => (
              <div key={str(x.value)} className={s.stat}>
                <p className={cx(s.numeral, s.statV)}>{str(x.value)}</p>
                <p className={s.tiny} style={{ marginTop: 'calc(var(--u) * 0.3)' }}>{str(x.label)}</p>
              </div>
            ))}
          </R>
        </div>
      </div>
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

export function S6(p: SlideProps) {
  const v = vis(p.slide);
  const steps = arr(v.steps);
  const stat = (v.stat ?? {}) as Record<string, unknown>;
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
    <Frame p={p} surface="night" kind="measured">
      <div className={cx(s.s6Grid, s.glHide)}>
        <div className={s.s6Cells} data-cut={shown(p, 0)} role="img" aria-label={`Costco's filing cut into ${total} chunks; the ${lit.size} that retrieval returned for the total-revenue question are lit.`}>
          {Array.from({ length: total }, (_, i) => (
            <span key={i} className={s.s6Cell} data-lit={keep && lit.has(i)} />
          ))}
        </div>
        <p className={s.tiny} style={{ marginTop: 'calc(var(--u) * 0.8)' }}>
          Costco&rsquo;s filing as {fmtInt(total)} chunks of about {fmtInt(p.facts.chunkChars)} characters, in filing order. Lit: the {lit.size} returned for question C01, total revenue.
        </p>
      </div>
      <div className={s.scrim} />
      <div className={s.layer}>
        <div className={s.s6Head}>
          <Kicker slide={p.slide} />
          <Title size="s">{p.slide.title}</Title>
          <ol className={s.s6Steps}>
            {steps.map((st, i) => (
              <li key={i} className={s.s6Step} data-now={i === now}>
                <b>{str(st.label)}</b>
                <span className={s.tiny}>{str(st.detail)}</span>
              </li>
            ))}
          </ol>
          <R on={shown(p, 3)}>
            <p className={s.small} style={{ marginTop: 'calc(var(--u) * 1.2)' }}>
              <span className={cx(s.mono, s.signal)}>{str(stat.value)}</span> {str(stat.label)}
            </p>
          </R>
        </div>
        {p.live && keep ? <p className={cx(s.s6Hint, s.tiny)}>The {lit.size} chunks it kept. Open one to read exactly what the model was given.</p> : null}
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

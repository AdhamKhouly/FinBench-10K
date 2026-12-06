'use client';

import { useState, type ReactNode } from 'react';
import { Photo } from '@/components/Photo';
import { arr, cx, Frame, Kicker, R, s, shown, str, Title, vis, type SlideProps } from '../parts';

export function S7(p: SlideProps) {
  const v = vis(p.slide);
  const quote = str(v.quote);
  const emphasis = arr<string>(v.emphasis);
  const measures = arr<string>(v.measures);
  const notes = arr<string>(v.measure_notes);
  const lit = shown(p, 1);
  const re = emphasis.length ? new RegExp(`(${emphasis.map((e) => e.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'g') : null;
  const parts = re ? quote.split(re) : [quote];
  return (
    <Frame p={p} surface="paper">
      <div className={s.s7Photo}>
        <Photo name="contract-lamplight" alt="A fountain pen resting on printed pages under a single pool of lamplight." fill grade="warm" sizes="(max-width: 640px) 1px, 420px" />
        <p className={s.credit} style={{ left: 0, bottom: 0 }}>Photo: Blogtrepreneur, CC BY 2.0</p>
      </div>
      <div className={s.s7Body}>
        <Kicker slide={p.slide} />
        <Title size="s">{p.slide.title}</Title>
        <R on={shown(p, 0)}>
          <p className={s.s7Q}>
            {parts.map((x, i) => (emphasis.includes(x) ? <span key={i} className={s.s7Em} data-on={lit}>{x}</span> : <span key={i}>{x}</span>))}
          </p>
        </R>
        <R on={shown(p, 2)} className={s.s7Measures}>
          {measures.map((m, i) => (
            <div key={m} className={s.s7Measure}>
              <b>{m}</b>
              <span className={s.small}>{notes[i]}</span>
            </div>
          ))}
        </R>
      </div>
    </Frame>
  );
}

export function S8(p: SlideProps) {
  const v = vis(p.slide);
  const rows = arr<string[]>(v.rows);
  const stats = arr(v.stats);
  const none = new Set(arr<string>(v.highlight_rows));
  const q = (prefix: string) => rows.filter((r) => str(r[0]).startsWith(prefix));
  const row = (r: string[]) => (
    <li key={r[0]} className={s.s8Q} data-none={shown(p, 2) && none.has(str(r[0]))}>
      <span className={s.mono}>{r[0]}</span>
      <span>
        {r[1]}
        <i>{none.has(str(r[0])) ? `${r[2]}: the right answer is to decline` : r[2]}</i>
      </span>
    </li>
  );
  const col = (cls: string | undefined, photo: string, alt: string, name: string, prefix: string) => (
    <div className={cls}>
      <R on={shown(p, 0)} className={s.s8Banner}>
        <Photo name={photo} alt={alt} fill grade="duotone" sizes="(max-width: 640px) 45vw, 400px" />
      </R>
      <p className={s.s8Co}>{name}<span className={cx(s.mono, s.tiny)}>{q(prefix).length} questions</span></p>
      <R on={shown(p, 1)} as="div">
        <ul className={s.s8Qs}>{q(prefix).map(row)}</ul>
      </R>
    </div>
  );
  return (
    <Frame p={p} surface="paper">
      <div className={s.s8Left}>
        <Kicker slide={p.slide} />
        <Title size="s">{p.slide.title}</Title>
        <div className={s.lede}>{p.slide.body?.map((b) => <p key={b}>{b}</p>)}</div>
        <R on={shown(p, 3)} className={s.s8Count}>
          {stats.map((x) => (
            <div key={str(x.label)}>
              <span className={s.numeral}>{str(x.value)}</span>
              <span className={s.small}>{str(x.label)}</span>
            </div>
          ))}
        </R>
      </div>
      {col(s.s8Cos, 'warehouse-racking', 'Tall warehouse racking stacked with boxes, standing in for Costco.', 'Costco', 'C')}
      {col(s.s8Nke, 'running-track', 'Lanes of a running track, standing in for Nike.', 'Nike', 'N')}
      <R on={shown(p, 1)} className={s.s8Both}>
        <p className={cx(s.mono, s.tiny)} style={{ marginBottom: 'calc(var(--u) * 0.2)' }}>Needs both filings</p>
        <ul>{q('X').map(row)}</ul>
      </R>
    </Frame>
  );
}

function Glyph({ id }: { id: string }) {
  const sheet = (k: number, h: number, o = 1) => <span key={k} style={{ width: 'calc(var(--u) * 0.9)', height: `calc(var(--u) * ${h})`, background: 'var(--fg)', opacity: o, display: 'block' }} />;
  if (id === 'E0') return <span className={s.s9Glyph} aria-hidden="true"><span style={{ width: 'calc(var(--u) * 3)', height: 'calc(var(--u) * 3.8)', border: '1px dashed var(--line-strong)', display: 'block' }} /></span>;
  if (id === 'E1' || id === 'E2') return <span className={s.s9Glyph} aria-hidden="true">{[0, 1, 2, 3, 4, 5].map((k) => sheet(k, 4.2))}</span>;
  if (id === 'E3') return <span className={s.s9Glyph} aria-hidden="true">{[0, 1, 2, 3, 4, 5, 6, 7].map((k) => <span key={k} style={{ width: 'calc(var(--u) * 0.55)', height: 'calc(var(--u) * 1.4)', background: 'var(--color-amber)', display: 'block' }} />)}</span>;
  return <span className={s.s9Glyph} aria-hidden="true"><span style={{ width: 'calc(var(--u) * 2.6)', height: 'calc(var(--u) * 1.4)', background: 'var(--color-amber)', display: 'block' }} /></span>;
}

export function S9(p: SlideProps) {
  const v = vis(p.slide);
  const cards = arr(v.cards);
  const cell = (i: number, children: ReactNode, extra?: string) => (
    <div key={i} className={cx(s.s9Col, extra)} data-on={shown(p, i)}>{children}</div>
  );
  return (
    <Frame p={p} surface="night">
      <div className={s.s9Head}>
        <Kicker slide={p.slide} />
        <Title>{p.slide.title}</Title>
        <p className={s.lede} style={{ maxWidth: 'calc(var(--u) * 56)' }}>{p.slide.body?.[0]}</p>
      </div>
      <div className={s.s9Grid}>
        <div className={s.s9RowHead} style={{ borderTop: 0 }} />
        {cards.map((c, i) => cell(i, <><p className={s.s9Id}>{str(c.id)}</p></>, undefined))}
        <div className={s.s9RowHead}>Context<br />(what changes)</div>
        {cards.map((c, i) => cell(i, <><Glyph id={str(c.id)} /><b>{str(c.title)}</b><span className={s.tiny}>{arr<string>(c.lines).join(' ')}</span></>, s.s9Ctx))}
        <div className={s.s9RowHead}>Instructions</div>
        <div className={cx(s.s9Same, s.small)}>Same instructions and the same answer form in every run</div>
        <div className={s.s9RowHead}>Model</div>
        {cards.map((c, i) => cell(i, <span className={cx(s.small, str(c.id) === 'E2' && s.signal)}>{str(c.model)}</span>))}
        <div className={s.s9RowHead}>Runs</div>
        {cards.map((c, i) => cell(i, <span className={cx(s.mono, s.small)}>{str(c.stat)}</span>))}
      </div>
    </Frame>
  );
}

/** The fallback picture of slide 10: filing, chunks, the model as light, the answer form. */
function PipelineFigure() {
  return (
    <svg viewBox="0 0 460 210" width="100%" role="img" aria-label="A filing becomes a few passages, goes to the model, and comes back as a filled-in answer form.">
      <g fill="none" stroke="#6b6456">
        {[0, 1, 2, 3, 4].map((k) => <rect key={k} x={14 + k * 3} y={50 - k * 3} width="70" height="92" fill="#f3eee3" stroke="#14110f" strokeOpacity="0.25" />)}
      </g>
      {[0, 1, 2, 3].map((k) => <rect key={k} x={130} y={56 + k * 24} width="54" height="18" fill="#f2a531" />)}
      <path d="M100 100h22M192 100h40M302 100h40" stroke="#6b6456" strokeWidth="1.5" markerEnd="url(#a)" />
      <defs>
        <marker id="a" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0 8 4 0 8z" fill="#6b6456" /></marker>
        <linearGradient id="beam" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#f2a531" stopOpacity="0" /><stop offset="0.5" stopColor="#f2a531" stopOpacity="0.85" /><stop offset="1" stopColor="#f2a531" stopOpacity="0" /></linearGradient>
      </defs>
      <rect x="252" y="10" width="30" height="190" fill="url(#beam)" />
      <text x="267" y="206" textAnchor="middle" fill="#9c9486" fontSize="11" fontFamily="var(--font-mono)">model</text>
      <rect x="352" y="56" width="96" height="94" fill="#fbf8f0" />
      {[0, 1, 2, 3, 4].map((k) => (
        <g key={k}>
          <rect x="362" y={66 + k * 16} width="30" height="5" fill="#14110f" opacity="0.35" />
          <rect x="398" y={66 + k * 16} width="40" height="5" fill="#14110f" opacity="0.8" />
        </g>
      ))}
    </svg>
  );
}

export function S10(p: SlideProps) {
  const v = vis(p.slide);
  const steps = arr(v.steps);
  const wfs = arr(v.workflows);
  const n = steps.length;
  return (
    <Frame p={p} surface="night" kind="illustration">
      <div className={cx(s.s10Fig, s.glHide)}><PipelineFigure /></div>
      <div className={cx(s.scrim, s.scrimLow)} />
      <div className={s.layer}>
        <div className={s.s10Head}>
          <Kicker slide={p.slide} />
          <Title>{p.slide.title}</Title>
          <div className={s.lede}>{p.slide.body?.map((b) => <p key={b}>{b}</p>)}</div>
        </div>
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
                <span className={s.small}>{str(w.name)}</span>
              </li>
            );
          })}
        </ol>
      </div>
    </Frame>
  );
}

export function S11(p: SlideProps) {
  const v = vis(p.slide);
  const cards = arr(v.cards);
  const [sel, setSel] = useState<number | null>(null);
  const auto = p.step >= p.total ? -1 : p.step - 1;
  const cur = sel ?? auto;
  const reached = sel != null ? cards.length : p.step >= p.total ? cards.length : p.step;
  const fields = cards.map((c, i) => ({ key: ['value', 'unit', 'basis', 'company, period', 'evidence', 'answerable'][i] ?? str(c.title), val: str(c.stat) }));
  // The abstention field shows the key's answer for the example question instead of the card's prompt.
  if (fields[5]) fields[5].val = p.facts.n02Answerable ? 'yes' : 'no';
  if (fields[4]) fields[4].val = `quoted, ${fields[4].val}`;
  return (
    <Frame p={p} surface="paper" kind="illustration">
      <div className={s.s11Left}>
        <Kicker slide={p.slide} />
        <Title size="s">{p.slide.title}</Title>
        <p className={s.lede}>{str(v.note)}</p>
        <div className={s.s11Photo}>
          <Photo name="hand-checklist" alt="" fill grade="duotone" sizes="(max-width: 640px) 1px, 420px" />
        </div>
      </div>
      <div className={s.s11Card} aria-label="The answer form, with example values for question N02">
        <p className={cx(s.mono, s.tiny)} style={{ paddingBottom: 'calc(var(--u) * 0.6)' }}>Answer form, question N02 (example values)</p>
        {fields.map((f, i) => (
          <div key={f.key} className={s.s11Field} data-now={i === cur}>
            <span>{f.key}</span>
            <span>{f.val}</span>
          </div>
        ))}
      </div>
      <div className={s.s11Checks} data-testid={p.live ? 'six-checks' : undefined} data-current={cur}>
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
          return p.live ? (
            <button key={i} type="button" className={s.s11Check} aria-pressed={i === cur} data-done={reached > i} data-check={i + 1} onClick={() => setSel(i)}>
              {body}
            </button>
          ) : (
            <span key={i} className={s.s11Check} data-done={reached > i}>{body}</span>
          );
        })}
        <p className={cx(s.s11Ask, s.small)}>{p.slide.body?.join(' ')}</p>
      </div>
    </Frame>
  );
}

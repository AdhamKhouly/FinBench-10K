'use client';

import { useState } from 'react';
import type { ExpKey } from '../facts';
import { arr, cx, fmtInt, fmtPct, fmtSec, fmtUsd, Frame, Head, R, s, shown, str, vis, type SlideProps } from '../parts';

const COLS: ExpKey[] = ['E0', 'E1', 'E3', 'E4'];

export function SAccuracy(p: SlideProps) {
  const v = vis(p.slide);
  const call = (v.callout ?? {}) as Record<string, unknown>;
  const [active, setActive] = useState<ExpKey | null>(null);
  const a = p.facts.exps.find((e) => e.id === active);
  const e3 = p.facts.exps.find((e) => e.id === 'E3');
  const detail = a
    ? `${a.id} ${a.label}: ${a.correct} of ${a.completed} completed tests correct.${a.declined ? ` ${a.declined} answerable ${a.declined === 1 ? 'question' : 'questions'} declined.` : ''}${a.partial ? ` ${a.partial} partially correct.` : ''} No wrong figures stated.`
    : p.live ? 'Each square is one completed test: filled when it was scored correct. Hover or focus a row for its count.' : '';
  return (
    <Frame p={p} kind="measured" source>
      <Head p={p} className={s.s12Head} />
      <div className={s.s12Chart} role="group" aria-label={str(v.axis_title)} onMouseLeave={() => setActive(null)}>
        {p.facts.exps.map((e, i) => {
          const body = (
            <>
              <span className={s.s12Name}>{e.label}<span className={s.mono}>{e.id}, {e.correct} of {e.completed}</span></span>
              <span className={s.s12Units} aria-hidden="true">
                {Array.from({ length: e.completed }, (_, k) => (
                  <span key={k} className={s.s12Unit} data-ok={k < e.correct} style={{ transitionDelay: `${k * 18}ms` }} />
                ))}
              </span>
              <span className={cx(s.numeral, s.s12Pct, e.accuracy === 1 && s.good)}>{fmtPct(e.accuracy)}</span>
            </>
          );
          return p.live ? (
            <button
              key={e.id}
              type="button"
              className={s.s12Row}
              data-on={shown(p, i)}
              data-active={active === e.id}
              data-exp={e.id}
              aria-describedby="s12-detail"
              onMouseEnter={() => setActive(e.id)}
              onFocus={() => setActive(e.id)}
              onBlur={() => setActive(null)}
              onClick={() => setActive(e.id)}
            >
              {body}
            </button>
          ) : (
            <span key={e.id} className={s.s12Row} data-on={shown(p, i)}>{body}</span>
          );
        })}
      </div>
      <p className={cx(s.s12Detail, s.small)} id={p.live ? 's12-detail' : undefined} aria-live="polite" data-testid={p.live ? 'accuracy-detail' : undefined}>{detail}</p>
      <R on={shown(p, 4)} className={s.s12Call}>
        <p className={cx(s.numeral, s.good)}>{fmtInt(p.facts.confidentErrors)}</p>
        <p className={s.small} style={{ color: 'var(--fg)' }}>{str(call.label)}, in {fmtInt(p.facts.completedFlash)} completed tests</p>
        {e3 ? (
          <ul className={s.s12Misses}>
            <li><span className={s.mark} aria-hidden="true">&ndash;</span>{e3.declined} refusals on C03: failed to answer an answerable question</li>
            <li><span className={s.mark} aria-hidden="true">&frac12;</span>{e3.partial} partially correct (N02): right numbers, wrong label. Counted separately.</li>
          </ul>
        ) : null}
        <p className={s.tiny} style={{ marginTop: 'calc(var(--u) * 0.6)' }}>E2 is not drawn: only {p.facts.e2.completed} of {p.facts.e2.planned} of its tests returned an answer.</p>
      </R>
    </Frame>
  );
}

export function SCost(p: SlideProps) {
  const v = vis(p.slide);
  const ex = p.facts.exps;
  const maxTok = Math.max(...ex.map((e) => e.tokens));
  const maxCost = Math.max(...ex.map((e) => e.cost));
  const maxT = Math.max(...ex.map((e) => e.p90));
  const r = p.facts.reductions;
  return (
    <Frame p={p} kind="measured" source>
      <Head p={p} className={s.s13Head} />
      <div className={s.s13Panels}>
        <R on={shown(p, 0)} className={s.s13Panel}>
          <h3>Tokens sent per question, on average</h3>
          <p className={s.tiny}>Each square&rsquo;s area is the amount of text.</p>
          <div className={s.s13Squares}>
            {ex.map((e) => {
              const side = Math.sqrt(e.tokens / maxTok);
              return (
                <div key={e.id} className={s.s13Sq} data-hot={e.id === 'E3'}>
                  <span style={{ width: `calc(var(--u) * var(--sq) * ${side})`, height: `calc(var(--u) * var(--sq) * ${side})`, transform: `scale(${shown(p, 0) ? 1 : 0})` }} />
                  <span className={cx(s.mono, s.tiny)} style={{ marginTop: 'calc(var(--u) * 0.4)', color: 'var(--fg)' }}>{e.id}</span>
                  <span className={cx(s.mono, s.tiny)}>{fmtInt(e.tokens)}</span>
                </div>
              );
            })}
          </div>
          <p className={s.small} style={{ marginTop: 'calc(var(--u) * 0.6)' }}><span className={cx(s.numeral, s.s13Big)}>{fmtPct(r.tokens, 0)}</span> fewer tokens with RAG (E3) than the entire report (E1)</p>
        </R>
        <R on={shown(p, 1)} className={s.s13Panel}>
          <h3>Estimated cost per response</h3>
          <p className={s.tiny}>Tokens times Google&rsquo;s list price. Not an invoice.</p>
          <div className={s.s13Bars}>
            {ex.map((e) => (
              <div key={e.id} className={s.s13Bar} data-hot={e.id === 'E3'}>
                <span>{e.id}</span>
                <span className={s.s13Track}><span className={s.s13Fill} style={{ transform: `scaleX(${shown(p, 1) ? e.cost / maxCost : 0})` }} /></span>
                <span style={{ textAlign: 'right' }}>{fmtUsd(e.cost)}</span>
              </div>
            ))}
          </div>
          <p className={s.small} style={{ marginTop: 'calc(var(--u) * 0.6)' }}><span className={cx(s.numeral, s.s13Big)}>{fmtPct(r.cost, 0)}</span> lower with RAG</p>
        </R>
        <R on={shown(p, 2)} className={s.s13Panel}>
          <h3>Response time</h3>
          <p className={s.tiny}>Dot: median. Tick: p90, the time 90% of responses were faster than.</p>
          <div className={s.s13Bars}>
            {ex.map((e) => (
              <div key={e.id} className={s.s13Bar} data-hot={e.id === 'E3'}>
                <span>{e.id}</span>
                <span className={s.s13Track}>
                  <span className={s.s13Whisk} style={{ left: `${(e.median / maxT) * 100}%`, width: `${((e.p90 - e.median) / maxT) * 100}%` }} />
                  <span className={s.s13Dot} style={{ left: `${(e.median / maxT) * 100}%` }} />
                  <span className={s.s13Tick} style={{ left: `${(e.p90 / maxT) * 100}%` }} />
                </span>
                <span style={{ textAlign: 'right' }}>{fmtSec(e.median)}</span>
              </div>
            ))}
          </div>
          <p className={s.small} style={{ marginTop: 'calc(var(--u) * 0.6)' }}><span className={cx(s.numeral, s.s13Big)}>{fmtPct(r.latency, 0)}</span> shorter median wait</p>
        </R>
      </div>
      <p className={cx(s.tiny, s.s13Note)}>{str(v.note)}</p>
    </Frame>
  );
}

export function SGrid(p: SlideProps) {
  const v = vis(p.slide);
  const cards = arr(v.cards);
  const total = p.facts.filings.find((f) => f.short === 'costco')?.lines ?? 1;
  const pos = (n: number) => `${(n / total) * 100}%`;
  const missRow = p.facts.missed.text.split('\n').find((l) => /Total revenue/.test(l)) ?? '';
  const sign = (n: number) => (n < 0 ? `(${fmtInt(-n)})` : fmtInt(n));
  const c03 = cards[0] ?? {};
  const n02 = cards[1] ?? {};
  const head = (c: Record<string, unknown>) => {
    const [id, rest] = str(c.title).split(' · ');
    return <><b>{id}{rest ? <span className={s.soft}>, {rest}</span> : null}</b><span className={s.numeral}>{str(c.stat)}</span></>;
  };
  return (
    <Frame p={p} kind="measured" source>
      <div className={s.s14Left}>
        <Head p={p} size="s" lede={false} />
        <R on={shown(p, 0)} as="div">
          <table className={s.s14Grid}>
            <caption className={s.tiny} style={{ textAlign: 'left', paddingBottom: 'calc(var(--u) * 0.4)' }}>{str(v.caption)}</caption>
            <thead>
              <tr><th scope="col">Question</th>{COLS.map((e) => <th key={e} scope="col">{e}</th>)}</tr>
            </thead>
            <tbody>
              {p.facts.grid.map((g) => (
                <tr key={g.qid}>
                  <th scope="row">{g.qid}</th>
                  {COLS.map((e) => {
                    const c = g.cells[e];
                    const miss = e === 'E3' && c.correct < c.completed;
                    return <td key={e} data-miss={miss}>{c.correct}/{c.completed}{miss ? <span className="sr-only"> (RAG lost points here)</span> : null}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </R>
      </div>
      <R on={shown(p, 1)} className={cx(s.s14Case, s.s14Top)}>
        <div className={s.s14CaseHead}>{head(c03)}</div>
        <p className={s.small}>{p.slide.body?.[0]?.replace(/^C03:\s*(\w)/, (_m: string, c: string) => c.toUpperCase())}</p>
        <div className={s.s14Ruler} role="img" aria-label={`Costco's report, ${fmtInt(total)} lines. The 8 chunks returned for C03 sit between lines ${Math.min(...p.facts.c03.map((c) => c.from))} and ${Math.max(...p.facts.c03.map((c) => c.to))}; the US revenue table at lines ${p.facts.missed.from} to ${p.facts.missed.to} was not returned.`}>
          {p.facts.c03.map((c) => <span key={c.id} className={s.s14Hit} style={{ left: pos(c.from), width: pos(c.to - c.from + 1) }} />)}
          <span className={s.s14Miss} style={{ left: pos(p.facts.missed.from) }}>
            <span className={s.s14MissLabel}>Not returned: lines {fmtInt(p.facts.missed.from)} to {fmtInt(p.facts.missed.to)}</span>
          </span>
        </div>
        <div className={s.s14Axis}><span>line 1 of Costco&rsquo;s report</span><span>line {fmtInt(total)}</span></div>
        <p className={s.tiny} style={{ marginTop: 'calc(var(--u) * 0.3)' }}>Filled blocks: the 8 chunks the search returned. Red line: the table it needed.</p>
        <p className={s.s14Row}>{missRow}</p>
      </R>
      <R on={shown(p, 2)} className={cx(s.s14Case, s.s14Bottom)}>
        <div className={s.s14CaseHead}>{head(n02)}</div>
        <div className={s.s14Figs}>
          {p.facts.n02.map((f) => {
            const slip = f.basis === 'GAAP_reported' && f.label !== p.facts.n02[0]?.label;
            return (
              <div key={f.label} className={s.s14Fig} data-slip={slip}>
                <p className={s.numeral}>{sign(f.value)}</p>
                <p className={s.tiny}>{f.label}{slip ? '. Once labelled non-GAAP' : ''}</p>
              </div>
            );
          })}
        </div>
        <p className={s.tiny} style={{ marginTop: 'calc(var(--u) * 0.6)' }}>{arr<string>(n02.lines).join(' ')} Scored partially correct (0.6).</p>
      </R>
    </Frame>
  );
}

export function SProblems(p: SlideProps) {
  const v = vis(p.slide);
  const stats = arr(v.stats);
  const e2 = p.facts.e2;
  return (
    <Frame p={p} kind="measured" source>
      <div className={s.s16Left}>
        <Head p={p} size="s" lede={false} />
        <R on={shown(p, 1)} className={s.bigRow}>
          <p className={cx(s.numeral, s.big)}>{str(v.value)}</p>
          <p className={s.bigLabel}>{str(v.label)}</p>
        </R>
        <p className={s.tiny} style={{ marginTop: 'calc(var(--u) * 1.4)' }}>The {e2.planned} planned E2 tests, one ticket each</p>
        <div className={s.s16Tickets} role="img" aria-label={`${e2.planned} planned tests: ${e2.completed} returned an answer, ${e2.failed} ended with error ${e2.code}.`}>
          {Array.from({ length: e2.planned }, (_, i) => {
            const ok = i < e2.completed;
            const state = ok ? (shown(p, 1) ? 'ok' : 'planned') : shown(p, 2) ? 'fail' : 'planned';
            return (
              <span key={i} className={s.s16Ticket} data-state={state}>
                <b>{state === 'ok' ? '✓' : state === 'fail' ? e2.code : ''}</b>
              </span>
            );
          })}
        </div>
      </div>
      <div className={s.s16Right}>
        <R on={shown(p, 2)} className={s.s16Item}>
          <p className={cx(s.numeral, s.statV, s.bad)}>{fmtInt(e2.failed)}</p>
          <p className={s.small} style={{ color: 'var(--fg)' }}>{str(stats[0]?.label)}</p>
          <p className={s.small}>{p.slide.body?.[0]}</p>
        </R>
        {stats[1] ? (
          <R on={shown(p, 3)} className={s.s16Item}>
            <p className={cx(s.numeral, s.statV)}>{fmtInt(p.facts.expired)}</p>
            <p className={s.small} style={{ color: 'var(--fg)' }}>{str(stats[1]?.label)}</p>
            <p className={s.small}>{p.slide.body?.[1]}</p>
          </R>
        ) : null}
        <R on={shown(p, 2)} className={s.s16Note}>
          <p className={s.small} style={{ color: 'var(--fg)' }}>{str(v.caveat)}</p>
        </R>
      </div>
    </Frame>
  );
}

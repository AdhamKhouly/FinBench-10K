'use client';

import { useState } from 'react';
import { Photo } from '@/components/Photo';
import type { ExpKey } from '../facts';
import { arr, cx, fmtInt, fmtPct, fmtSec, fmtUsd, Frame, Kicker, R, s, shown, str, Title, vis, type SlideProps } from '../parts';

export function S12(p: SlideProps) {
  const v = vis(p.slide);
  const [active, setActive] = useState<ExpKey | null>(null);
  const a = p.facts.exps.find((e) => e.id === active);
  const detail = a
    ? `${a.id} ${a.label}: ${a.correct} of ${a.completed} completed runs right.${a.declined ? ` ${a.declined} answerable ${a.declined === 1 ? 'question' : 'questions'} declined.` : ''}${a.partial ? ` ${a.partial} partly right.` : ''} No confident errors.`
    : p.live ? 'Each square is one completed run: filled when it was right. Hover or focus a row for its count.' : '';
  return (
    <Frame p={p} surface="night" kind="measured" source>
      <div className={s.s12Head}>
        <Kicker slide={p.slide} />
        <Title>{p.slide.title}</Title>
        <div className={s.lede}>{p.slide.body?.map((b) => <p key={b}>{b}</p>)}</div>
      </div>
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
        <div>
          <p className={s.small} style={{ color: 'var(--fg)' }}>confident errors in {fmtInt(p.facts.completedFlash)} completed runs</p>
          <p className={s.tiny} style={{ marginTop: 'calc(var(--u) * 0.6)' }}>E2 is not drawn: only {p.facts.e2.completed} of {p.facts.e2.planned} of its runs completed.</p>
        </div>
      </R>
    </Frame>
  );
}

export function S13(p: SlideProps) {
  const ex = p.facts.exps;
  const maxTok = Math.max(...ex.map((e) => e.tokens));
  const maxCost = Math.max(...ex.map((e) => e.cost));
  const maxT = Math.max(...ex.map((e) => e.p90));
  const r = p.facts.reductions;
  return (
    <Frame p={p} surface="paper" kind="measured" source>
      <div className={s.s13Head}>
        <Kicker slide={p.slide} />
        <Title>{p.slide.title}</Title>
        <div className={s.lede} style={{ maxWidth: 'none' }}>{p.slide.body?.join(' ')}</div>
      </div>
      <div className={s.s13Panels}>
        <R on={shown(p, 0)} className={s.s13Panel}>
          <h3>Tokens sent per question, on average</h3>
          <p className={s.tiny}>Each square&rsquo;s area is the amount of text.</p>
          <div className={s.s13Squares}>
            {ex.map((e) => {
              const side = Math.sqrt(e.tokens / maxTok) * 15;
              return (
                <div key={e.id} className={s.s13Sq} data-hot={e.id === 'E3'}>
                  <span style={{ width: `calc(var(--u) * var(--sq) * ${side / 15})`, height: `calc(var(--u) * var(--sq) * ${side / 15})`, transform: `scale(${shown(p, 0) ? 1 : 0})` }} />
                  <span className={cx(s.mono, s.tiny)} style={{ marginTop: 'calc(var(--u) * 0.4)', color: 'var(--fg)' }}>{e.id}</span>
                  <span className={cx(s.mono, s.tiny)}>{fmtInt(e.tokens)}</span>
                </div>
              );
            })}
          </div>
          <p className={s.small} style={{ marginTop: 'calc(var(--u) * 0.6)' }}><span className={cx(s.numeral, s.s13Big)}>{fmtPct(r.tokens, 0)}</span> less text with retrieval (E3) than the full filing (E1)</p>
        </R>
        <R on={shown(p, 1)} className={s.s13Panel}>
          <h3>Estimated cost per question</h3>
          <p className={s.tiny}>Tokens times the published price list. Not an invoice.</p>
          <div className={s.s13Bars}>
            {ex.map((e) => (
              <div key={e.id} className={s.s13Bar} data-hot={e.id === 'E3'}>
                <span>{e.id}</span>
                <span className={s.s13Track}><span className={s.s13Fill} style={{ transform: `scaleX(${shown(p, 1) ? e.cost / maxCost : 0})` }} /></span>
                <span style={{ textAlign: 'right' }}>{fmtUsd(e.cost)}</span>
              </div>
            ))}
          </div>
          <p className={s.small} style={{ marginTop: 'calc(var(--u) * 0.6)' }}><span className={cx(s.numeral, s.s13Big)}>{fmtPct(r.cost, 0)}</span> lower with retrieval</p>
        </R>
        <R on={shown(p, 2)} className={s.s13Panel}>
          <h3>Wait for an answer</h3>
          <p className={s.tiny}>Dot: typical (median). Tick: slow case (p90), nine in ten were faster.</p>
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
          <p className={s.small} style={{ marginTop: 'calc(var(--u) * 0.6)' }}><span className={cx(s.numeral, s.s13Big)}>{fmtPct(r.latency, 0)}</span> shorter typical wait</p>
        </R>
      </div>
    </Frame>
  );
}

export function S14(p: SlideProps) {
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
    <Frame p={p} surface="night" kind="measured" source>
      <div className={s.s14Left}>
        <Kicker slide={p.slide} />
        <Title size="s">{p.slide.title}</Title>
        <div className={s.lede}>{p.slide.body?.map((b) => <p key={b}>{b}</p>)}</div>
        <R on={shown(p, 0)} as="div">
          <table className={s.s14Grid}>
            <caption className={s.tiny} style={{ textAlign: 'left', paddingBottom: 'calc(var(--u) * 0.4)' }}>{str(v.caption)}</caption>
            <thead>
              <tr><th scope="col">Question</th>{(['E0', 'E1', 'E3', 'E4'] as ExpKey[]).map((e) => <th key={e} scope="col">{e}</th>)}</tr>
            </thead>
            <tbody>
              {p.facts.grid.map((g) => (
                <tr key={g.qid}>
                  <th scope="row">{g.qid}</th>
                  {(['E0', 'E1', 'E3', 'E4'] as ExpKey[]).map((e) => {
                    const c = g.cells[e];
                    return <td key={e} data-miss={e === 'E3' && c.correct < c.completed}>{c.correct}/{c.completed}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </R>
      </div>
      <R on={shown(p, 1)} className={cx(s.s14Case, s.s14Top)}>
        <div className={s.s14CaseHead}>{head(c03)}</div>
        <div className={s.s14Ruler} role="img" aria-label={`Costco's filing, ${fmtInt(total)} lines. The 8 chunks retrieved for C03 sit between lines ${Math.min(...p.facts.c03.map((c) => c.from))} and ${Math.max(...p.facts.c03.map((c) => c.to))}; the US revenue table at lines ${p.facts.missed.from} to ${p.facts.missed.to} was not retrieved.`}>
          {p.facts.c03.map((c) => <span key={c.id} className={s.s14Hit} style={{ left: pos(c.from), width: pos(c.to - c.from + 1) }} />)}
          <span className={s.s14Miss} style={{ left: pos(p.facts.missed.from) }}>
            <span className={s.s14MissLabel}>Not retrieved: lines {fmtInt(p.facts.missed.from)} to {fmtInt(p.facts.missed.to)}</span>
          </span>
        </div>
        <div className={s.s14Axis}><span>line 1 of Costco&rsquo;s filing</span><span>line {fmtInt(total)}</span></div>
        <p className={s.tiny} style={{ marginTop: 'calc(var(--u) * 0.3)' }}><span className={s.signal}>Amber</span>: the 8 chunks it retrieved. <span className={s.bad}>Red</span>: the table it needed.</p>
        <p className={s.s14Row}>{missRow}</p>
        <p className={s.tiny} style={{ marginTop: 'calc(var(--u) * 0.5)' }}>{arr<string>(c03.lines).join(' ')}</p>
      </R>
      <R on={shown(p, 2)} className={s.s14Case} style={{ bottom: 'calc(var(--u) * 4.6)' }}>
        <div className={s.s14CaseHead}>{head(n02)}</div>
        <div className={s.s14Figs}>
          {p.facts.n02.map((f) => {
            const slip = f.basis === 'GAAP_reported' && f.label !== p.facts.n02[0]?.label;
            return (
              <div key={f.label} className={s.s14Fig} data-slip={slip}>
                <p className={s.numeral}>{sign(f.value)}</p>
                <p className={s.tiny}>{f.label}{slip ? '. Once tagged non-GAAP' : ''}</p>
              </div>
            );
          })}
        </div>
        <p className={s.tiny} style={{ marginTop: 'calc(var(--u) * 0.6)' }}>{arr<string>(n02.lines)[0]}</p>
      </R>
    </Frame>
  );
}

export function S15(p: SlideProps) {
  const v = vis(p.slide);
  const stats = arr(v.stats);
  const e1 = p.facts.exps.find((e) => e.id === 'E1');
  const e4 = p.facts.exps.find((e) => e.id === 'E4');
  const share = e1 && e4 ? e4.tokens / e1.tokens : 0;
  return (
    <Frame p={p} surface="paper" kind="measured" source>
      <div className={s.s15Photo}>
        <Photo name="glasses-on-page" alt="" fill grade="duotone" sizes="(max-width: 640px) 1px, 480px" />
      </div>
      <div className={s.s15Body}>
        <Kicker slide={p.slide} />
        <Title size="s">{p.slide.title}</Title>
        <div className={s.lede}>{p.slide.body?.map((b) => <p key={b}>{b}</p>)}</div>
        <R on={shown(p, 0)} className={s.bigRow} style={{ marginTop: 'auto' }}>
          <p className={cx(s.numeral, s.big, s.good)} style={{ fontSize: 'calc(var(--u) * 7.4)' }}>{str(v.value)}</p>
          <p className={s.bigLabel}>{str(v.label)}</p>
        </R>
        <R on={shown(p, 1)} className={s.s15Strip}>
          <p className={s.tiny}>Tokens sent per question: full filing {e1 ? fmtInt(e1.tokens) : ''}, hand-picked excerpt {e4 ? fmtInt(e4.tokens) : ''}</p>
          <div className={s.s15Track} aria-hidden="true">
            <span style={{ width: `${share * 100}%`, minWidth: 3, background: 'var(--color-amber-deep)', transform: `scaleX(${shown(p, 1) ? 1 : 0})` }} />
            <span style={{ flex: 1, background: 'var(--surface-3)' }} />
          </div>
          <div className={cx(s.stats)} style={{ marginTop: 'calc(var(--u) * 1)' }}>
            {stats.map((x) => (
              <div key={str(x.value)} className={s.stat}>
                <p className={cx(s.numeral, s.statV)}>{str(x.value)}</p>
                <p className={s.tiny} style={{ marginTop: 'calc(var(--u) * 0.3)' }}>{str(x.label)}</p>
              </div>
            ))}
          </div>
        </R>
        <R on={shown(p, 2)} className={s.s15Caveat}>{str(v.caveat)}</R>
      </div>
    </Frame>
  );
}

export function S16(p: SlideProps) {
  const v = vis(p.slide);
  const stats = arr(v.stats);
  const e2 = p.facts.e2;
  return (
    <Frame p={p} surface="night" kind="measured" source>
      <div className={s.s16Left}>
        <Kicker slide={p.slide} />
        <Title size="s">{p.slide.title}</Title>
        <div className={s.lede}>{p.slide.body?.map((b) => <p key={b}>{b}</p>)}</div>
        <R on={shown(p, 1)} className={s.bigRow}>
          <p className={cx(s.numeral, s.big)} style={{ fontSize: 'calc(var(--u) * 7.4)' }}>{str(v.value)}</p>
          <p className={s.bigLabel}>{str(v.label)}</p>
        </R>
      </div>
      <div className={s.s16Runs}>
        <p className={cx(s.small, s.s16Cap)}>The {e2.planned} planned runs of E2, one ticket each</p>
        <div className={s.s16Tickets} role="img" aria-label={`${e2.planned} planned runs: ${e2.completed} completed, ${e2.failed} ended with error ${e2.code}.`}>
          {Array.from({ length: e2.planned }, (_, i) => {
            const ok = i < e2.completed;
            const state = ok ? (shown(p, 1) ? 'ok' : 'planned') : shown(p, 2) ? 'fail' : 'planned';
            return (
              <span key={i} className={s.s16Ticket} data-state={state}>
                <span>run {i + 1}</span>
                <b>{state === 'ok' ? 'answered' : state === 'fail' ? e2.code : ''}</b>
              </span>
            );
          })}
        </div>
        <R on={shown(p, 2)} className={cx(s.stats, s.stats2, s.s16Stats)}>
          {stats.map((x) => (
            <div key={str(x.label)} className={s.stat}>
              <p className={cx(s.numeral, s.statV)}>{str(x.value)}</p>
              <p className={s.tiny} style={{ marginTop: 'calc(var(--u) * 0.3)' }}>{str(x.label)}</p>
            </div>
          ))}
        </R>
        <R on={shown(p, 3)} className={s.s16Note}>
          <p className={s.small} style={{ color: 'var(--fg)' }}>Not an accuracy result: E2 is left out of every comparison.</p>
          <p className={s.tiny} style={{ marginTop: 'calc(var(--u) * 0.3)' }}>{str(v.caveat)}</p>
        </R>
      </div>
    </Frame>
  );
}

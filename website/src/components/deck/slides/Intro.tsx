import { Photo } from '@/components/Photo';
import type { DeckFacts } from '../facts';
import { arr, cx, fmtInt, Frame, Head, R, s, shown, str, Title, vis, type SlideProps } from '../parts';

type Obj = Record<string, unknown>;

/** Costco's income statement as printed in the report, with the answer row highlighted when `lit`. */
export function StatementSheet({ facts, lit }: { facts: DeckFacts; lit: boolean }) {
  const st = facts.statement;
  return (
    <div className={s.sheet}>
      <p className={s.sheetHead}>{st.heading}</p>
      <p className={s.sheetNote}>{st.note}</p>
      <table className={s.sheetTable}>
        <thead>
          <tr>
            <th scope="col"><span className="sr-only">Line</span></th>
            {st.columns.map((c) => <th key={c} scope="col">{c}</th>)}
          </tr>
        </thead>
        <tbody>
          {st.rows.map((r) =>
            r.length === 1 ? (
              <tr key={r[0]} data-group="">
                <td colSpan={4}>{r[0]}</td>
              </tr>
            ) : (
              <tr key={r[0]} data-hit={r[0] === st.target ? '' : undefined} data-on={r[0] === st.target ? lit : undefined}>
                {r.map((c, i) => <td key={i}>{c}</td>)}
              </tr>
            ),
          )}
        </tbody>
      </table>
      <p className={s.sheetLine}>{st.source}. Line {fmtInt(st.line)} of {fmtInt(st.totalLines)}.</p>
    </div>
  );
}

export function STitle(p: SlideProps) {
  const v = vis(p.slide);
  const answer = shown(p, 1);
  return (
    <Frame p={p} kind="illustration">
      <div className={cx(s.s1Sheet, s.glHide)}>
        <StatementSheet facts={p.facts} lit={answer} />
      </div>
      <div className={s.scrim} />
      <div className={s.layer}>
        <div className={s.left}>
          <p className={s.kicker}><b>{str(p.slide.kicker)}</b></p>
          <Title size="xl">{p.slide.title}</Title>
          <div className={s.lede}>{p.slide.body?.map((b) => <p key={b}>{b}</p>)}</div>
          <R on={shown(p, 0)} className={s.s1Card}>
            <p className={s.tiny}>A question we asked</p>
            <p className={s.s1Q}>&ldquo;{str(v.question)}&rdquo;</p>
          </R>
          <R on={answer} className={s.s1Answer}>
            <p className={s.numeral}>{str(v.answer)}</p>
            <p className={s.small} style={{ marginTop: 'calc(var(--u) * 0.5)' }}>Printed in {str(v.answer_source)}.</p>
          </R>
          <div className={cx(s.s1Team, s.tiny)}>
            <p className={s.soft}>{arr<string>(v.team).join(', ')}</p>
            <p>{[v.course, v.school, v.date].map(str).filter(Boolean).join('. ')}</p>
          </div>
        </div>
      </div>
    </Frame>
  );
}

const ORDER = ['total_revenue', 'net_sales', 'us_segment'];

export function SHard(p: SlideProps) {
  const v = vis(p.slide);
  const co = (v.costco ?? {}) as Obj;
  const nk = (v.nike ?? {}) as Obj;
  const cards = arr(co.cards);
  return (
    <Frame p={p}>
      <Head p={p} className={s.head} />
      <div className={s.hardCo}>
        <p className={s.label}>{str(co.title)}</p>
        {cards.map((c, i) => {
          const line = p.facts.plausible.find((x) => x.key === ORDER[i]);
          const good = c.tone === 'good';
          return (
            <R key={i} on={shown(p, i)} className={s.hardRow} tone={str(c.tone)}>
              <span className={cx(s.mark, good ? s.good : s.bad)} aria-hidden="true">{good ? '✓' : '✕'}</span>
              <span className={s.hardName}>
                <b>{str(c.title)}</b>
                <span className={s.tiny}><span className="sr-only">{good ? 'Right: ' : 'Wrong: '}</span>{arr<string>(c.lines).join('. ')}.</span>
              </span>
              <span className={s.hardFig}>
                <span className={s.numeral}>{line?.value ?? str(c.stat)}</span>
                <span className={cx(s.mono, s.tiny)}>{line ? `line ${fmtInt(line.n)}` : ''}</span>
              </span>
            </R>
          );
        })}
        <p className={s.tiny} style={{ marginTop: 'calc(var(--u) * 0.8)' }}>{str(v.note)} Line numbers: Costco&rsquo;s report as saved, {fmtInt(p.facts.statement.totalLines)} lines.</p>
      </div>
      <R on={shown(p, 3)} className={s.hardNk}>
        <p className={s.label}>{str(nk.title)}</p>
        <div className={s.hardAsk}>
          <span className={s.tiny}>The question asks for</span>
          <p><span className={cx(s.mark, s.bad)} aria-hidden="true">✕</span> <s>{str(nk.asked)}</s></p>
          <span className={s.tiny}>{str(nk.asked_note)}</span>
        </div>
        <span className={s.hardArrow} aria-hidden="true" />
        <div className={s.hardFound}>
          <span className={s.tiny}>The report has instead</span>
          <p><b>{str(nk.found)}</b><span className={s.numeral}>{str(nk.stat)}</span></p>
          <span className={s.small}>{str(nk.found_long)}</span>
          <span className={s.badge}>{str(nk.basis)}</span>
        </div>
        <p className={s.small} style={{ marginTop: 'calc(var(--u) * 1)' }}>{str(nk.good_answer)}</p>
      </R>
    </Frame>
  );
}

export function SData(p: SlideProps) {
  const v = vis(p.slide);
  const filings = arr(v.filings);
  const max = Math.max(...p.facts.filings.map((f) => f.tokens));
  const total = p.facts.statement.totalLines;
  const at = (p.facts.statement.line / total) * 100;
  const photos = [
    { name: 'warehouse-racking', alt: 'Tall warehouse racking stacked with boxes, standing in for Costco (not a Costco photo).' },
    { name: 'running-track', alt: 'Lanes of a running track, standing in for Nike (not a Nike photo).' },
  ];
  return (
    <Frame p={p} kind="measured">
      <Head p={p} className={s.dataHead} />
      <div className={s.dataCos}>
        {p.facts.filings.map((f, i) => {
          const d = filings[i] ?? {};
          const on = shown(p, i + 1);
          return (
            <R key={f.short} on={on} className={s.dataCo}>
              <div className={s.dataPhoto}>
                <Photo name={photos[i]!.name} alt={photos[i]!.alt} fill grade="warm" sizes="(max-width: 640px) 45vw, 400px" />
              </div>
              <p className={s.dataName}>{str(d.company) || f.company}</p>
              <p className={s.small}>{str(d.kind)}</p>
              <p className={s.tiny}>Year ended {str(d.fiscal_year_end)}. Filed {str(d.filed)}.</p>
              <div className={s.dataBar}><span style={{ transform: `scaleX(${on ? f.tokens / max : 0})` }} /></div>
              <p className={s.small}><span className={s.mono} style={{ color: 'var(--fg)' }}>{str(d.tokens)}</span> &middot; {fmtInt(f.lines)} lines</p>
            </R>
          );
        })}
      </div>
      <p className={cx(s.dataNote, s.tiny)}>{str(v.token_note)}</p>
      <div className={s.ruler}>
        <p className={s.tiny}>Costco&rsquo;s report, one hairline per line</p>
        <div className={s.rulerLines}>
          <span className={cx(s.rulerNeedle, s.rx)} data-on={shown(p, 3)} style={{ top: `${at}%` }} />
        </div>
        <R on={shown(p, 3)} className={s.rulerText} style={{ top: `calc(var(--u) * 2.4 + (100% - var(--u) * 2.4) * ${at / 100})` }}>
          <p className={cx(s.mono, s.signal)} style={{ fontSize: 'calc(var(--u) * 0.95)' }}>Line {fmtInt(p.facts.statement.line)} of {fmtInt(total)}</p>
          <p className={s.rulerHit}>{p.facts.statement.target} {p.facts.plausible.find((x) => x.key === 'total_revenue')?.value}</p>
          <p className={s.tiny} style={{ marginTop: 'calc(var(--u) * 0.3)' }}>{str(v.needle_label)}</p>
        </R>
      </div>
    </Frame>
  );
}

export function SQuestions(p: SlideProps) {
  const v = vis(p.slide);
  const rows = arr<string[]>(v.rows);
  const none = new Set(arr<string>(v.highlight_rows));
  const tm = (v.test_math ?? {}) as Obj;
  const groups: { name: string; prefix: string; step: number }[] = [
    { name: 'Costco', prefix: 'C', step: 0 },
    { name: 'Nike', prefix: 'N', step: 1 },
    { name: 'Both companies', prefix: 'X', step: 1 },
  ];
  const exps = ['E0', 'E1', 'E2', 'E3', 'E4'];
  return (
    <Frame p={p}>
      <div className={s.qLeft}>
        <Head p={p} size="s" />
        <R on={shown(p, 3)} className={s.qMath}>
          <p className={s.label}>{fmtInt(rows.length)} questions &rarr; {fmtInt(p.facts.plannedTotal)} {str(tm.label)}</p>
          <div className={s.qUnits} role="img" aria-label={exps.map((e) => `${e}: ${p.facts.planned[e] ?? 0} tests`).join(', ') + `. ${p.facts.plannedTotal} in total.`}>
            {exps.map((e) => (
              <div key={e} className={s.qUnitRow}>
                <span className={s.mono}>{e}</span>
                <span className={s.qUnitCells}>
                  {Array.from({ length: p.facts.planned[e] ?? 0 }, (_, k) => <span key={k} data-rep={Math.floor(k / rows.length)} />)}
                </span>
                <span className={cx(s.mono, s.tiny)}>{p.facts.planned[e] ?? 0}</span>
              </div>
            ))}
          </div>
          <p className={s.tiny}>Each square is one planned test. Shade changes with each repeat of the same 8 questions.</p>
        </R>
      </div>
      <div className={s.qList}>
        {groups.map((g) => {
          const list = rows.filter((r) => str(r[0]).startsWith(g.prefix));
          return (
            <R key={g.name} on={shown(p, g.step)} className={s.qGroup}>
              <p className={s.label}>{g.name}<span>{list.length} {list.length === 1 ? 'question' : 'questions'}</span></p>
              <ul>
                {list.map((r) => (
                  <li key={r[0]} className={s.qRow} data-none={shown(p, 2) && none.has(str(r[0]))}>
                    <span className={s.mono}>{r[0]}</span>
                    <span>{r[1]}</span>
                    <i>{r[2]}</i>
                  </li>
                ))}
              </ul>
            </R>
          );
        })}
      </div>
    </Frame>
  );
}


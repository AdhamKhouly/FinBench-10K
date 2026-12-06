import { Photo } from '@/components/Photo';
import type { DeckFacts } from '../facts';
import { arr, cx, fmtInt, Frame, Kicker, R, s, shown, str, Title, vis, type SlideProps } from '../parts';

/** Costco's income statement as printed in the filing, with the answer row lit when `lit`. */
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
            {st.columns.map((c) => <th key={c} scope="col">{c.replace(/^(\w+) (\d+), (\d+)$/, '$1 $2, $3')}</th>)}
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

export function S1(p: SlideProps) {
  const v = vis(p.slide);
  const answer = shown(p, 1);
  return (
    <Frame p={p} surface="night" kind="illustration">
      <div className={cx(s.s1Photo, s.glHide)}>
        <Photo name="desk-lamp-night" alt="" fill grade="low" sizes="(max-width: 640px) 100vw, 1200px" priority={p.live} />
      </div>
      <div className={cx(s.s1Sheet, s.glHide)}>
        <StatementSheet facts={p.facts} lit={answer} />
      </div>
      <div className={s.scrim} />
      <div className={s.layer}>
        <div className={s.left}>
          <p className={s.kicker}><b>{str(p.slide.kicker)}</b></p>
          <Title size="s">{p.slide.title}</Title>
          <R on={shown(p, 0)}>
            <p className={cx(s.title, s.titleXL, s.s1Q)}>{str(v.question)}</p>
          </R>
          <R on={answer} className={s.s1Answer}>
            <p className={s.numeral}>{str(v.answer)}</p>
            <p className={s.small} style={{ marginTop: 'calc(var(--u) * 0.6)', maxWidth: 'calc(var(--u) * 34)' }}>Printed in {str(v.answer_source)}.</p>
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

export function S2(p: SlideProps) {
  const v = vis(p.slide);
  const cards = arr(v.cards);
  return (
    <Frame p={p} surface="paper">
      <div className={s.s2Head}>
        <Kicker slide={p.slide} />
        <Title>{p.slide.title}</Title>
        <div className={s.lede}>{p.slide.body?.map((b) => <p key={b}>{b}</p>)}</div>
      </div>
      <p className={cx(s.s2Unit, s.tiny)} style={{ maxWidth: 'calc(var(--u) * 22)' }}>{str(v.note)}</p>
      <div className={s.s2Ledger}>
        {cards.map((c, i) => {
          const line = p.facts.plausible.find((x) => x.key === ORDER[i]);
          const good = c.tone === 'good';
          return (
            <R key={i} on={shown(p, i)} className={s.s2Row} tone={str(c.tone)}>
              <span className={s.s2Line}>Line {line ? fmtInt(line.n) : ''}</span>
              <span className={s.s2Label}>{str(c.title)}</span>
              <span className={cx(s.numeral, s.s2Fig)}>{line?.value}</span>
              <span className={s.s2Verdict}>
                <span className={cx(s.s2Mark, good ? s.good : s.bad)} aria-hidden="true">{good ? '✓' : '✕'}</span>
                <span>
                  <span className="sr-only">{good ? 'Right: ' : 'Wrong: '}</span>
                  {arr<string>(c.lines).join('. ')}.
                </span>
              </span>
            </R>
          );
        })}
      </div>
    </Frame>
  );
}

export function S3(p: SlideProps) {
  const v = vis(p.slide);
  const filings = arr(v.filings);
  const max = Math.max(...p.facts.filings.map((f) => f.tokens));
  const total = p.facts.statement.totalLines;
  const at = (p.facts.statement.line / total) * 100;
  return (
    <Frame p={p} surface="night" kind="measured" className={s.s3Slide}>
      <div className={s.s3Photo}>
        <Photo name="printed-accounts-1895" alt="A printed bank statement of accounts from a newspaper of 1895: columns of assets and liabilities." fill grade="low" sizes="(max-width: 640px) 50vw, 480px" />
        <p className={cx(s.s3Cap, s.tiny)} style={{ color: '#cfc8ba' }}>A statement of accounts printed in 1895. The 10-K is its modern, much longer descendant.</p>
      </div>
      <div className={s.s3Text}>
        <Kicker slide={p.slide} />
        <Title>{p.slide.title}</Title>
        <R on={shown(p, 0)} className={s.lede}>{p.slide.body?.map((b) => <p key={b}>{b}</p>)}</R>
        <div className={s.s3Filings}>
          {p.facts.filings.map((f, i) => {
            const d = filings[i] ?? {};
            const on = shown(p, i + 1);
            return (
              <R key={f.short} on={on}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 'calc(var(--u) * 1)' }}>
                  <span style={{ fontFamily: 'var(--font-display)', fontSize: 'calc(var(--u) * 1.8)' }}>{str(d.company) || f.company}</span>
                  <span className={cx(s.mono, s.small)}>{str(d.tokens)}</span>
                </div>
                <div className={s.s3Bar}><span style={{ transform: `scaleX(${on ? f.tokens / max : 0})` }} /></div>
                <p className={s.tiny} style={{ marginTop: 'calc(var(--u) * 0.4)' }}>Year ended {str(d.fiscal_year_end)}. {fmtInt(f.lines)} lines of text, {str(d.characters)}.</p>
              </R>
            );
          })}
        </div>
      </div>
      <div className={s.s3Ruler} aria-hidden={!shown(p, 3)}>
        <p className={s.tiny}>Costco&rsquo;s filing, one hairline per line</p>
        <div className={s.s3Lines}>
          <span className={cx(s.s3Needle, s.rx)} data-on={shown(p, 3)} style={{ top: `${at}%` }} />
        </div>
        <R on={shown(p, 3)} className={s.s3NeedleText} style={{ top: `calc(var(--u) * 2.4 + (100% - var(--u) * 2.4) * ${at / 100})` }}>
          <p className={cx(s.mono, s.signal)} style={{ fontSize: 'calc(var(--u) * 1)' }}>Line {fmtInt(p.facts.statement.line)} of {fmtInt(total)}</p>
          <p style={{ fontFamily: 'var(--font-display)', fontSize: 'calc(var(--u) * 1.5)', lineHeight: 1.15, marginTop: 'calc(var(--u) * 0.3)' }}>{p.facts.statement.target} {p.facts.plausible.find((x) => x.key === 'total_revenue')?.value}</p>
          <p className={s.tiny} style={{ marginTop: 'calc(var(--u) * 0.3)' }}>{str(v.needle_label)}</p>
        </R>
      </div>
    </Frame>
  );
}

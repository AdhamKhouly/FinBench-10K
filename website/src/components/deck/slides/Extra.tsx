/* The trade-off slide and the backup (appendix) compositions: plain tables and the n8n screenshots.
 * Every value comes from deck.json, which build_deck.py checks against results/final/metrics.json. */
import { arr, cx, Frame, Head, R, s, shown, str, vis, type SlideProps } from '../parts';

/** Three experiments side by side: accuracy, tokens and cost, with the lesson underneath. */
export function STradeoff(p: SlideProps) {
  const v = vis(p.slide);
  const cards = arr(v.cards);
  return (
    <Frame p={p} kind="measured" source>
      <Head p={p} className={s.head} lede={false} />
      <div className={s.trade} data-testid="trade-off">
        {cards.map((c, i) => (
          <R key={str(c.id)} on={shown(p, i)} className={s.tradeCard} tone={str(c.tone)}>
            <p className={s.mono}>{str(c.id)}</p>
            <b>{str(c.title)}</b>
            <p className={cx(s.numeral, s.tradeBig)}>{str(c.accuracy)}</p>
            <p className={s.tiny}>correct</p>
            <dl>
              <div><dt>Input tokens per test</dt><dd className={s.mono}>{str(c.tokens)}</dd></div>
              <div><dt>Estimated cost per test</dt><dd className={s.mono}>{str(c.cost)}</dd></div>
            </dl>
            <p className={s.small}>{str(c.verdict)}</p>
          </R>
        ))}
      </div>
      <R on={shown(p, 3)} className={s.tradeLesson}>
        <p>{p.slide.body?.[0]}</p>
        <p className={s.tiny}>{str(v.note)}</p>
      </R>
    </Frame>
  );
}

/** Backup slides: a table of settings, questions or definitions. */
export function STable(p: SlideProps) {
  const v = vis(p.slide);
  const cols = arr<string>(v.columns);
  const rows = arr<string[]>(v.rows);
  return (
    <Frame p={p}>
      <Head p={p} className={s.head} size="s" lede={false} />
      <div className={s.apxBody} tabIndex={0} role="region" aria-label={p.slide.title}>
        <table className={s.apxTable} data-rows={rows.length}>
          <thead><tr>{cols.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>{r.map((cell, j) => (j === 0 ? <th key={j} scope="row">{cell}</th> : <td key={j}>{cell}</td>))}</tr>
            ))}
          </tbody>
        </table>
        {str(v.note) ? <p className={s.tiny} style={{ marginTop: 'calc(var(--u) * 1)' }}>{str(v.note)}</p> : null}
      </div>
    </Frame>
  );
}

/** Backup: real screenshots of the three workflows in our n8n editor. */
export function SScreenshots(p: SlideProps) {
  const v = vis(p.slide);
  const images = arr(v.images);
  return (
    <Frame p={p}>
      <Head p={p} className={s.head} size="s" lede={false} />
      <div className={s.apxBody}>
        {images.map((im) => (
          <figure key={str(im.web)} className={s.shot}>
            <figcaption className={s.label}>{str(im.label)}</figcaption>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={str(im.web)} alt={`Screenshot of our n8n editor: ${str(im.label)}`} loading="lazy" decoding="async" />
          </figure>
        ))}
      </div>
    </Frame>
  );
}

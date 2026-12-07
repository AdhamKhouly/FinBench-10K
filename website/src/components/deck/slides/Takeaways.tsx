import { arr, cx, Frame, Head, Kicker, R, s, shown, str, Title, vis, type SlideProps } from '../parts';

export function SLearned(p: SlideProps) {
  const v = vis(p.slide);
  const items = arr(v.items);
  return (
    <Frame p={p}>
      <Head p={p} className={s.head} lede={false} />
      <ol className={s.learn}>
        {items.map((it, i) => (
          <R key={i} as="li" on={shown(p, i)}>
            <span className={s.mono}>{String(i + 1).padStart(2, '0')}</span>
            <span>
              <b>{str(it.text)}</b>
              <span className={s.small}>{str(it.evidence)}</span>
            </span>
          </R>
        ))}
      </ol>
    </Frame>
  );
}

export function SLimits(p: SlideProps) {
  const v = vis(p.slide);
  const groups = arr(v.groups);
  return (
    <Frame p={p}>
      <Head p={p} className={s.head} lede={false} />
      <div className={s.s17Cols}>
        {groups.map((g, i) => (
          <R key={i} on={shown(p, i)} className={cx(s.s17Col, i === 1 && s.s17Next)}>
            <h3>{str(g.title)}</h3>
            <ul>
              {arr<string>(g.items).map((t) => <li key={t}>{t}</li>)}
            </ul>
          </R>
        ))}
      </div>
    </Frame>
  );
}

export function SConclusion(p: SlideProps) {
  const v = vis(p.slide);
  const items = arr<string>(v.items);
  return (
    <Frame p={p}>
      <div className={s.s18Body}>
        <Kicker slide={p.slide} />
        <Title size="xl" className={s.s18Title}>{p.slide.title}</Title>
        <div className={s.s18Thanks}>
          <p>{str(v.closing)}</p>
          <p className={s.tiny} style={{ marginTop: 'calc(var(--u) * 0.6)' }}>{arr<string>(v.team).join(', ')}</p>
        </div>
      </div>
      <ol className={s.s18Recs}>
        {items.map((t, i) => (
          <R key={t} as="li" on={shown(p, i)}>
            <span>{String(i + 1).padStart(2, '0')}</span>
            <span>{t}</span>
          </R>
        ))}
      </ol>
    </Frame>
  );
}

import { Photo } from '@/components/Photo';
import { arr, cx, Frame, Kicker, R, s, shown, str, Title, vis, type SlideProps } from '../parts';

export function S17(p: SlideProps) {
  const v = vis(p.slide);
  const groups = arr(v.groups);
  return (
    <Frame p={p} surface="paper" className={s.s17Slide}>
      <div className={s.s17Photo}>
        <Photo name="account-book-1766" alt="A handwritten account book from 1766, columns of pounds, shillings and pence." fill grade="warm" sizes="(max-width: 640px) 1px, 300px" />
        <p className={s.credit} style={{ left: 0, bottom: 0, right: 0 }}>Wellcome Collection, CC BY 4.0</p>
      </div>
      <div className={s.s17Body}>
        <Kicker slide={p.slide} />
        <Title>{p.slide.title}</Title>
        <div className={s.s17Cols}>
          {groups.map((g, i) => (
            <R key={i} on={shown(p, i)} className={cx(s.s17Col, i === 1 && s.s17Lim)}>
              <h3>{str(g.title)}</h3>
              <ul>
                {arr<string>(g.items).map((t) => <li key={t}>{t}</li>)}
              </ul>
            </R>
          ))}
        </div>
      </div>
    </Frame>
  );
}

export function S18(p: SlideProps) {
  const v = vis(p.slide);
  const items = arr<string>(v.items);
  return (
    <Frame p={p} surface="night">
      <div className={s.s18Photo}>
        <Photo name="library-hall-night" alt="" fill grade="low" sizes="(max-width: 640px) 100vw, 1200px" />
      </div>
      <div className={s.s18Shade} />
      <div className={s.s18Body}>
        <Kicker slide={p.slide} />
        <Title size="xl" className={s.s18Title}>{p.slide.title}</Title>
        <div className={s.s18Thanks}>
          <p>{str(v.closing)}</p>
          <p className={s.tiny} style={{ marginTop: 'calc(var(--u) * 0.6)', fontFamily: 'var(--font-sans)' }}>{arr<string>(v.team).join(', ')}</p>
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

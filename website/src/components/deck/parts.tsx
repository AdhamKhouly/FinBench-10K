import type { CSSProperties, ReactNode } from 'react';
import type { DeckSlide } from '@/lib/types';
import type { DeckFacts } from './facts';
import s from './deck.module.css';

export { s };

/** What every slide composition receives. `step` is how many of the slide's reveal steps are shown. */
export interface SlideProps {
  slide: DeckSlide;
  facts: DeckFacts;
  step: number;
  total: number;
  count: number;
  /** True on the main stage (interactive); false in thumbnails and the presenter preview. */
  live: boolean;
  sourceLine?: string;
}

export const cx = (...c: (string | false | null | undefined)[]): string => c.filter(Boolean).join(' ');
/** Is reveal step k (0-based) shown? */
export const shown = (p: Pick<SlideProps, 'step' | 'total'>, k: number): boolean => p.total <= 0 || p.step >= p.total || p.step > k;

export const fmtInt = (v: number): string => new Intl.NumberFormat('en-US').format(Math.round(v));
export const fmtPct = (v: number, d = 1): string => {
  const x = v * 100;
  return `${Number.isInteger(Math.round(x * 10) / 10) ? Math.round(x) : x.toFixed(d)}%`;
};
export const fmtUsd = (v: number): string => `$${v.toFixed(4)}`;
export const fmtSec = (v: number): string => `${v.toFixed(1)} s`;

type Obj = Record<string, unknown>;
export const vis = (slide: DeckSlide): Obj => (slide.visual ?? {}) as Obj;
export const arr = <T = Obj,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
export const str = (v: unknown): string => (typeof v === 'string' || typeof v === 'number' ? String(v) : '');

/** A part of the slide that appears at reveal step k: it moves up out of a clip, it never fades. */
export function R({ on, children, className, style, x = false, as: Tag = 'div', tone }: { on: boolean; children: ReactNode; className?: string; style?: CSSProperties; x?: boolean; as?: 'div' | 'li' | 'p' | 'span'; tone?: string }) {
  return (
    <Tag className={cx(x ? s.rx : s.r, className)} data-on={on} data-tone={tone} style={style}>
      {children}
    </Tag>
  );
}

export function Chip({ kind }: { kind: 'measured' | 'illustration' }) {
  return <span className={cx(s.chip, kind === 'illustration' && s.chipIll)}>{kind === 'measured' ? 'Measured' : 'Illustration'}</span>;
}

/** The slide's own heading. Rendered as a heading for assistive technology (level 2: the page has the h1). */
export function Title({ children, size, className }: { children: ReactNode; size?: 'xl' | 's'; className?: string }) {
  return (
    <p role="heading" aria-level={2} className={cx(s.title, size === 'xl' && s.titleXL, size === 's' && s.titleS, className)}>
      {children}
    </p>
  );
}

export function Kicker({ slide }: { slide: DeckSlide }) {
  const k = slide.kicker ?? '';
  const m = /^([^·]+?)\s*·\s*(.*)$/.exec(k);
  return (
    <p className={s.kicker}>
      <b>{String(slide.n).padStart(2, '0')}</b>
      <span aria-hidden="true"> / </span>
      {m ? <><b>{m[1]}</b><span aria-hidden="true"> · </span><span className="sr-only">: </span>{m[2]}</> : k}
    </p>
  );
}

/** Dark slides: the opening, the two slides over the 3D scene, and the close. Everything else is light. */
const NIGHT = new Set(['can-ai-answer', 'how-rag-works', 'how-we-built-it', 'conclusion']);
export const surfaceFor = (id: string): 'night' | 'paper' => (NIGHT.has(id) ? 'night' : 'paper');

/** Kicker, title and lede: the top of most slides. */
export function Head({ p, size, lede = true, className, style }: { p: SlideProps; size?: 'xl' | 's'; lede?: boolean; className?: string; style?: CSSProperties }) {
  return (
    <div className={className} style={style}>
      <Kicker slide={p.slide} />
      <Title size={size}>{p.slide.title}</Title>
      {lede && p.slide.body?.length ? <div className={s.lede}>{p.slide.body.map((b) => <p key={b}>{b}</p>)}</div> : null}
    </div>
  );
}

/** The slide root: surface, footer with provenance and page number. */
export function Frame({ p, kind, source, className, children }: { p: SlideProps; kind?: 'measured' | 'illustration'; source?: boolean; className?: string; children: ReactNode }) {
  const surface = surfaceFor(p.slide.id);
  return (
    <div className={cx('slide', surface, s.slide, p.live && s.main, className)} data-slide-id={p.slide.id} data-surface={surface} data-visual={p.slide.visual?.type}>
      {children}
      <div className={s.foot}>
        {kind ? <Chip kind={kind} /> : null}
        <span className={s.src}>{source ? p.sourceLine : ''}</span>
        <span className={s.page}>{p.slide.n} / {p.count}</span>
      </div>
    </div>
  );
}

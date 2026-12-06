'use client';

import { type CSSProperties, type ElementType, type ReactNode, useEffect, useRef } from 'react';

/** Reveal on scroll. The server renders the content in place, so it is there without JavaScript and for
 *  anything already on screen. Content below the fold is tucked away after hydration and released when it
 *  scrolls in. Transform and clip only (see .reveal in globals.css); nothing happens with reduced motion. */
export function Reveal({ as: Tag = 'div', delay = 0, className = '', children, ...rest }: { as?: ElementType; delay?: number; className?: string; children: ReactNode } & Record<string, unknown>) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (el.getBoundingClientRect().top < window.innerHeight * 0.95) return;
    el.dataset.in = 'false';
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e?.isIntersecting) return;
        el.dataset.in = 'true';
        io.disconnect();
      },
      { rootMargin: '0px 0px -8% 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <Tag ref={ref} className={`reveal ${className}`} style={delay ? ({ '--reveal-delay': `${delay}ms` } as CSSProperties) : undefined} {...rest}>
      {children}
    </Tag>
  );
}

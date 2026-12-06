'use client';

import { type ReactNode, useEffect, useRef, useState } from 'react';

/** A wide table from the filing in its own bounded scroll box, so the page itself never moves sideways.
 *  When the table is wider than its box, a line above it says so and the right edge fades; the box is
 *  focusable, so it can be scrolled with the arrow keys. */
export function TableScroll({ cols, label, children }: { cols: number; label: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<{ over: boolean; end: boolean }>({ over: false, end: false });
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const check = () => setState({ over: el.scrollWidth > el.clientWidth + 2, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 2 });
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    el.addEventListener('scroll', check, { passive: true });
    return () => {
      ro.disconnect();
      el.removeEventListener('scroll', check);
    };
  }, []);
  return (
    <div className="table-scroll" data-over={state.over} data-end={state.end}>
      <p className="table-scroll-cue fig" aria-hidden={!state.over}>
        {cols} columns: scroll the table sideways <span aria-hidden="true">&rarr;</span>
      </p>
      <div ref={box} className="table-scroll-box" tabIndex={state.over ? 0 : -1} role="region" aria-label={`${label}, wide table`}>
        {children}
      </div>
    </div>
  );
}

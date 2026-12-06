'use client';

/* Count-up for a figure that is already printed. Adapted from Magic UI "Number Ticker"
 * (MIT License, Copyright (c) Magic UI, https://magicui.design/docs/components/number-ticker).
 * Changes: the server-rendered text is the final, formatted figure, so it is what shows without
 * JavaScript, before the element is seen and with reduced motion; the count runs through React state
 * instead of writing to the DOM; it eases instead of springing, and it ends on the exact string it
 * was given. When the figure changes (a dashboard filter), it counts from the old value to the new. */

import { animate, useInView } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { useReducedMotionPref } from '@/lib/hooks';

const NUMBER = /-?\d[\d,]*(?:\.\d+)?/;

interface Parsed { before: string; after: string; value: number; decimals: number; grouped: boolean }

function parse(text: string): Parsed | null {
  const m = NUMBER.exec(text);
  if (!m) return null;
  const raw = m[0];
  const value = Number(raw.replace(/,/g, ''));
  if (!Number.isFinite(value)) return null;
  return {
    before: text.slice(0, m.index),
    after: text.slice(m.index + raw.length),
    value,
    decimals: raw.includes('.') ? raw.length - raw.indexOf('.') - 1 : 0,
    grouped: raw.includes(','),
  };
}

function render(p: Parsed, v: number): string {
  const s = p.grouped ? v.toLocaleString('en-US', { minimumFractionDigits: p.decimals, maximumFractionDigits: p.decimals }) : v.toFixed(p.decimals);
  return `${p.before}${s}${p.after}`;
}

/** `text` is the finished figure, formatted by the caller from the synced data (for example "83.3%"). */
export function Ticker({ text, className, duration = 1.1 }: { text: string; className?: string; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const seen = useInView(ref, { once: true, margin: '0px 0px -8% 0px' });
  const reduced = useReducedMotionPref();
  const [shown, setShown] = useState<string | null>(null);
  /** The number currently on screen; null until the first count starts. */
  const at = useRef<number | null>(null);

  useEffect(() => {
    const p = parse(text);
    if (!p || !seen) return;
    if (reduced) {
      at.current = p.value;
      return;
    }
    const from = at.current ?? 0;
    if (from === p.value) return;
    const controls = animate(from, p.value, {
      duration: at.current == null ? duration : 0.5,
      ease: [0.2, 0.7, 0.2, 1],
      onUpdate: (v) => {
        at.current = v;
        setShown(render(p, v));
      },
      onComplete: () => setShown(null),
    });
    return () => {
      controls.stop();
      setShown(null);
    };
  }, [text, seen, reduced, duration]);

  return (
    <span ref={ref} className={className} data-ticker={shown == null ? 'rest' : 'counting'}>
      {shown ?? text}
    </span>
  );
}

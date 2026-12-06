'use client';

/* Pointer-following light on a card. Adapted from Magic UI "Magic Card" (MIT License, Copyright (c) Magic UI,
 * https://magicui.design/docs/components/magic-card). Changes: the pointer position is written to two CSS
 * variables and the light is one CSS gradient (.spot in globals.css), so there is no Motion value, no extra
 * element and no work on touch devices. */

import type { ElementType, PointerEvent, ReactNode } from 'react';

export function Spotlight({ as: Tag = 'div', className = '', children, ...rest }: { as?: ElementType; className?: string; children: ReactNode } & Record<string, unknown>) {
  const move = (e: PointerEvent<HTMLElement>) => {
    if (e.pointerType !== 'mouse') return;
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${e.clientX - r.left}px`);
    el.style.setProperty('--my', `${e.clientY - r.top}px`);
  };
  return (
    <Tag className={`spot ${className}`} onPointerMove={move} {...rest}>
      {children}
    </Tag>
  );
}

'use client';
// An inline technical term with a plain-English explanation. Hover, focus or tap shows it; Escape or a
// second tap hides it. The explanation is also linked with aria-describedby, so screen readers read it.
//
//   <Term k="rag">RAG</Term>              explanation from src/lib/glossary.ts
//   <Term tip="Custom text">word</Term>   one-off explanation
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { GLOSSARY, type GlossaryKey } from '@/lib/glossary';

export function Term({ k, tip, children }: { k?: GlossaryKey; tip?: string; children: ReactNode }) {
  const text = tip ?? (k ? GLOSSARY[k] : '');
  const id = useId();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  const tipRef = useRef<HTMLSpanElement>(null);

  // Keep the tip inside the viewport: measure it when it opens and nudge it sideways if needed.
  // While closed it is display:none, so it never widens the page.
  useLayoutEffect(() => {
    const el = tipRef.current;
    if (!el) return;
    el.style.marginLeft = '0px';
    if (!open) return;
    const r = el.getBoundingClientRect();
    const pad = 8;
    if (r.left < pad) el.style.marginLeft = `${pad - r.left}px`;
    else if (r.right > window.innerWidth - pad) el.style.marginLeft = `${window.innerWidth - pad - r.right}px`;
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    const onDown = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('pointerdown', onDown); };
  }, [open]);

  if (!text) return <>{children}</>;
  return (
    <span ref={ref} className="term relative inline" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button
        type="button"
        className="term-trigger cursor-help whitespace-nowrap rounded-[2px] border-b border-dotted border-current font-[inherit] text-inherit underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2"
        aria-describedby={id}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        data-term={k ?? 'custom'}
      >
        {children}
      </button>
      <span
        id={id}
        ref={tipRef}
        role="tooltip"
        className={`term-tip absolute bottom-[calc(100%+0.5rem)] left-1/2 z-50 w-[min(18rem,80vw)] -translate-x-1/2 rounded-[4px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 py-2 text-left text-[0.85rem] font-normal normal-case leading-snug tracking-normal text-[var(--fg)] shadow-lg ${open ? 'visible opacity-100' : 'invisible hidden opacity-0'} transition-opacity duration-150`}
      >
        {text}
      </span>
    </span>
  );
}

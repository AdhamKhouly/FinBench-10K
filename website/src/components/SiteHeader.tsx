'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ROUTES } from '@/lib/site';

/** The folded-corner page with one amber line: the filing and the row the model has to find. */
export function Mark({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={(size * 26) / 22} viewBox="0 0 22 26" aria-hidden="true">
      <path d="M1 1h14l6 6v18H1z" fill="#ffffff" />
      <path d="M15 1v6h6" fill="none" stroke="#0b0f14" strokeWidth="1.2" />
      <path d="M5 12h12M5 20h7" stroke="#0e1621" strokeOpacity="0.45" strokeWidth="1.4" />
      <path d="M4 16h14" stroke="#f5b83d" strokeWidth="3.2" />
    </svg>
  );
}

export function SiteHeader() {
  const pathname = usePathname() ?? '/';
  const [open, setOpen] = useState(false);
  const isActive = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href));

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <header className="night sticky top-0 z-50 border-b border-rule bg-night/92 backdrop-blur-md">
      <div className="wrap flex h-14 items-center justify-between gap-6">
        <Link href="/" className="flex items-center gap-3 rounded-sm" aria-label="FinBench-10K home" onClick={() => setOpen(false)}>
          <Mark />
          <span className="font-display text-[1.28rem] leading-none tracking-[-0.02em]">
            FinBench<span className="text-muted">-10K</span>
          </span>
        </Link>

        <nav aria-label="Primary" className="hidden lg:block">
          <ul className="flex items-center gap-4 xl:gap-7">
            {ROUTES.map((r) => (
              <li key={r.href}>
                <Link
                  href={r.href}
                  aria-current={isActive(r.href) ? 'page' : undefined}
                  className="relative block py-4 text-[0.86rem] text-soft transition-colors after:absolute after:inset-x-0 after:bottom-[-1px] after:h-[2px] after:origin-left after:scale-x-0 after:bg-amber after:transition-transform after:duration-300 hover:text-fg hover:after:scale-x-100 aria-[current=page]:text-fg aria-[current=page]:after:scale-x-100"
                >
                  {r.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <button type="button" className="btn min-w-[5.5rem] lg:hidden" aria-expanded={open} aria-controls="mobile-nav" onClick={() => setOpen((v) => !v)}>
          {open ? 'Close' : 'Menu'}
        </button>
      </div>

      {open ? (
        <nav id="mobile-nav" aria-label="Primary, mobile" className="night absolute inset-x-0 top-full h-[calc(100dvh-3.5rem)] overflow-y-auto border-t border-rule lg:hidden">
          <ul className="wrap py-4">
            {ROUTES.map((r, i) => (
              <li key={r.href} className="border-b border-rule">
                <Link
                  href={r.href}
                  onClick={() => setOpen(false)}
                  aria-current={isActive(r.href) ? 'page' : undefined}
                  className="flex items-baseline gap-4 py-4 font-display text-[2rem] leading-none tracking-[-0.02em] text-soft aria-[current=page]:text-fg"
                >
                  <span className="fig w-6 text-xs text-muted" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                  {r.label}
                  {isActive(r.href) ? <span aria-hidden="true" className="ml-auto h-[3px] w-8 self-center bg-amber" /> : null}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
    </header>
  );
}

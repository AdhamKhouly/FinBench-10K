'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Icon } from '@/components/icons';
import { ROUTES } from '@/lib/site';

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
    <header className="sticky top-0 z-50 border-b border-rule bg-ink/90 backdrop-blur-md">
      <div className="wrap flex h-14 items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-2.5 rounded-sm" aria-label="FinBench-10K home" onClick={() => setOpen(false)}>
          <svg width="22" height="26" viewBox="0 0 22 26" aria-hidden="true">
            <path d="M1 1h14l6 6v18H1z" fill="#eef2ea" />
            <path d="M15 1v6h6" fill="none" stroke="#0b1215" strokeWidth="1.2" />
            <path d="M5 12h12M5 16h12M5 20h7" stroke="#1c6e56" strokeWidth="1.6" />
          </svg>
          <span className="font-display text-[1.2rem] leading-none tracking-tight">
            FinBench<span className="fig text-[0.95rem] text-ledger">-10K</span>
          </span>
        </Link>

        <nav aria-label="Primary" className="hidden md:block">
          <ul className="flex items-center gap-1">
            {ROUTES.map((r) => (
              <li key={r.href}>
                <Link
                  href={r.href}
                  aria-current={isActive(r.href) ? 'page' : undefined}
                  className="rounded-sm px-3 py-2 text-[0.9rem] text-soft transition-colors hover:text-paper aria-[current=page]:text-ledger"
                >
                  {r.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <button
          type="button"
          className="btn md:hidden"
          aria-expanded={open}
          aria-controls="mobile-nav"
          onClick={() => setOpen((v) => !v)}
        >
          <Icon name={open ? 'x' : 'menu'} size={18} />
          {open ? 'Close' : 'Menu'}
        </button>
      </div>

      {open ? (
        <nav id="mobile-nav" aria-label="Primary, mobile" className="border-t border-rule bg-ink md:hidden">
          <ul className="wrap grid gap-1 py-3">
            {ROUTES.map((r) => (
              <li key={r.href}>
                <Link
                  href={r.href}
                  onClick={() => setOpen(false)}
                  aria-current={isActive(r.href) ? 'page' : undefined}
                  className="block rounded-sm px-2 py-3 text-lg text-soft aria-[current=page]:text-ledger"
                >
                  {r.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
    </header>
  );
}

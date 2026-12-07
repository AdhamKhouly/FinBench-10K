// An expandable panel for secondary detail (advanced metrics, implementation details, definitions), so a
// first-time visitor sees the main point and a curious reader can still open everything. Native <details>:
// keyboard and screen-reader support come for free, and it works without JavaScript.
import type { ReactNode } from 'react';
import { Icon } from '@/components/icons';

export function Advanced({ title, hint, children, open = false, id, className = '' }: {
  title: ReactNode; hint?: ReactNode; children: ReactNode; open?: boolean; id?: string; className?: string;
}) {
  return (
    <details id={id} open={open} className={`advanced group border-y border-[var(--line)] ${className}`}>
      <summary className="flex cursor-pointer list-none items-center gap-3 py-4 [&::-webkit-details-marker]:hidden">
        <Icon name="chevron-right" size={18} className="shrink-0 transition-transform duration-200 group-open:rotate-90" />
        <span className="font-medium">{title}</span>
        {hint ? <span className="small ml-auto hidden text-right sm:inline">{hint}</span> : null}
      </summary>
      <div className="pb-6 pt-1">{children}</div>
    </details>
  );
}

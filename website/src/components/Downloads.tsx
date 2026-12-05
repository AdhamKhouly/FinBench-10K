import { downloads } from '@/lib/data';
import { bytes } from '@/lib/format';

/** Download links for the files that existed when the site was built. */
export function Downloads({ compact = false }: { compact?: boolean }) {
  if (!downloads.length) return <p className="text-sm text-muted">The slide and report files were not available when this site was built.</p>;
  return (
    <ul className={compact ? 'flex flex-wrap gap-2' : 'grid gap-3 sm:grid-cols-2'} data-testid="downloads">
      {downloads.map((d) => (
        <li key={d.key}>
          <a href={d.href} download className={compact ? 'btn !min-h-10 text-sm' : 'panel flex items-center justify-between gap-4 px-4 py-3 transition-colors hover:border-ledger'}>
            <span>{d.label}</span>
            <span className="fig text-xs text-muted">{bytes(d.bytes)}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

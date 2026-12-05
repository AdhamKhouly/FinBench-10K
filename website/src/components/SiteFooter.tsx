import Link from 'next/link';
import { metrics } from '@/lib/data';
import { REPO_URL, ROUTES } from '@/lib/site';

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-rule bg-ink-2">
      <div className="wrap grid gap-8 py-10 text-sm text-muted md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <p className="font-display text-xl text-paper">FinBench-10K</p>
          <p className="mt-2 max-w-sm">
            A graduate course project. {metrics.counts.questions} questions, {metrics.counts.companies} filings, {metrics.counts.planned_runs} planned
            runs. Scores are provisional until the answer key has human sign-off.
          </p>
        </div>
        <nav aria-label="Footer">
          <ul className="grid grid-cols-2 gap-x-4 gap-y-2">
            {ROUTES.map((r) => (
              <li key={r.href}>
                <Link href={r.href} className="hover:text-paper">
                  {r.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="space-y-2">
          <p>
            <a className="link" href={REPO_URL} rel="noopener noreferrer">
              Source code and data on GitHub
            </a>
          </p>
          <p>Filings: SEC EDGAR, public documents.</p>
          <p>
            Every figure on this site is read from <span className="fig text-soft">results/final/metrics.json</span>.
          </p>
        </div>
      </div>
    </footer>
  );
}

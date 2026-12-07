import Link from 'next/link';
import { metrics } from '@/lib/data';
import { REPO_URL, ROUTES } from '@/lib/site';

export function SiteFooter() {
  return (
    <footer className="night border-t border-rule">
      <div className="wrap grid-12 gap-y-10 py-14 text-sm text-muted">
        <div className="md:col-span-6">
          <p className="display-m text-fg">FinBench-10K</p>
          <p className="mt-4 max-w-sm">
            A graduate student project for BA808 Generative AI for Business Analytics, Boston University, Fall 2026: Adham Elkhouly, Ashwin
            Pillanda Ravindra, Sanjay Kumar and Xiaoquan Dai.
          </p>
          <p className="mt-3 max-w-sm">
            {metrics.counts.questions} questions, {metrics.counts.companies} annual reports, {metrics.counts.planned_runs} planned tests. Results are
            provisional until a second person has checked the answer key.
          </p>
        </div>
        <nav aria-label="Footer" className="md:col-span-3">
          <ul className="grid gap-y-1">
            {ROUTES.map((r) => (
              <li key={r.href}>
                <Link href={r.href} className="inline-block py-1 text-soft hover:text-fg">
                  {r.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="space-y-2 md:col-span-3">
          <p>
            <a className="link" href={REPO_URL} rel="noopener noreferrer">
              Source code and data on GitHub
            </a>
          </p>
          <p>Annual reports: SEC EDGAR, public documents.</p>
          <p>
            Every figure on this site is read from <span className="fig text-soft">results/final/metrics.json</span>.
          </p>
        </div>
      </div>
    </footer>
  );
}

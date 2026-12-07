const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
/** Set NEXT_PUBLIC_SITE_URL at deploy time. On Vercel the production URL is picked up automatically. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || (vercel ? `https://${vercel}` : 'http://localhost:4173')).replace(/\/$/, '');
export const SITE_NAME = 'FinBench-10K';
export const SITE_TAGLINE = 'Can AI reliably answer financial questions?';
export const REPO_URL = 'https://github.com/AdhamKhouly/FinBench-10K';
export const ROUTES = [
  { href: '/', label: 'Overview' },
  { href: '/learn', label: 'Learn the Project' },
  { href: '/filings', label: 'Our Data' },
  { href: '/experiments', label: 'Experiments' },
  { href: '/results', label: 'Results' },
  { href: '/methodology', label: 'How It Works' },
  { href: '/presentation', label: 'Presentation' },
  { href: '/resources', label: 'Project Files' },
] as const;

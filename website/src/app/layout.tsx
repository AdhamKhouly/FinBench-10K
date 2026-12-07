import type { Metadata, Viewport } from 'next';
import { IBM_Plex_Mono, Instrument_Sans } from 'next/font/google';
import { ChatWidget } from '@/components/chat/ChatWidget';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';
import { metrics } from '@/lib/data';
import { pct } from '@/lib/format';
import { SITE_NAME, SITE_TAGLINE, SITE_URL } from '@/lib/site';
import './globals.css';

// Self-hosted at build time by next/font. Families and licences: ASSETS.md.
const sans = Instrument_Sans({ subsets: ['latin'], variable: '--font-instrument', display: 'swap' });
const mono = IBM_Plex_Mono({ subsets: ['latin'], variable: '--font-plex-mono', display: 'swap', weight: ['400', '500'], preload: false });

const b = metrics.by_experiment;
const right = (e: keyof typeof b) => `${b[e].n_correct} of ${b[e].n_completed} (${pct(b[e].accuracy)})`;
const description = `A graduate student project (BA808, Boston University) testing how accurately Gemini answers ${metrics.counts.questions} questions from Costco's and Nike's fiscal 2026 Form 10-K annual reports. Correct answers: without the report ${right('E0')}, entire report ${right('E1')}, automatically selected sections (RAG) ${right('E3')}, manually selected section ${right('E4')}. Results are provisional.`;

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${SITE_NAME}: ${SITE_TAGLINE}`, template: `%s | ${SITE_NAME}` },
  description,
  applicationName: SITE_NAME,
  openGraph: { type: 'website', siteName: SITE_NAME, title: `${SITE_NAME}: ${SITE_TAGLINE}`, description, url: '/', images: [{ url: '/og.png', width: 1200, height: 630, alt: 'FinBench-10K: accuracy in each experiment' }] },
  twitter: { card: 'summary_large_image', title: `${SITE_NAME}: ${SITE_TAGLINE}`, description, images: ['/og.png'] },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = { themeColor: '#0b0f14', colorScheme: 'dark', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body className="night min-h-dvh">
        <a href="#main" className="btn btn-primary sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100]">
          Skip to content
        </a>
        <SiteHeader />
        <main id="main" tabIndex={-1} className="outline-none">
          {children}
        </main>
        <SiteFooter />
        <ChatWidget />
      </body>
    </html>
  );
}

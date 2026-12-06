import type { Metadata, Viewport } from 'next';
import { Fraunces, IBM_Plex_Mono, Schibsted_Grotesk } from 'next/font/google';
import { ChatWidget } from '@/components/chat/ChatWidget';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';
import { metrics } from '@/lib/data';
import { pct } from '@/lib/format';
import { SITE_NAME, SITE_TAGLINE, SITE_URL } from '@/lib/site';
import './globals.css';

// Self-hosted at build time by next/font. Families and licences: ASSETS.md.
const display = Fraunces({ subsets: ['latin'], variable: '--font-fraunces', display: 'swap', axes: ['opsz'] });
const sans = Schibsted_Grotesk({ subsets: ['latin'], variable: '--font-schibsted', display: 'swap' });
const mono = IBM_Plex_Mono({ subsets: ['latin'], variable: '--font-plex-mono', display: 'swap', weight: ['400', '500'], preload: false });

const b = metrics.by_experiment;
const description = `A benchmark of how much of a 10-K a language model needs to answer financial questions. ${metrics.counts.questions} questions on two fiscal 2026 filings: no context ${pct(b.E0.accuracy)}, full filing ${pct(b.E1.accuracy)}, retrieval ${pct(b.E3.accuracy)}, oracle excerpt ${pct(b.E4.accuracy)}.`;

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${SITE_NAME}: ${SITE_TAGLINE}`, template: `%s | ${SITE_NAME}` },
  description,
  applicationName: SITE_NAME,
  openGraph: { type: 'website', siteName: SITE_NAME, title: `${SITE_NAME}: ${SITE_TAGLINE}`, description, url: '/', images: [{ url: '/og.png', width: 1200, height: 630, alt: 'FinBench-10K: accuracy by context strategy' }] },
  twitter: { card: 'summary_large_image', title: `${SITE_NAME}: ${SITE_TAGLINE}`, description, images: ['/og.png'] },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = { themeColor: '#0c0b0a', colorScheme: 'dark', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable} ${mono.variable}`}>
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

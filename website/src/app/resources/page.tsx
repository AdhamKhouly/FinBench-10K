import type { Metadata } from 'next';
import narrationMeta from '@/data/narration_meta.json';
import { Label } from '@/components/ds';
import { Icon } from '@/components/icons';
import { Photo } from '@/components/Photo';
import { MODEL_LABEL, downloads, filings, metrics } from '@/lib/data';
import { bytes, longDate } from '@/lib/format';
import { REPO_URL } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Resources',
  description: 'Report, memo, slides, source filings on SEC EDGAR, reproducibility commands, AI-assistance disclosure and complete asset licences for FinBench-10K.',
  alternates: { canonical: '/resources' },
};

const DOCS: [string, string][] = [
  ['docs/FINDINGS.md', 'The verified numbers, definitions and limits. The reference for every figure on this site.'],
  ['docs/METHODOLOGY.md', 'Design of the benchmark and the experiments.'],
  ['docs/EVALUATION.md', 'Scoring rules, outcome classes and the judge.'],
  ['docs/DATA_CLEANING.md', 'How the spreadsheet rows became the canonical runs.'],
  ['docs/COSTS.md', 'Price sources, dates and what was and was not verified.'],
  ['docs/LIMITATIONS.md', 'What the results do not show.'],
  ['docs/REPRODUCE.md', 'Step-by-step reproduction.'],
  ['docs/AI_DISCLOSURE.md', 'Where AI tools were used and what people still have to check.'],
  ['docs/ASSETS_AND_LICENSES.md', 'Every third-party asset and its licence.'],
  ['results/final/', 'metrics.json, canonical_runs.json, the attempt history and the scored results.'],
  ['workflows/', 'The three n8n workflows and their setup guide.'],
];

const COMMANDS: [string, string][] = [
  ['Rebuild the canonical results from the saved snapshot. No network, no model call.', 'python3 tools/build_final_results.py'],
  ['Test the workflows locally with mocked model responses.', 'python3 tests/test_workflows.py'],
  ['Check the dataset and the answer key.', 'python3 tools/check_dataset.py'],
  ['Build this website from the results.', 'cd website && npm install && npm run build'],
  ['Run the website tests.', 'cd website && npm run test:data && npx playwright test'],
];

/* Every third-party asset the site ships, with where it appears. Credit lines that the licence requires are
 * printed as given: "Photo: Blogtrepreneur, CC BY 2.0" and "Wellcome Collection, CC BY 4.0". */
const LICENCES: [string, string, string][] = [
  ['Fraunces, Schibsted Grotesk, IBM Plex Mono', 'Typefaces, served from this site via next/font', 'SIL Open Font License 1.1'],
  ['Next.js, React, Motion, three.js, React Three Fiber, drei, Tailwind CSS', 'Libraries', 'MIT'],
  ['Pipeline scene geometry, diagrams, charts, social image', 'Drawn in code for this site', 'Same licence as the repository (MIT)'],
  ['Poly Haven models: Wooden Table 01 (Ethan Place), Desk Lamp Arm 01 (Yann Kervran, Kuutti Siitonen), Office Notepads (Ulan Cabanilla), Round Spectacles (Sean Buckley), Stationery Supplies (Mateusz Sadek)', 'The still life in the home page hero', 'CC0 1.0'],
  ['Fireplace HDRI (Greg Zaal, Poly Haven); Dark Wood texture (Poly Haven); Paper 001 and Paper 006 textures (ambientCG)', 'Light and surfaces of the two 3D scenes; paper grain on light sections', 'CC0 1.0'],
  ['Studio Small 03 HDRI (Greg Zaal, Poly Haven)', 'Kept for the earlier pipeline scene; no longer drawn', 'CC0 1.0'],
  ['"Legal Contract & Signature - Warm Tones" (Blogtrepreneur), via Wikimedia Commons', 'Experiments page. Photo: Blogtrepreneur, CC BY 2.0', 'CC BY 2.0'],
  ['"Account-book of Thomas Mister" (1766), image L0050229, via Wikimedia Commons', 'Results page. Wellcome Collection, CC BY 4.0', 'CC BY 4.0'],
  ['Photographs: "Vintage lamp and books" (Jez Timms), "Boston Public Library" (Sanwal Deen), "Starting line" (Kolleen Gladden), "Getting cozy with a book" (Alice Hampson), "Reading room of the Bibliothèque Sainte-Geneviève" (John Towner), "Archive storage" (Samuel Zeller); via Wikimedia Commons', 'Home, methodology and this page', 'CC0 1.0'],
  ['Photographs: Minsk Commercial Bank statement of accounts, 1895 (Museum of the National Bank of the Republic of Belarus); Houston Food Bank warehouse (U.S. Department of Agriculture)', 'Home page, "What a 10-K is"', 'Public domain'],
  ['Lucide icons', 'Interface icons, inlined as SVG', 'ISC'],
  ['Magic UI: Animated Beam, Number Ticker, Border Beam, Magic Card, Text Animate', 'Source adapted for the architecture connections, counting figures and card highlights', 'MIT'],
  ['Simple Icons: n8n, Google Cloud, Google Sheets marks', 'Methodology page, only to name the tools. The marks are trademarks of their owners.', 'CC0 1.0 (files)'],
  ['Costco and Nike Form 10-K filings', 'Public documents from SEC EDGAR; short excerpts quoted', 'Public record'],
];

export default function ResourcesPage() {
  const meta = narrationMeta as Record<string, string | number>;
  return (
    <>
      {/* ================================================================ night: the archive */}
      <section className="night relative overflow-hidden" aria-labelledby="res-h">
        <div className="wrap grid-12 gap-y-10 pb-14 pt-14 lg:pb-20 lg:pt-20">
          <div className="lg:col-span-6 lg:self-end">
            <Label>Resources</Label>
            <h1 id="res-h" className="display-l mt-6">Report, data and how to check our work.</h1>
            <p className="lede mt-7">Everything needed to read the full study, rerun the analysis and see where each number comes from.</p>
          </div>
          <figure className="lg:col-span-5 lg:col-start-8">
            <Photo name="archive-aisle" alt="A long archive aisle between grey shelves of boxes and binders, bright at the far end." ratio={4 / 3} grade="low" sizes="(min-width: 1024px) 38vw, 100vw" position="50% 50%" priority />
            <figcaption className="caption">Archive storage (Samuel Zeller, CC0).</figcaption>
          </figure>
        </div>
      </section>

      {/* ================================================================ paper: documents and code */}
      <section id="downloads" className="paper section-pad" aria-labelledby="docs-h">
        <div className="wrap grid-12 gap-y-12">
          <div className="lg:col-span-4">
            <Label n="01">Documents</Label>
            <h2 id="docs-h" className="display-m mt-4">The study, in four files.</h2>
          </div>
          <div className="lg:col-span-7 lg:col-start-6">
            {downloads.length ? (
              <ul className="border-t border-[var(--line-strong)]" data-testid="downloads">
                {downloads.map((d) => (
                  <li key={d.key} className="border-b border-rule">
                    <a href={d.href} download className="group grid grid-cols-[1fr_auto] items-baseline gap-x-6 py-5">
                      <span className="display-s transition-transform duration-500 ease-[var(--ease-out)] group-hover:translate-x-1.5">{d.label}</span>
                      <span className="fig flex items-center gap-2 text-[0.8rem] text-muted">
                        {bytes(d.bytes)} <Icon name="download" size={15} />
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-soft">The slide and report files were not available when this site was built.</p>
            )}
          </div>

          <div id="code" className="mt-8 lg:col-span-4">
            <Label n="02">Code and data</Label>
            <h2 className="display-m mt-4">Everything is in the repository.</h2>
            <p className="mt-5 text-soft">The frozen filing text, the questions and answer key, the n8n workflows, every saved run and the scripts that produce the metrics.</p>
            <p className="mt-6"><a className="btn btn-primary" href={REPO_URL} rel="noopener noreferrer">Open the repository on GitHub</a></p>
          </div>
          <ul className="grid gap-x-10 sm:grid-cols-2 lg:col-span-7 lg:col-start-6 lg:mt-8">
            {DOCS.map(([path, what]) => (
              <li key={path} className="border-t border-rule py-3">
                <p className="fig text-[0.8rem]">{path}</p>
                <p className="mt-0.5 text-[0.88rem] text-soft">{what}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ================================================================ night: sources and reproduction */}
      <section id="references" className="night section-pad" aria-labelledby="src-h">
        <div className="wrap grid-12 gap-y-12">
          <div className="lg:col-span-5">
            <Label n="03">Source filings</Label>
            <h2 id="src-h" className="display-m mt-4">Two public documents from SEC EDGAR.</h2>
            <ul className="mt-8 border-t border-[var(--line-strong)]">
              {filings.map((f) => (
                <li key={f.ticker} className="border-b border-rule py-5">
                  <p className="display-s">{f.company}</p>
                  <p className="mt-1 text-[0.9rem] text-soft">Form {f.form}, fiscal {f.fiscal_year}, year ended {longDate(f.period_end)}. Filed {longDate(f.filing_date)}.</p>
                  <p className="fig mt-2 text-[0.75rem] text-muted">Accession {f.accession_number}</p>
                  <p className="mt-2 text-[0.88rem]"><a className="link" href={f.source_url} rel="noopener noreferrer">Read it on SEC EDGAR<span className="sr-only"> ({f.company})</span></a></p>
                </li>
              ))}
            </ul>
            <p className="small mt-4">
              Models: {MODEL_LABEL[metrics.experiments.E1.model]} and {MODEL_LABEL[metrics.experiments.E2.model]} on Google Cloud Vertex AI; embeddings {metrics.retrieval.C01?.method.split(':')[1]}. Workflow tool: n8n.
            </p>
          </div>
          <div id="reproduce" className="scroll-mt-20 lg:col-span-6 lg:col-start-7">
            <Label n="04">Reproduce it</Label>
            <h2 className="display-m mt-4">Five commands from the repository root.</h2>
            <p className="mt-4 text-soft">Rebuilding the results makes no network call and calls no model.</p>
            <ol className="mt-8 grid gap-5">
              {COMMANDS.map(([what, cmd], i) => (
                <li key={cmd} className="grid grid-cols-[2rem_minmax(0,1fr)] gap-x-3">
                  <span className="fig pt-0.5 text-[0.8rem] text-signal">{String(i + 1).padStart(2, '0')}</span>
                  <div className="min-w-0">
                    <p className="text-[0.9rem] text-soft">{what}</p>
                    <pre className="sheet fig mt-2 overflow-x-auto px-3.5 py-2.5 text-[0.78rem]" tabIndex={0}><code>{cmd}</code></pre>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* ================================================================ paper: disclosure and licences */}
      <section id="ai" className="paper section-pad" aria-labelledby="ai-h">
        <div className="wrap grid-12 gap-y-12">
          <div className="lg:col-span-4">
            <Label n="05">AI assistance</Label>
            <h2 id="ai-h" className="display-m mt-4">Where AI was used, and what still needs a person.</h2>
          </div>
          <ul className="lg:col-span-7 lg:col-start-6">
            {[
              'The answer key was drafted with AI assistance and checked by an AI-assisted audit. A human sign-off is still open, so scores are provisional.',
              'An LLM judge decided the narrative points on two questions. It has not been validated against human labels.',
              'The workflow code, the analysis scripts, the report, the slides and this website were drafted with Claude (Anthropic) through Claude Code, working from the saved results.',
              `The narration in the presentation is synthetic speech${meta.engine ? `, generated with ${String(meta.engine).split(' (')[0]}` : ''}${meta.voice ? `. Voice: ${String(meta.voice)}` : ''}.`,
              'The models under test are the subject of the study. Their answers are shown as saved, unedited. Nothing on this site calls a model.',
            ].map((t) => (
              <li key={t} className="border-t border-rule py-4 text-soft first:border-t-[var(--line-strong)]">{t}</li>
            ))}
          </ul>

          <div id="licences" className="mt-10 lg:col-span-12">
            <Label n="06">Licences</Label>
            <h2 className="display-m mt-4">Every asset, its source and its licence.</h2>
            <div className="mt-8 overflow-x-auto" tabIndex={0} role="region" aria-label="Asset licences, table">
              <table className="table-set min-w-[44rem]">
                <caption className="sr-only">Assets used by this site and their licences</caption>
                <thead>
                  <tr><th scope="col">Asset</th><th scope="col" className="!text-left">Where and credit</th><th scope="col" className="!text-left">Licence</th></tr>
                </thead>
                <tbody>
                  {LICENCES.map(([a, u, l]) => (
                    <tr key={a}>
                      <th scope="row" className="!whitespace-normal pr-6 align-top text-[0.88rem]">{a}</th>
                      <td className="!whitespace-normal !text-left !font-sans align-top text-[0.85rem] text-soft">{u}</td>
                      <td className="!text-left !font-sans align-top text-[0.85rem]">{l}</td>
                    </tr>
                  ))}
                  {meta.licence ? (
                    <tr>
                      <th scope="row" className="!whitespace-normal align-top text-[0.88rem]">Narration audio</th>
                      <td className="!whitespace-normal !text-left !font-sans align-top text-[0.85rem] text-soft">Synthetic speech generated locally for the presentation</td>
                      <td className="!whitespace-normal !text-left !font-sans align-top text-[0.85rem]">{String(meta.licence)}</td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
            <p className="small mt-4">Code and data in the repository are released under the MIT licence. Full credit rows: ASSET_CREDITS.md in the repository.</p>
          </div>
        </div>
      </section>
    </>
  );
}

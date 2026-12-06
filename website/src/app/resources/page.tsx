import type { Metadata } from 'next';
import narrationMeta from '@/data/narration_meta.json';
import { Downloads } from '@/components/Downloads';
import { PageIntro, Section } from '@/components/ui';
import { filings, metrics } from '@/lib/data';
import { longDate } from '@/lib/format';
import { REPO_URL } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Resources',
  description: 'Report, memo, slides, source filings on SEC EDGAR, reproducibility commands, AI-assistance disclosure and asset licences for FinBench-10K.',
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
  ['Rebuild the canonical results from the saved snapshot (no network, no model call)', 'python3 tools/build_final_results.py'],
  ['Test the workflows locally with mocked model responses', 'python3 tests/test_workflows.py'],
  ['Check the dataset and the answer key', 'python3 tools/check_dataset.py'],
  ['Build this website from the results', 'cd website && npm install && npm run build'],
  ['Run the website tests', 'cd website && npm run test:data && npx playwright test'],
];

const LICENCES: [string, string, string][] = [
  ['Fraunces, Schibsted Grotesk, IBM Plex Mono', 'Typefaces, served from this site via next/font', 'SIL Open Font License 1.1'],
  ['Next.js, React, Motion, three.js, React Three Fiber, drei, Tailwind CSS', 'Libraries', 'MIT'],
  ['Pipeline scene, diagrams, social image', 'Drawn in code for this site', 'Same licence as the repository (MIT)'],
  ['Poly Haven models: Wooden Table 01 (Ethan Place), Desk Lamp Arm 01 (Yann Kervran, Kuutti Siitonen), Office Notepads (Ulan Cabanilla), Round Spectacles (Sean Buckley), Stationery Supplies (Mateusz Sadek)', 'The still life in the home page hero', 'CC0 1.0'],
  ['Fireplace HDRI by Greg Zaal (Poly Haven); Dark Wood texture (Poly Haven); Paper 006 (ambientCG)', 'Hero lighting and table; paper grain on light sections', 'CC0 1.0'],
  ['Photographs: "Vintage lamp and books" (Jez Timms), "Boston Public Library" (Sanwal Deen), "Starting line" (Kolleen Gladden), "Getting cozy with a book" (Alice Hampson)', 'Hero fallback, retrieval section, filing sizes, limits; via Wikimedia Commons', 'CC0 1.0'],
  ['Photographs: Minsk Commercial Bank statement of accounts, 1895 (Museum of the National Bank of the Republic of Belarus); Houston Food Bank warehouse (U.S. Department of Agriculture)', 'Behind and beside the filing sizes on the home page', 'Public domain'],
  ['Studio Small 03, by Greg Zaal (Poly Haven)', 'Studio lighting reflected by the model in the 3D scene', 'CC0 1.0'],
  ['Lucide icons', 'Interface icons, inlined as SVG', 'ISC'],
  ['Magic UI: Animated Beam, Number Ticker, Border Beam, Magic Card, Text Animate', 'Source adapted for the workflow diagram, the counting figures and card highlights', 'MIT'],
  ['Simple Icons: n8n, Google Cloud, Google Sheets marks', 'Shown on the methodology page only to name the tools. The marks are trademarks of their owners.', 'CC0 1.0 (files)'],
  ['Costco and Nike Form 10-K filings', 'Public documents from SEC EDGAR; short excerpts quoted', 'Public record'],
];

export default function ResourcesPage() {
  const meta = narrationMeta as Record<string, string | number>;
  return (
    <>
      <PageIntro title="Report, data and how to check our work">
        <p>Everything needed to read the full study, rerun the analysis and see where each number comes from.</p>
      </PageIntro>

      <Section id="downloads" title="Documents">
        <Downloads />
      </Section>

      <Section id="code" title="Code and data" lead={<p>The repository holds the frozen filing text, the questions and answer key, the n8n workflows, every saved run and the scripts that produce the metrics.</p>}>
        <p>
          <a className="btn btn-primary" href={REPO_URL} rel="noopener noreferrer">Open the repository on GitHub</a>
        </p>
        <ul className="mt-6 grid gap-x-10 gap-y-3 md:grid-cols-2">
          {DOCS.map(([path, what]) => (
            <li key={path} className="border-t border-rule pt-3">
              <p className="fig text-sm text-ledger">{path}</p>
              <p className="text-soft">{what}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="references" title="Source filings">
        <ul className="grid gap-5 md:grid-cols-2">
          {filings.map((f) => (
            <li key={f.ticker} className="panel p-5">
              <h3 className="text-2xl">{f.company}</h3>
              <p className="mt-1 text-soft">
                Form {f.form} for fiscal {f.fiscal_year}, year ended {longDate(f.period_end)}. Filed {longDate(f.filing_date)}.
              </p>
              <p className="fig mt-2 text-xs text-muted">Accession {f.accession_number}</p>
              <p className="mt-3 break-all text-sm">
                <a className="link" href={f.source_url} rel="noopener noreferrer">{f.source_url}</a>
              </p>
            </li>
          ))}
        </ul>
        <p className="prose-fb mt-5 text-sm">
          Models: {metrics.experiments.E1.model} and {metrics.experiments.E2.model} on Google Cloud Vertex AI; embeddings {metrics.retrieval.C01?.method.split(':')[1]}.
          Workflow tool: n8n.
        </p>
      </Section>

      <Section id="reproduce" title="Reproduce it" lead={<p>Run from the repository root. Rebuilding the results makes no network call and calls no model.</p>}>
        <ol className="grid max-w-3xl gap-4">
          {COMMANDS.map(([what, cmd]) => (
            <li key={cmd}>
              <p className="text-soft">{what}</p>
              <pre className="fig mt-1 overflow-x-auto rounded-sm border border-rule bg-ink-2 px-3 py-2 text-sm text-paper" tabIndex={0}><code>{cmd}</code></pre>
            </li>
          ))}
        </ol>
      </Section>

      <Section id="ai" title="AI-assistance disclosure">
        <ul className="prose-fb grid gap-3">
          <li>The answer key was drafted with AI assistance and checked by an AI-assisted audit. A human sign-off is still open, so scores are provisional.</li>
          <li>An LLM judge decided the narrative points on two questions. It has not been validated against human labels.</li>
          <li>The workflow code, the analysis scripts, the report, the slides and this website were drafted with Claude (Anthropic) through Claude Code, working from the saved results.</li>
          <li>
            The narration in the presentation is synthetic speech{meta.engine ? `, generated with ${String(meta.engine).split(' (')[0]}` : ''}
            {meta.voice ? `. Voice: ${String(meta.voice)}` : ''}.
          </li>
          <li>The models under test are the subject of the study. Their answers are shown as saved, unedited.</li>
        </ul>
      </Section>

      <Section id="licences" title="Asset licences">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[36rem] border-collapse text-[0.95rem]">
            <caption className="sr-only">Assets used by this site and their licences</caption>
            <thead>
              <tr className="border-b border-rule text-left text-sm text-muted">
                <th scope="col" className="py-2 pr-4 font-normal">Asset</th>
                <th scope="col" className="py-2 pr-4 font-normal">Use</th>
                <th scope="col" className="py-2 font-normal">Licence</th>
              </tr>
            </thead>
            <tbody>
              {LICENCES.map(([a, u, l]) => (
                <tr key={a} className="border-b border-rule/60 align-top">
                  <th scope="row" className="py-2.5 pr-4 text-left font-normal text-paper">{a}</th>
                  <td className="py-2.5 pr-4 text-soft">{u}</td>
                  <td className="py-2.5 text-soft">{l}</td>
                </tr>
              ))}
              {meta.licence ? (
                <tr className="border-b border-rule/60 align-top">
                  <th scope="row" className="py-2.5 pr-4 text-left font-normal text-paper">Narration audio</th>
                  <td className="py-2.5 pr-4 text-soft">Synthetic speech generated locally for the presentation</td>
                  <td className="py-2.5 text-soft">{String(meta.licence)}</td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        <p className="mt-4 text-sm text-muted">Code and data in the repository are released under the MIT licence.</p>
      </Section>
    </>
  );
}

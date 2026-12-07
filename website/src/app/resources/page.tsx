import type { Metadata } from 'next';
import narrationMeta from '@/data/narration_meta.json';
import { Label } from '@/components/ds';
import { Icon } from '@/components/icons';
import { Photo } from '@/components/Photo';
import { MODEL_LABEL, downloads, filings, metrics } from '@/lib/data';
import { bytes, longDate } from '@/lib/format';
import { REPO_URL } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Project Files',
  description: 'Our report, memo and slides, the two annual reports on SEC EDGAR, how to rerun our analysis, where we used AI tools, and the licence for every asset on the site.',
  alternates: { canonical: '/resources' },
};

const DOCS: [string, string][] = [
  ['docs/HOW_WE_DID_IT.md', 'How we did the project, step by step: from downloading the reports to publishing the results.'],
  ['docs/EXPERIMENT_GUIDE.md', 'How we ran the experiment: the real settings of WF-A, WF-B and WF-C, example configurations, the run timeline and how RAG picks its passages.'],
  ['docs/FINDINGS.md', 'Our verified numbers, definitions and limits. Every figure on this site comes from here.'],
  ['docs/METHODOLOGY.md', 'How we designed the benchmark and the experiments.'],
  ['docs/EVALUATION.md', 'How our automated scoring system works, the outcome types and the AI judge.'],
  ['docs/DATA_CLEANING.md', 'How we turned the rows in our results spreadsheet into the official test runs.'],
  ['docs/COSTS.md', 'Where our price figures come from, and what we could and couldn\'t verify.'],
  ['docs/LIMITATIONS.md', 'What our results can\'t tell you.'],
  ['docs/REPRODUCE.md', 'How to rerun everything and check our numbers.'],
  ['docs/EXPANDING_THE_DATASET.md', 'What it would take to grow the benchmark beyond the 8 pilot questions.'],
  ['docs/AI_DISCLOSURE.md', 'Where we used AI tools, and what still needs checking by a person.'],
  ['docs/ASSETS_AND_LICENSES.md', 'Every third-party asset and its licence.'],
  ['results/final/', 'metrics.json, canonical_runs.json (the official test runs), the history of every attempt and the scored results.'],
  ['workflows/', 'Our three n8n workflows and how to set them up.'],
];

const COMMANDS: [string, string][] = [
  ['Rebuild the official results from our saved spreadsheet snapshot. No internet and no AI calls needed.', 'python3 tools/build_final_results.py'],
  ['Test the workflows on your computer with stand-in AI responses.', 'python3 tests/test_workflows.py'],
  ['Check the questions and the answer key.', 'python3 tools/check_dataset.py'],
  ['Build this website from the results.', 'cd website && npm install && npm run build'],
  ['Run the website tests.', 'cd website && npm run test:data && npx playwright test'],
];

/* Every third-party asset the site ships, with where it appears. Details and licence links: ASSET_CREDITS.md. */
const LICENCES: [string, string, string][] = [
  ['Instrument Sans, IBM Plex Mono', 'Typefaces, served from this site via next/font', 'SIL Open Font License 1.1'],
  ['Next.js, React, Motion, three.js, React Three Fiber, drei, Tailwind CSS', 'Libraries', 'MIT'],
  ['3D scenes, diagrams, charts, social image', 'Drawn in code for this site', 'Same licence as the repository (MIT)'],
  ['Studio Small 03 HDRI (Greg Zaal, Poly Haven)', 'Soft reflections in the 3D scenes', 'CC0 1.0'],
  ['Page previews of the Costco and Nike Form 10-K reports', 'Rendered by us from our saved copies; the amber highlights are ours', 'Public record'],
  ['Screenshots of our n8n workflows', 'Methodology page and this page', 'Our own work'],
  ['Photographs: Costco Neihu warehouse (玄史生), "Running shoes display" (MarkBuckawicki), "Starting line" (Kolleen Gladden); via Wikimedia Commons', 'Company context on the home page and in the presentation. Neither company is involved in this project; their marks are trademarks.', 'CC0 1.0'],
  ['Photograph: Houston Food Bank warehouse (U.S. Department of Agriculture), via Wikimedia Commons', 'Presentation', 'Public domain'],
  ['Lucide icons', 'Interface icons, inlined as SVG', 'ISC'],
  ['Magic UI: Animated Beam, Number Ticker, Border Beam, Magic Card, Text Animate', 'Source adapted for the architecture connections, counting figures and card highlights', 'MIT'],
  ['Simple Icons: n8n, Google Cloud, Google Sheets marks', 'Methodology page, only to name the tools. The marks are trademarks of their owners.', 'CC0 1.0 (files)'],
  ['Costco and Nike Form 10-K filings', 'Public documents from SEC EDGAR; short excerpts quoted', 'Public record'],
];

export default function ResourcesPage() {
  const meta = narrationMeta as Record<string, string | number>;
  return (
    <>
      {/* ================================================================ night: intro */}
      <section className="night relative overflow-hidden" aria-labelledby="res-h">
        <div className="wrap grid-12 gap-y-10 pb-14 pt-14 lg:pb-20 lg:pt-20">
          <div className="lg:col-span-6 lg:self-end">
            <Label>Project files</Label>
            <h1 id="res-h" className="display-l mt-6">Our report, our data, and how to check our work</h1>
            <p className="lede mt-7">Here&apos;s everything you need to read the full project, rerun our analysis and see where each number on this site comes from.</p>
          </div>
          <figure className="lg:col-span-5 lg:col-start-8">
            <Photo name="n8n-evaluation" alt="Part of our evaluation workflow in the n8n editor: notes for the automated scoring system and the versioned AI judge, above the nodes that score each run and send the narrative checks to the judge." ratio={820 / 300} sizes="(min-width: 1024px) 38vw, 100vw" priority />
            <figcaption className="caption">Part of our evaluation workflow in n8n (screenshot of our own editor). The workflow exports are among the files below.</figcaption>
          </figure>
        </div>
      </section>

      {/* ================================================================ paper: documents and code */}
      <section id="downloads" className="paper section-pad" aria-labelledby="docs-h">
        <div className="wrap grid-12 gap-y-12">
          <div className="lg:col-span-4">
            <Label n="01">Documents</Label>
            <h2 id="docs-h" className="display-m mt-4">Download the report, memo and slides</h2>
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
            <h2 className="display-m mt-4">All our code and data are on GitHub</h2>
            <p className="mt-5 text-soft">Our saved copies of the two annual reports, the questions and answer key, the n8n workflows, every recorded AI response and the scripts that calculate the results.</p>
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
            <Label n="03">Source reports</Label>
            <h2 id="src-h" className="display-m mt-4">The two annual reports we used, on SEC EDGAR</h2>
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
            <h2 className="display-m mt-4">How to rerun our analysis</h2>
            <p className="mt-4 text-soft">Run these from the repository folder. Rebuilding the results doesn&apos;t call any AI model, so it&apos;s free.</p>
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
            <Label n="05">Use of AI tools</Label>
            <h2 id="ai-h" className="display-m mt-4">Where we used AI tools, and what still needs a person</h2>
          </div>
          <ul className="lg:col-span-7 lg:col-start-6">
            {[
              'We drafted the answer key with AI assistance and checked it with an AI-assisted audit. Manual verification by a second person is still outstanding, so our scores are provisional.',
              'An AI judge checked the written explanation points on two questions (N01 and X01). We haven\'t yet compared its decisions with human labels.',
              'We used Claude (Anthropic), through Claude Code, to help draft the workflow code, the analysis scripts, the report, the slides and this website, working from our saved results.',
              `The narration in the presentation is synthetic speech${meta.engine ? `, generated with ${String(meta.engine).split(' (')[0]}` : ''}${meta.voice ? `. Voice: ${String(meta.voice)}` : ''}.`,
              'The AI answers shown on the Experiments and Results pages are our recorded test runs, exactly as saved. The only live AI on the site is the "Ask about the study" chat box: it answers from our data first and uses a free AI model only for other questions, with every figure checked against our data.',
            ].map((t) => (
              <li key={t} className="border-t border-rule py-4 text-soft first:border-t-[var(--line-strong)]">{t}</li>
            ))}
          </ul>

          <div id="licences" className="mt-10 lg:col-span-12">
            <Label n="06">Licences</Label>
            <h2 className="display-m mt-4">Credits and licences for everything on this site</h2>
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

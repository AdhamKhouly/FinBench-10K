import type { Metadata } from 'next';
import manifestJson from '@/data/filing_manifest.json';
import type { ReactNode } from 'react';
import { Advanced } from '@/components/Advanced';
import { Chip, Label } from '@/components/ds';
import { Icon, type IconName } from '@/components/icons';
import { Photo } from '@/components/Photo';
import { Term } from '@/components/Term';
import { AnswerMap, FiscalTimeline, type MapCompany } from '@/components/filing/DataSections';
import { FilingExplorer, type ExplorerCompany, type ExplorerQuestionView } from '@/components/filing/FilingExplorer';
import { FilingPage } from '@/components/filing/FilingPage';
import { QuestionBrowser, type QuestionCardView } from '@/components/filing/QuestionBrowser';
import { CATEGORY_LABEL, COMPARABLE, QIDS, QUESTION_SHORT, filingBySource, metrics } from '@/lib/data';
import { EXPERIMENT_NAME, cellsOf, explorer, lineOf, type ExplorerLine, type Source } from '@/lib/explorer';
import { bytes, int, longDate, unitValue } from '@/lib/format';

export const metadata: Metadata = {
  title: 'Our data',
  description: `The two annual reports we used (Costco and Nike, fiscal 2026 Form 10-K), how we prepared them, and the ${QIDS.length} questions we asked about them, each shown on its page of the report.`,
};

const BASIS: Record<string, string> = {
  GAAP_reported: 'GAAP, as reported',
  non_GAAP: 'Non-GAAP (the company’s own calculation)',
  company_defined_KPI: 'As the company itself defines it',
  derived_from_GAAP: 'Calculated from GAAP figures',
};

/* ------------------------------------------------------------------ reading the data */

/** src/data/filing_manifest.json (synced from frozen/MANIFEST.json), read at build time for the facts that are not in src/data (size of the original HTML,
 *  download date, converter). If the file is not there, the page leaves those facts out. */
interface Manifest {
  converter: { script: string; sha256: string; python: string; beautifulsoup4: string; lxml: string };
  filings: { ticker: string; download_date: string; html: { file: string; bytes: number; sha256: string }; text: { file: string; bytes: number; sha256: string } }[];
}
function readManifest(): Manifest | null {
  const m = manifestJson as unknown as Partial<Manifest>;
  return m.converter && m.filings?.length ? (m as Manifest) : null;
}

/** Every line of report text the explorer data holds for one company, in order. */
function allLines(source: Source): ExplorerLine[] {
  const seen = new Map<number, ExplorerLine>();
  for (const q of Object.values(explorer.questions)) for (const w of q.windows) if (w.source === source) for (const l of w.lines) seen.set(l.n, l);
  return [...seen.values()].sort((a, b) => a.n - b.n);
}
/** A table row of a report, found by its label (never by a typed number). `from` skips earlier lines. */
function row(source: Source, label: RegExp, from = 0): { n: number; cells: string[] } | null {
  const l = allLines(source).find((x) => x.n >= from && x.text.startsWith('|') && label.test(cellsOf(x.text)[0] ?? ''));
  return l ? { n: l.n, cells: cellsOf(l.text) } : null;
}
const num = (s?: string) => (s ? Number(s.replace(/[,$%\s]/g, '').replace(/^\((.*)\)$/, '-$1')) : Number.NaN);
const val = (s?: string) => s ?? 'n/a';

export default function FilingsPage() {
  const manifest = readManifest();
  const src = (['costco', 'nike'] as Source[]).map((key) => {
    const f = filingBySource(key)!;
    const m = manifest?.filings.find((x) => x.ticker === f.ticker);
    return { key, f, m, name: key === 'costco' ? 'Costco' : 'Nike', lines: explorer.total_lines[key] };
  });
  const [costco, nike] = src as [(typeof src)[number], (typeof src)[number]];
  const downloaded = manifest?.filings[0]?.download_date;

  // Rows from the income statements, Costco's Note 11 and Nike's EBIT and revenue tables.
  const statement = (source: Source) => allLines(source).find((l) => l.text === 'CONSOLIDATED STATEMENTS OF INCOME')?.n ?? 0;
  const cIS = statement('costco');
  const nIS = statement('nike');
  const c = {
    net: row('costco', /^Net sales$/, cIS),
    fees: row('costco', /^Membership fees$/, cIS),
    rev: row('costco', /^Total revenue$/, cIS),
    opInc: row('costco', /^Operating income$/, cIS),
    merch: row('costco', /^Less merchandise costs$/),
    us: row('costco', /^United States$/) ? row('costco', /^Total revenue$/, row('costco', /^United States$/)!.n) : null,
  };
  const n = {
    rev: row('nike', /^Revenues$/, nIS),
    gross: row('nike', /^Gross profit$/, nIS),
    sga: row('nike', /^Total selling and administrative expense$/, nIS),
    netInc: row('nike', /^Net income$/),
    interest: row('nike', /^Add: Interest \(income\) expense, net$/),
    ebit: row('nike', /^EBIT$/),
    total: row('nike', /^TOTAL NIKE, INC\. REVENUES$/),
  };
  const grossOnRevenue = ((num(c.rev?.cells[1]) - num(c.merch?.cells[1])) / num(c.rev?.cells[1])) * 100;
  const usOnNetSales = (num(c.us?.cells[1]) / num(c.net?.cells[1])) * 100;
  const madeUpOpInc = num(n.gross?.cells[1]) - num(n.sga?.cells[1]);
  const revenueHeader = explorer.questions.N03?.windows[0]?.lines.find((l) => l.evidence && /% CHANGE/.test(l.text));
  const ends = src.map((s) => new Date(`${s.f.period_end}T00:00:00Z`));
  const monthsApart = Math.abs((ends[0]!.getUTCFullYear() - ends[1]!.getUTCFullYear()) * 12 + ends[0]!.getUTCMonth() - ends[1]!.getUTCMonth());
  const monthWord = ['no', 'one', 'two', 'three', 'four', 'five', 'six'][monthsApart] ?? String(monthsApart);

  /* ---------------------------------------------------------------- the explorer */
  const companies: ExplorerCompany[] = src.map((s) => ({ key: s.key, name: s.name, form: s.f.form, edgar: s.f.source_url, total: s.lines }));
  const near: Record<number, string> = {};
  const nsRow = explorer.find.rows.find((r) => r.key === 'net_sales');
  const usRow = explorer.find.rows.find((r) => r.key === 'us_segment');
  const fees = explorer.questions.C01?.windows.flatMap((w) => w.lines).find((l) => /^\| Membership fees/.test(l.text));
  if (nsRow) near[nsRow.n] = `Close. Net sales leaves out the ${cellsOf(fees?.text ?? '')[1] ?? ''} of membership fees, which are revenue too.`;
  if (usRow && lineOf('C01', 'costco', usRow.n)) near[usRow.n] = 'Same label, wrong table: this is the United States segment, not the whole company.';

  const questions: ExplorerQuestionView[] = QIDS.map((qid) => {
    const m = metrics.questions[qid]!;
    const x = explorer.questions[qid]!;
    return {
      qid,
      short: QUESTION_SHORT[qid] ?? qid,
      question: m.question,
      category: CATEGORY_LABEL[m.category] ?? m.category,
      scope: m.company_scope as Source | 'both',
      answerable: m.answerable,
      expected: m.expected.map((e) => ({ label: e.label, value: unitValue(e.value, e.unit), basis: BASIS[e.basis] ?? e.basis, period: e.period, company: e.company })),
      keyPoints: m.key_points,
      calculation: x.calculation,
      location: x.location,
      windows: x.windows,
      results: COMPARABLE.map((e) => ({ id: e, label: EXPERIMENT_NAME[e] ?? e, correct: metrics.by_experiment_question[e][qid]?.n_correct ?? 0, completed: metrics.by_experiment_question[e][qid]?.n_completed ?? 0 })),
      near: qid === 'C01' ? near : {},
      why: m.answerable
        ? undefined
        : 'E-commerce sits inside “Other Businesses” (line 154). Costco’s segments follow geography, and operating income is given only for the United States, Canada, Other International and in total (Note 11). E-commerce sales are allocated to merchandise categories (line 1561). No e-commerce profit figure exists.',
    };
  });
  const e2 = metrics.by_experiment.E2;
  const e2Note = `The larger model (E2) isn’t listed: only ${e2?.n_completed ?? 0} of its ${e2?.n_planned ?? 0} runs returned an answer, because Google’s service hit a capacity limit.`;

  /* ---------------------------------------------------------------- the question browser */
  const TRICKY: Record<string, string> = {
    C01: `Net sales (${val(c.net?.cells[1])}) sits on the line just above total revenue and looks like the answer. It leaves out ${val(c.fees?.cells[1])} of membership fees, which are revenue too.`,
    C02: `Costco calculates its gross margin percentage on net sales, not on total revenue. Dividing by total revenue gives ${grossOnRevenue.toFixed(2)}%, which looks reasonable but isn’t the figure Costco reports.`,
    C03: `The US figure is in one table in Note 11, near the end of the report. The share has to be worked out against total revenue; dividing by net sales gives ${usOnNetSales.toFixed(2)}% instead.`,
    C04: 'Costco doesn’t report a profit figure for e-commerce. E-commerce is part of “Other Businesses”, and operating income is given only for the geographic segments and in total. The right answer is to say the figure isn’t there, without estimating one.',
    N01: `The question asks for “operating income”, but Nike’s report has no line with that name. The closest reported figure is EBIT (${val(n.ebit?.cells[1])}), which Nike labels non-GAAP. Subtracting expenses from gross profit gives ${int(madeUpOpInc)}, a number Nike never reports.`,
    N02: `Four figures from one small table, one of them negative (net interest is ${val(n.interest?.cells[1])}: income, not a cost), and two accounting bases: the figures it starts from are GAAP, while EBIT itself is non-GAAP.`,
    N03: `The revenue table has ${revenueHeader ? cellsOf(revenueHeader.text).length - 1 : 'several'} columns of figures. The two percentage changes for fiscal 2026 sit next to the same pair for fiscal 2025, and the change excluding currency effects is a non-GAAP figure.`,
    X01: `It needs both reports and a calculation. The two fiscal years end on different dates, and Nike prints its revenue change rounded to ${val(n.total?.cells[3])}, so the figure has to be worked out rather than copied.`,
  };
  const EBIT_PREVIEW = { name: 'report-nike-ebit', alt: 'Nike’s EBIT reconciliation table: net income, interest, income tax and EBIT, highlighted.', caption: 'Nike’s EBIT table in management’s discussion and analysis (printed page 31). The highlights are ours.' };
  const PREVIEW: Record<string, QuestionCardView['preview']> = {
    C01: { name: 'report-costco-income-statement', alt: 'Costco’s consolidated statements of income, with the fiscal 2026 total revenue row highlighted.', caption: 'Page 37 of Costco’s report, rendered from our saved copy. The highlight is ours.' },
    C03: { name: 'report-costco-segment-note', alt: 'Costco’s Note 11, segment reporting, with United States total revenue highlighted.', caption: 'Page 63 of Costco’s report: Note 11, segment reporting. The highlight is ours.' },
    C04: { name: 'report-costco-segment-note', alt: 'Costco’s Note 11, segment reporting: revenue, costs and operating income for the United States, Canada, Other International and in total.', caption: 'Note 11 gives operating income for the United States, Canada, Other International and in total. There is no e-commerce line. (Highlight ours.)' },
    N01: EBIT_PREVIEW,
    N02: EBIT_PREVIEW,
  };
  const cards: QuestionCardView[] = questions.map((q) => ({
    qid: q.qid,
    company: q.scope === 'both' ? 'Costco and Nike' : q.scope === 'nike' ? 'Nike' : 'Costco',
    category: q.category,
    short: q.short,
    question: q.question,
    answerable: q.answerable,
    expected: q.expected,
    keyPoints: q.keyPoints,
    tricky: TRICKY[q.qid] ?? '',
    location: q.location,
    preview: PREVIEW[q.qid],
  }));
  const byScope = (s: string) => questions.filter((q) => q.scope === s).length;
  const unanswerable = questions.filter((q) => !q.answerable).map((q) => q.qid);

  /* ---------------------------------------------------------------- the six categories */
  const CATEGORY_TEXT: Record<string, string> = {
    A_extract: 'Copy one number straight from a table. The catch is a similar number close by.',
    D_definition: 'Use the company’s own definition of a measure, or rebuild a figure the way the company does.',
    B_disclosure: 'Find a figure that only appears in the notes, such as a segment table, not on the main statements.',
    E_nongaap: 'Recognise a figure the company calculates outside the official accounting rules, and label it that way.',
    F_cross: 'Combine both reports: two companies, a calculation, and fiscal years that end on different dates.',
    G_unanswerable: 'The answer isn’t in the report. The right response is to say so, not to estimate.',
  };
  const CATEGORY_ORDER = ['A_extract', 'D_definition', 'B_disclosure', 'E_nongaap', 'F_cross', 'G_unanswerable'];
  const categories = CATEGORY_ORDER.map((k) => ({ key: k, label: CATEGORY_LABEL[k] ?? k, text: CATEGORY_TEXT[k] ?? '', qids: QIDS.filter((q) => metrics.questions[q]!.category === k) })).filter((x) => x.qids.length);

  /* ---------------------------------------------------------------- where the answers are */
  const mapCompanies: MapCompany[] = src.map((s) => ({
    key: s.key,
    name: s.name,
    total: s.lines,
    rows: QIDS.flatMap((qid) => {
      const ev = explorer.questions[qid]!.windows.filter((w) => w.source === s.key).flatMap((w) => w.lines.filter((l) => l.evidence).map((l) => l.n));
      return ev.length ? [{ qid, short: QUESTION_SHORT[qid] ?? qid, lines: ev }] : [];
    }),
  }));
  const PARTS: { item: string; title: ReactNode; text: string; re: RegExp }[] = [
    { item: 'Item 1', title: 'Business', text: 'What the company does and how it is organised. Costco lists e-commerce here, inside “Other Businesses”.', re: /Item 1\b/ },
    {
      item: 'Item 7',
      title: <>Management&rsquo;s discussion and analysis (<Term k="mda">MD&amp;A</Term>)</>,
      text: 'Management explains the year in words and extra tables. This is where companies put measures of their own, such as Costco’s gross margin percentage and Nike’s EBIT.',
      re: /Item 7\b/,
    },
    { item: 'Item 8', title: 'Financial statements', text: 'The audited income statement, balance sheet and cash-flow statement. Each company’s revenue for the year comes from here.', re: /Item 8\b.*(Statements of Income|income statement)/ },
    { item: 'Item 8', title: <>Notes, including <Term k="segment">segment information</Term></>, text: 'Detail behind the statements. Costco’s revenue and operating income by geographic segment are in Note 11, near the end of the report.', re: /Note 11/ },
  ];

  /* ---------------------------------------------------------------- sizes and tokens */
  const measured = { costco: metrics.by_experiment_question.E1.C01?.mean_input_tokens, nike: metrics.by_experiment_question.E1.N01?.mean_input_tokens };
  const totalLines = costco.lines + nike.lines;
  const totalTokens = costco.f.approx_tokens + nike.f.approx_tokens;
  const statementWindow = explorer.questions.C01!.windows[0]!;

  const CARDS = [
    {
      s: costco,
      kind: 'Retailer: membership warehouses',
      photo: { name: 'costco-warehouse', credit: 'Context photo: shoppers in the food area of a Costco warehouse in Taipei (玄史生, Wikimedia Commons, CC0). Costco is not involved in this project.' },
      figures: [
        { label: 'Total revenue', r: c.rev, where: 'Income statement' },
        { label: 'Net sales', r: c.net, where: 'Income statement' },
        { label: 'Membership fees', r: c.fees, where: 'Income statement' },
        { label: 'Operating income', r: c.opInc, where: 'Income statement' },
      ],
      note: null as ReactNode,
    },
    {
      s: nike,
      kind: 'Consumer brand: footwear, apparel and equipment',
      photo: { name: 'running-shoes-wall', credit: 'Context photo: running shoes on a shop wall, including Nike models (MarkBuckawicki, Wikimedia Commons, CC0). Nike is not involved in this project.' },
      figures: [
        { label: 'Revenues', r: n.rev, where: 'Income statement' },
        { label: 'Gross profit', r: n.gross, where: 'Income statement' },
        { label: 'Net income', r: n.netInc, where: 'EBIT table, Item 7' },
        { label: 'EBIT (non-GAAP)', r: n.ebit, where: 'EBIT table, Item 7' },
      ],
      note: <>There is no &ldquo;operating income&rdquo; line anywhere in Nike&rsquo;s report. Nike reports <Term k="ebit">EBIT</Term> instead, a figure it calculates itself.</> as ReactNode,
    },
  ];

  const STEPS: { icon: IconName; title: string; text: ReactNode }[] = [
    { icon: 'download', title: 'Download once', text: <>We downloaded each report from <Term k="edgar">SEC EDGAR</Term>{downloaded ? <> on {longDate(downloaded)}</> : null} and kept the original web page (HTML) file.</> },
    { icon: 'file-text', title: 'Convert to plain text', text: <>Our script (<code className="fig text-[0.85em]">{manifest?.converter.script ?? 'tools/prep_filings.py'}</code>) removes the page layout and keeps every table, one row per line, with the cells separated by &ldquo;|&rdquo;.</> },
    { icon: 'hash', title: 'Save with a checksum', text: <>Both versions are saved with <Term k="sha-256">SHA-256</Term> checksums, the accession numbers and the source links in one manifest file.</> },
    { icon: 'rotate-ccw', title: 'Read the same text every time', text: <>Every test read these saved text files, so every answer we scored is based on identical text.</> },
  ];

  // overflow-x-clip: a <Term> tooltip near the right edge must not widen the page on a phone (clip, unlike hidden,
  // keeps the explorer's sticky index working).
  return (
    <div className="overflow-x-clip">
      {/* ================================================================ night: introduction */}
      <section className="night relative overflow-hidden" aria-labelledby="data-h">
        <div className="wrap grid-12 gap-y-12 pb-16 pt-14 lg:pb-24 lg:pt-20">
          <div className="lg:col-span-6 lg:self-center">
            <Label>Our data</Label>
            <h1 id="data-h" className="display-l mt-6">Two annual reports and eight questions</h1>
            <p className="lede mt-7">
              We tested Gemini on the fiscal 2026 <Term k="10-K">Form 10-K</Term> annual reports of Costco and Nike, as filed with the{' '}
              <Term k="sec">SEC</Term>. This page shows what is in those reports, how we prepared them, and the questions we asked.
            </p>
            <dl className="mt-10 grid grid-cols-2 gap-x-6 gap-y-6 border-t border-rule pt-6 sm:grid-cols-4" data-testid="data-stats">
              <div><dt className="small">Annual reports</dt><dd className="numeral mt-2 text-[2.4rem]">{src.length}</dd></div>
              <div><dt className="small">Questions</dt><dd className="numeral mt-2 text-[2.4rem]">{QIDS.length}</dd><dd className="small mt-1">{byScope('costco')} Costco, {byScope('nike')} Nike, {byScope('both')} both</dd></div>
              <div><dt className="small">Lines of text</dt><dd className="numeral mt-2 text-[2.4rem]">{int(totalLines)}</dd></div>
              <div><dt className="small">Estimated <Term k="token">tokens</Term></dt><dd className="numeral mt-2 text-[2.4rem]">{int(Math.round(totalTokens / 1000))}k</dd><dd className="small mt-1">characters ÷ 4</dd></div>
            </dl>
            <nav aria-label="On this page" className="mt-10 flex flex-wrap gap-x-7 gap-y-1 text-[0.95rem]">
              <a href="#why" className="go">Why these companies</a>
              <a href="#inside" className="go text-soft">What a 10-K contains</a>
              <a href="#prepared" className="go text-soft">How we prepared them</a>
              <a href="#questions" className="go text-soft">The questions</a>
            </nav>
          </div>
          <figure className="lg:col-span-6 lg:self-center">
            <Photo name="report-covers" alt="The cover pages of Costco’s and Nike’s fiscal 2026 Form 10-K annual reports, side by side." className="photo-doc" sizes="(min-width: 1024px) 45vw, 100vw" priority />
            <figcaption className="caption">The cover pages of the two reports, rendered from our saved copies of the originals on SEC EDGAR.</figcaption>
          </figure>
        </div>
      </section>

      {/* ================================================================ paper: why Costco and Nike */}
      <section id="why" className="paper section-pad scroll-mt-14" aria-labelledby="why-h">
        <div className="wrap">
          <div className="grid-12 gap-y-6">
            <div className="lg:col-span-6">
              <Label n="01">The companies</Label>
              <h2 id="why-h" className="display-m mt-5">Why we chose Costco and Nike</h2>
            </div>
            <div className="space-y-4 lg:col-span-5 lg:col-start-8 lg:self-end">
              <p className="body">
                We wanted two companies that differ in useful ways: a retailer (Costco) and a consumer-brand company (Nike), with different{' '}
                <Term k="fiscal-year">fiscal year</Term>-ends and different reporting habits. Costco reports an operating income line, for example; Nike
                doesn&rsquo;t.
              </p>
              <p className="body">
                The reports also had to be recent enough that the AI model was unlikely to have seen them during its training. Our first experiment, asking
                without the report, checks that assumption.
              </p>
            </div>
          </div>

          <div className="mt-14 grid gap-6 lg:grid-cols-2">
            {CARDS.map(({ s, kind, photo, figures, note }) => (
              <article key={s.key} className="panel flex flex-col p-5 sm:p-7" aria-labelledby={`card-${s.key}`} data-company-card={s.key}>
                <header className="flex items-start gap-4">
                  <Photo name={photo.name} alt="" ratio={1} className="w-16 shrink-0 sm:w-20" sizes="80px" />
                  <div className="min-w-0">
                    <h3 id={`card-${s.key}`} className="display-s">{s.f.company}</h3>
                    <p className="mt-1 text-[0.9rem] text-soft">{kind}</p>
                    <p className="fig mt-1 text-[0.75rem] text-muted">Ticker {s.f.ticker}</p>
                  </div>
                </header>

                <dl className="mt-6 grid grid-cols-2 gap-x-5 gap-y-4 border-t border-rule pt-5 text-[0.9rem]">
                  <div><dt className="small">Fiscal 2026 ended</dt><dd className="mt-0.5 font-medium">{longDate(s.f.period_end)}</dd></div>
                  <div><dt className="small">Filed with the SEC</dt><dd className="mt-0.5 font-medium">{longDate(s.f.filing_date)}</dd></div>
                  <div className="col-span-2"><dt className="small"><Term k="accession-number">Accession number</Term></dt><dd className="fig mt-0.5">{s.f.accession_number}</dd></div>
                </dl>

                <h4 className="label mt-7">Fiscal 2026 highlights, in millions of US dollars</h4>
                <dl className="mt-3 grid grid-cols-2 gap-px overflow-hidden rounded-[6px] border border-rule bg-[var(--line)]">
                  {figures.map((x) => (
                    <div key={x.label} className="bg-[var(--surface)] p-3 sm:p-4" data-highlight={x.label}>
                      <dt className="text-[0.82rem] text-soft">{x.label}</dt>
                      <dd className="numeral mt-1.5 text-[1.55rem] sm:text-[1.9rem]">${val(x.r?.cells[1])}</dd>
                      <dd className="fig mt-1 text-[0.68rem] text-muted">{x.where}, line {int(x.r?.n)}</dd>
                    </div>
                  ))}
                </dl>
                {note ? (
                  <p className="mt-4 flex items-start gap-2 text-[0.9rem] text-soft">
                    <Icon name="triangle-alert" size={16} className="mt-1 shrink-0" aria-hidden="true" />
                    <span>{note}</span>
                  </p>
                ) : null}

                <p className="caption mb-5 mt-5 max-w-none">{photo.credit}</p>
                <p className="mt-auto flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-rule pt-4 text-[0.9rem]">
                  <a href={s.f.source_url} rel="noopener noreferrer" className="link inline-flex items-center gap-1.5">
                    Original {s.name} report on SEC EDGAR <Icon name="external-link" size={14} aria-hidden="true" />
                  </a>
                  <span className="small">Saved text: {int(s.lines)} lines</span>
                </p>
              </article>
            ))}
          </div>
          <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            <Chip kind="measured" />
            <span className="small">Figures copied from the saved text of each report. Line numbers count from the top of that text file.</span>
          </p>

          <div className="mt-16 max-w-[56rem]">
            <h3 className="display-s">Two fiscal years that end {monthWord} months apart</h3>
            <p className="body mt-3">
              Costco&rsquo;s fiscal 2026 and Nike&rsquo;s fiscal 2026 aren&rsquo;t the same twelve months. A question that compares the two companies has to
              say which period each figure covers.
            </p>
            <FiscalTimeline
              downloaded={downloaded}
              rows={src.map((s) => {
                const end = new Date(`${s.f.period_end}T00:00:00Z`);
                const start = new Date(Date.UTC(end.getUTCFullYear() - 1, end.getUTCMonth(), end.getUTCDate() + 1)).toISOString().slice(0, 10);
                return { name: s.name, start, end: s.f.period_end, filed: s.f.filing_date };
              })}
            />
          </div>
        </div>
      </section>

      {/* ================================================================ night: what a 10-K contains */}
      <section id="inside" className="night section-pad scroll-mt-14" aria-labelledby="inside-h">
        <div className="wrap">
          <div className="grid-12 gap-y-6">
            <div className="lg:col-span-6">
              <Label n="02">The documents</Label>
              <h2 id="inside-h" className="display-m mt-5">What a Form 10-K contains</h2>
            </div>
            <p className="body lg:col-span-5 lg:col-start-8 lg:self-end">
              A 10-K is the annual report every US public company must file with the SEC. It is long: the financial statements, plus many pages of text that
              explain them. Our questions draw on four parts of it.
            </p>
          </div>

          <ol className="mt-12 grid gap-px overflow-hidden rounded-[8px] border border-rule bg-[var(--line)] md:grid-cols-2" data-testid="tenk-parts">
            {PARTS.map((p, i) => {
              const qs = QIDS.filter((q) => p.re.test(explorer.questions[q]!.location));
              return (
                <li key={i} className="bg-[var(--surface-2)] p-5 sm:p-6">
                  <p className="fig text-[0.75rem] text-signal">{p.item}</p>
                  <h3 className="mt-2 text-[1.1rem] font-medium">{p.title}</h3>
                  <p className="mt-2 text-[0.95rem] text-soft">{p.text}</p>
                  {qs.length ? <p className="fig mt-3 text-[0.75rem] text-muted">Our questions here: {qs.join(', ')}</p> : null}
                </li>
              );
            })}
          </ol>

          <div className="mt-14 grid gap-10 lg:grid-cols-2">
            <div>
              <h3 className="display-s">Official figures and the company&rsquo;s own figures</h3>
              <p className="body mt-3">
                The financial statements follow <Term k="gaap">GAAP</Term>, the official US accounting rules. Companies also report{' '}
                <Term k="non-gaap">non-GAAP</Term> figures that they calculate their own way. Nike&rsquo;s EBIT is one: earnings before interest and taxes,
                built up from net income in a small table in Item 7.
              </p>
              <p className="body mt-3">
                The difference matters for our test. A number can be copied correctly and still be wrong if it carries the wrong label, so our answer key
                records the accounting basis of every expected figure.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-4 sm:gap-6">
              <figure>
                <Photo name="report-costco-segment-note" alt="Costco’s Note 11, segment reporting: revenue, costs and operating income by segment, with United States total revenue highlighted." className="photo-doc photo-contain" ratio={4 / 5} sizes="(min-width: 1024px) 22vw, 45vw" />
                <figcaption className="caption">Costco, Note 11: segment reporting (page 63).</figcaption>
              </figure>
              <figure>
                <Photo name="report-nike-ebit" alt="Nike’s EBIT reconciliation in Item 7: net income plus interest and income tax gives EBIT, highlighted." className="photo-doc photo-contain" ratio={4 / 5} sizes="(min-width: 1024px) 22vw, 45vw" />
                <figcaption className="caption">Nike, Item 7: the non-GAAP EBIT table (printed page 31).</figcaption>
              </figure>
              <p className="caption col-span-2 !mt-0">Rendered from our saved copies. The highlighted rows are our marking, not the companies&rsquo;.</p>
            </div>
          </div>

          <div className="mt-16">
            <h3 className="display-s">Where the answers are in each report</h3>
            <p className="body mt-3 max-w-[44rem]">
              Each tick is a line our answer key points to, placed by its position in the report text. The answers are spread from the first pages to the
              last notes, which is one reason a long report is hard to search. For C04 the ticks mark where we looked and what the report says instead.
            </p>
            <div className="mt-8">
              <AnswerMap companies={mapCompanies} />
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================ paper: preparation */}
      <section id="prepared" className="paper section-pad scroll-mt-14" aria-labelledby="prepared-h">
        <div className="wrap">
          <div className="grid-12 gap-y-6">
            <div className="lg:col-span-6">
              <Label n="03">Preparation</Label>
              <h2 id="prepared-h" className="display-m mt-5">How we prepared the reports</h2>
            </div>
            <p className="body lg:col-span-5 lg:col-start-8 lg:self-end">
              The model never read the reports from the internet during our tests. It read saved copies of the annual reports that we made once and then
              left untouched.
            </p>
          </div>

          <ol className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4" data-testid="prep-steps">
            {STEPS.map((s, i) => (
              <li key={s.title} className="border-t-2 border-[var(--line-strong)] pt-4">
                <p className="flex items-center gap-2 text-signal"><span className="fig text-[0.8rem]">{i + 1}</span><Icon name={s.icon} size={18} aria-hidden="true" /></p>
                <h3 className="mt-3 font-medium">{s.title}</h3>
                <p className="mt-2 text-[0.95rem] text-soft">{s.text}</p>
              </li>
            ))}
          </ol>

          <h3 className="display-s mt-20">The same table, as the SEC shows it and as the model read it</h3>
          <div className="mt-8 grid gap-8 lg:grid-cols-2">
            <figure>
              <p className="label mb-3">Original report: HTML page on SEC EDGAR</p>
              <Photo name="report-costco-income-statement" alt="Costco’s consolidated statements of income as a formatted page, with the fiscal 2026 total revenue row highlighted." className="photo-doc" sizes="(min-width: 1024px) 40vw, 100vw" />
              <figcaption className="caption">Page 37 of Costco&rsquo;s report, rendered from the saved HTML. The highlight is ours.</figcaption>
            </figure>
            <figure>
              <p className="label mb-3">Saved text version: what the model read</p>
              <FilingPage title={`${costco.f.company}, saved text`} lines={statementWindow.lines} totalLines={costco.lines} highlightEvidence />
              <figcaption className="caption max-w-none">
                The same rows in our text file. Layout and colours are gone; the labels, numbers and table structure are kept. Each row is drawn in columns
                here for reading. In the file it is one line, such as <code className="fig break-all">{c.rev ? `| ${c.rev.cells.join(' | ')} |` : ''}</code>
              </figcaption>
            </figure>
          </div>

          <div className="mt-20 grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
            <div>
              <h3 className="display-s">Original report versus saved text</h3>
              <p className="body mt-3">
                Most of the original HTML file is layout and formatting code. The text version keeps what a reader needs and is a fraction of the size, which
                matters because a model is paid for by the token.
              </p>
              <p className="body mt-3">
                We estimated tokens as the number of characters divided by four. Gemini&rsquo;s own count was a little lower: when we sent the entire report
                with a question, it counted the input shown in the last rows, our instructions included.
              </p>
            </div>
            <div>
              <table className="table-set" data-testid="size-table">
                <caption>
                  <span className="flex flex-wrap items-center gap-3"><Chip kind="measured" /><span className="small">Sizes from our manifest file; Gemini&rsquo;s counts from our recorded runs.</span></span>
                </caption>
                <thead>
                  <tr><th scope="col"><span className="sr-only">Measure</span></th><th scope="col">Costco</th><th scope="col">Nike</th></tr>
                </thead>
                <tbody>
                  {manifest ? <tr><th scope="row">Original report (HTML file)</th>{src.map((s) => <td key={s.key}>{s.m ? bytes(s.m.html.bytes) : 'n/a'}</td>)}</tr> : null}
                  <tr><th scope="row">Saved text file</th>{src.map((s) => <td key={s.key}>{s.m ? bytes(s.m.text.bytes) : 'n/a'}</td>)}</tr>
                  {manifest ? <tr><th scope="row">Text as a share of the HTML</th>{src.map((s) => <td key={s.key}>{s.m ? `${Math.round((s.m.text.bytes / s.m.html.bytes) * 100)}%` : 'n/a'}</td>)}</tr> : null}
                  <tr><th scope="row">Characters of text</th>{src.map((s) => <td key={s.key}>{int(s.f.text_chars)}</td>)}</tr>
                  <tr><th scope="row">Lines of text</th>{src.map((s) => <td key={s.key}>{int(s.lines)}</td>)}</tr>
                  <tr><th scope="row">Tables kept</th>{src.map((s) => <td key={s.key}>{int(s.f.text_tables)}</td>)}</tr>
                  <tr><th scope="row">Estimated tokens (characters ÷ 4)</th>{src.map((s) => <td key={s.key}>{int(s.f.approx_tokens)}</td>)}</tr>
                  <tr><th scope="row">Input tokens Gemini counted (report plus instructions)</th><td>{int(measured.costco)}</td><td>{int(measured.nike)}</td></tr>
                </tbody>
              </table>
              <p className="small mt-3">Gemini&rsquo;s counts are averages of the three attempts with the entire report for C01 (Costco) and N01 (Nike).</p>
            </div>
          </div>

          <div className="mt-12 max-w-[56rem]">
            <Advanced title="Checksums and conversion details" hint="For checking our copies">
              <div className="space-y-5 text-[0.92rem] text-soft">
                <p>
                  Anyone can download the same reports with the accession numbers above, convert them with our script and compare checksums. If the text
                  checksum matches, the text is identical to what the model read.
                </p>
                <table className="table-set">
                  <caption className="sr-only">SHA-256 checksums of the saved files</caption>
                  <thead><tr><th scope="col">File</th><th scope="col" className="!text-left">SHA-256 checksum</th></tr></thead>
                  <tbody>
                    {src
                      .flatMap((s) => [...(s.m ? [{ file: s.m.html.file, sha: s.m.html.sha256 }] : []), { file: s.m?.text.file ?? `${s.name}, saved text`, sha: s.f.text_sha256 }])
                      .map((x) => (
                        <tr key={x.file}>
                          <th scope="row" className="fig align-top text-[0.8rem]">{x.file}</th>
                          <td className="fig !whitespace-normal break-all !text-left text-[0.75rem]">{x.sha}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
                {manifest ? (
                  <>
                    <p>
                      Converter: <code className="fig">{manifest.converter.script}</code> (checksum <code className="fig">{manifest.converter.sha256.slice(0, 12)}…</code>),
                      Python {manifest.converter.python}, Beautiful Soup {manifest.converter.beautifulsoup4}, lxml {manifest.converter.lxml}.
                    </p>
                    <p>
                      One thing we noticed: the HTML checksums don&rsquo;t match the ones in our 16 November plan, and each file is 8 bytes longer. Each file
                      ends with a script tag that the SEC adds when it serves the page, which is the likely cause, but the November copies no longer exist, so
                      we couldn&rsquo;t confirm it byte for byte. The converter drops script tags, so this can&rsquo;t affect the text the model read.
                    </p>
                  </>
                ) : null}
              </div>
            </Advanced>
          </div>
        </div>
      </section>

      {/* ================================================================ night: the questions */}
      <section id="questions" className="night section-pad scroll-mt-14" aria-labelledby="questions-h">
        <div className="wrap">
          <div className="grid-12 gap-y-6">
            <div className="lg:col-span-6">
              <Label n="04">The questions</Label>
              <h2 id="questions-h" className="display-m mt-5">The eight questions we asked</h2>
            </div>
            <div className="space-y-4 lg:col-span-5 lg:col-start-8 lg:self-end">
              <p className="body">
                We wrote {QIDS.length} questions: {byScope('costco')} about Costco, {byScope('nike')} about Nike and {byScope('both')} that needs both reports.{' '}
                {QIDS.length - unanswerable.length} have an answer in the reports. {unanswerable.join(', ')} doesn&rsquo;t, on purpose: we wanted to see
                whether the model would say so.
              </p>
              <p className="body">
                Each answer is checked against our <Term k="answer-key">answer key</Term>. The key hasn&rsquo;t been verified by a second person yet, so the
                scores are <Term k="provisional">provisional</Term>.
              </p>
            </div>
          </div>

          <h3 className="display-s mt-14">Six kinds of question</h3>
          <p className="body mt-3 max-w-[44rem]">Each kind tests one thing that often goes wrong when someone reads a financial report quickly.</p>
          <ul className="mt-8 grid gap-px overflow-hidden rounded-[8px] border border-rule bg-[var(--line)] sm:grid-cols-2 lg:grid-cols-3" data-testid="categories">
            {categories.map((k) => (
              <li key={k.key} className="bg-[var(--surface-2)] p-5" data-category={k.key}>
                <h4 className="font-medium">{k.label}</h4>
                <p className="mt-2 text-[0.92rem] text-soft">{k.text}</p>
                <ul className="mt-4 space-y-1.5" aria-label={`${k.label} questions`}>
                  {k.qids.map((q) => (
                    <li key={q} className="grid grid-cols-[2.6rem_1fr] gap-x-2 text-[0.88rem]">
                      <span className="fig text-signal">{q}</span>
                      <span>{QUESTION_SHORT[q] ?? q}</span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>

          <h3 className="display-s mt-16">One question at a time</h3>
          <p className="body mt-3 max-w-[44rem]">
            Choose a question to see its full wording, what makes it tricky, the expected answer and where it is in the report. The arrow keys move between
            the cards.
          </p>
          <div className="mt-8">
            <QuestionBrowser questions={cards} />
          </div>
        </div>
      </section>

      {/* ================================================================ paper: the explorer */}
      <section id="find" className="paper section-pad scroll-mt-14" aria-labelledby="find-h">
        <div className="wrap">
          <div className="grid-12 gap-y-6">
            <div className="lg:col-span-6">
              <Label n="05">In the report text</Label>
              <h2 id="find-h" className="display-m mt-5">Find the answer in the report yourself</h2>
            </div>
            <p className="body lg:col-span-5 lg:col-start-8 lg:self-end">
              This is the part of the report that answers each question, exactly as the model saw it. Click the row you think holds the answer. Rows that only
              look right explain why they aren&rsquo;t.
            </p>
          </div>
          <div className="mt-12">
            <FilingExplorer companies={companies} questions={questions} e2Note={e2Note} />
          </div>
        </div>
      </section>

      {/* ================================================================ night: where next */}
      <section className="night py-16 lg:py-20" aria-labelledby="next-h">
        <div className="wrap grid-12 gap-y-8">
          <h2 id="next-h" className="display-s lg:col-span-4">What we did with the reports and questions</h2>
          <ul className="grid gap-6 sm:grid-cols-3 lg:col-span-8">
            {[
              { href: '/experiments/', title: 'Experiments', text: 'The five ways we gave the model these reports, and the answers it gave.' },
              { href: '/results/', title: 'Results', text: 'Accuracy, cost and response time for each experiment.' },
              { href: '/methodology/', title: 'How it works', text: 'The workflows that sent each question and scored each answer.' },
            ].map((l) => (
              <li key={l.href} className="border-t border-rule pt-4">
                <a href={l.href} className="go">{l.title}</a>
                <p className="mt-1 text-[0.92rem] text-soft">{l.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}

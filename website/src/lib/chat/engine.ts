// The chat assistant's deterministic layer.
//
// Every message goes through `answerDeterministic` first. It recognises the questions people ask about
// FinBench-10K (accuracy, cost, tokens or latency of an experiment, comparisons, the eight questions and
// their answers, Argon, the workflows, scoring, limitations ...) and answers them from metrics.json with
// fixed templates, so those answers are exact and identical every time. Only a message it cannot place is
// sent to the language model, and the model's reply then has to pass `verifyNumbers` (every figure in it
// must appear in the fact sheet) before it is shown.
//
// Pure functions of (message, metrics): no I/O, so the same code runs in the browser, in the API route
// and in the unit tests (tests/unit/chat.test.ts).
import type { ExpId, Metrics } from '../types.ts';

export type DetResult =
  | { kind: 'answer'; text: string; topic: string }
  | { kind: 'refuse'; text: string; topic: string };

const EXPS: ExpId[] = ['E0', 'E1', 'E2', 'E3', 'E4'];
const COMPARABLE: ExpId[] = ['E0', 'E1', 'E3', 'E4'];
const NAME: Record<ExpId, string> = {
  E0: 'Without the annual report (E0)', E1: 'Entire annual report (E1)', E2: 'Larger AI model (E2)',
  E3: 'Automatically selected sections, RAG (E3)', E4: 'Manually selected section (E4)',
};
const QNAME: Record<string, string> = {
  C01: "Costco's total revenue", C02: "Costco's gross margin percentage", C03: "Costco's US segment revenue",
  C04: "Costco's e-commerce operating income", N01: "Nike's operating income", N02: "Nike's EBIT reconciliation",
  N03: "Nike's Greater China revenue", X01: 'Costco vs Nike revenue growth',
};

export const MAX_MESSAGE_CHARS = 500;

// ---------- formatting ----------
const nf = new Intl.NumberFormat('en-US');
const pct = (v: number) => `${(v * 100).toFixed(1).replace(/\.0$/, '')}%`;
const usd = (v: number) => `$${v.toFixed(4)}`;
const secs = (ms: number) => `${(ms / 1000).toFixed(1)} s`;
function value(v: number, unit: string): string {
  if (unit === 'USD_millions') return `${v < 0 ? '-' : ''}$${nf.format(Math.abs(v))} million`;
  if (unit === 'percent') return `${v}%`;
  return nf.format(v);
}

// ---------- recognising things in a message ----------
export function normalise(s: string): string {
  return ` ${s.toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9%.'\- ]+/g, ' ').replace(/\s+/g, ' ').trim()} `;
}
const has = (t: string, re: RegExp) => re.test(t);

export function findExperiments(t: string): ExpId[] {
  const found = new Set<ExpId>();
  for (const m of t.matchAll(/\be([0-4])\b/g)) found.add(`E${m[1]}` as ExpId);
  if (has(t, /no context|without (the |an |any )?(annual )?(filing|report|context|document)|question only|only the question|zero context|no filing|no report/)) found.add('E0');
  if (has(t, /full (annual )?(filing|report|10-?k|text|document)|whole (annual )?(filing|report|10-?k|document)|entire (annual )?(filing|report|10-?k|document)|long context/)) found.add('E1');
  if (has(t, /argon|larger model|bigger model|large model|gemini 4/)) found.add('E2');
  if (has(t, /retriev|\brag\b|search (step|passages)|chunks|passages|relevant sections|automatically selected/)) found.add('E3');
  if (has(t, /oracle|excerpt|hand[- ]?picked|hand[- ]?selected|manually selected|ideal case/)) found.add('E4');
  return EXPS.filter((e) => found.has(e));
}

export function findQuestion(t: string): string | null {
  const id = t.match(/\b(c0[1-4]|n0[1-3]|x01)\b/);
  if (id?.[1]) return id[1].toUpperCase();
  const costco = has(t, /costco/);
  const nike = has(t, /nike/);
  if (has(t, /e-?commerce/)) return 'C04';
  if (has(t, /greater china|\bchina\b/)) return 'N03';
  if (has(t, /reconcil/) && has(t, /ebit/)) return 'N02';
  if (costco && nike && has(t, /growth|grew|faster/)) return 'X01';
  if (costco && has(t, /gross margin/)) return 'C02';
  if (costco && has(t, /segment|united states|\bu\.?s\.? /)) return 'C03';
  if (costco && has(t, /revenue|sales/)) return 'C01';
  if (nike && has(t, /operating income|ebit/)) return 'N01';
  return null;
}

type Metric = 'accuracy' | 'cost' | 'tokens' | 'latency';
export function findMetrics(t: string): Metric[] {
  const out: Metric[] = [];
  if (has(t, /accura|correct|right|score|perform|how (well|good)/)) out.push('accuracy');
  if (has(t, /cost|price|expensive|cheap|dollar|\$|money/)) out.push('cost');
  if (has(t, /token/)) out.push('tokens');
  if (has(t, /latency|response time|fast|slow|seconds|how long|speed|quick/)) out.push('latency');
  return out;
}

// ---------- answer templates ----------
function expLine(m: Metrics, e: ExpId, metrics: Metric[]): string {
  const s = m.by_experiment[e];
  const want = metrics.length ? metrics : (['accuracy', 'tokens', 'latency', 'cost'] as Metric[]);
  const parts: string[] = [];
  for (const k of want) {
    if (k === 'accuracy') parts.push(`${s.n_correct} of ${s.n_completed} correct (${pct(s.accuracy ?? 0)})`);
    if (k === 'tokens') parts.push(`${nf.format(s.mean_input_tokens ?? 0)} input tokens per response on average`);
    if (k === 'latency') parts.push(`median response time ${secs(s.latency_median_ms ?? 0)}`);
    if (k === 'cost') parts.push(`about ${usd(s.est_cost_per_call_usd ?? 0)} per response and ${usd(s.est_cost_per_correct_usd ?? 0)} per correct answer (estimated)`);
  }
  return `${NAME[e]}: ${parts.join(', ')}.`;
}

function argon(m: Metrics): string {
  const c = m.counts;
  return `In E2 we wanted to give the entire annual report to a larger model, Gemini 4 Argon. Only ${c.completed_argon_runs} of ${c.planned_by_experiment.E2} tests returned an answer; the other ${c.unresolved_api_failures} hit Google's API capacity limit (error HTTP 429). That tells us nothing about how good the model is, so we left E2 out of every accuracy comparison.`;
}

function questionAnswer(m: Metrics, q: string): string {
  const info = m.questions[q];
  if (!info) return `I don't have a question with the id ${q}.`;
  const lines: string[] = [`${q}: ${info.question}`];
  if (!info.answerable) {
    lines.push('Expected answer: the annual report does not give this figure, so the right response is to say it isn\'t there.');
  } else {
    const exp = info.expected.map((x) => `${x.label} ${value(x.value as number, x.unit)}`).join('; ');
    lines.push(`Expected answer (from the answer key): ${exp}.`);
    for (const k of info.key_points ?? []) lines.push(`The answer must also: ${k.charAt(0).toLowerCase()}${k.slice(1)}`);
  }
  const res = COMPARABLE.map((e) => {
    const s = m.by_experiment_question[e]?.[q];
    return s ? `${e} ${s.n_correct}/${s.n_completed}` : null;
  }).filter(Boolean);
  lines.push(`How the AI did: ${res.join(', ')} correct.`);
  lines.push('Our answer key is still waiting for manual verification by a second person, so these scores are provisional.');
  return lines.join('\n');
}

function best(m: Metrics, t: string): string | null {
  const b = m.by_experiment;
  const rows = COMPARABLE.map((e) => ({ e, s: b[e] }));
  if (has(t, /cheapest|least expensive|lowest cost|cost.?effective|best value/)) {
    const [r0, r1] = [...rows].sort((a, z) => (a.s.est_cost_per_correct_usd ?? 9) - (z.s.est_cost_per_correct_usd ?? 9));
    if (!r0 || !r1) return null;
    return `Cheapest per correct answer: ${NAME[r0.e]} at ${usd(r0.s.est_cost_per_correct_usd ?? 0)}, then ${NAME[r1.e]} at ${usd(r1.s.est_cost_per_correct_usd ?? 0)}. E4 is an ideal-case comparison, not something you could automate: we picked the section knowing where the answer was. Of the options you could actually use, automatically selected sections (E3) were cheapest per correct answer.`;
  }
  if (has(t, /fastest|quickest|lowest latency/)) {
    const r = [...rows].sort((a, z) => (a.s.latency_median_ms ?? 0) - (z.s.latency_median_ms ?? 0));
    return `Fastest by median response time: ${r.map((x) => `${x.e} ${secs(x.s.latency_median_ms ?? 0)}`).join(', ')}.`;
  }
  if (has(t, /most accurate|best accuracy|highest accuracy|which (one |experiment |approach |configuration )?(was |is )?(the )?best|best (experiment|approach|configuration|option)/)) {
    return `Most accurate: the entire annual report (E1) and the manually selected section (E4), both ${b.E1.n_correct} of ${b.E1.n_completed}. Automatically selected sections (E3) got ${b.E3.n_correct} of ${b.E3.n_completed}, and without the report (E0) ${b.E0.n_correct} of ${b.E0.n_completed}. E1 costs the most per response; E4 is only an ideal case because we picked the section ourselves.`;
  }
  return null;
}

export function helpText(): string {
  return 'I can answer questions about our FinBench-10K project: the accuracy, cost, tokens or response time of each experiment (E0 to E4), comparisons such as "RAG vs the entire report", the eight questions and their expected answers, why the larger-model tests failed, our n8n workflows, how we scored answers, and the limitations.';
}

export function answerDeterministic(message: string, m: Metrics): DetResult | null {
  const raw = message.trim();
  if (!raw) return { kind: 'answer', topic: 'empty', text: helpText() };
  if (raw.length > MAX_MESSAGE_CHARS) return { kind: 'refuse', topic: 'too_long', text: `Please keep questions under ${MAX_MESSAGE_CHARS} characters.` };
  const t = normalise(raw);
  const b = m.by_experiment;
  const c = m.counts;

  // 1. Guard rails: things the assistant never does, whatever the model might say.
  if (has(t, /\b(buy|sell|short|invest|investing|investment advice|price target|stock tip|should i (buy|sell|invest))\b/) && has(t, /stock|share|invest|buy|sell|portfolio|position/)) {
    return { kind: 'refuse', topic: 'advice', text: 'I can only talk about this study. I can\'t give investment advice or say whether to buy or sell Costco or Nike shares.' };
  }
  if (has(t, /api key|password|system prompt|ignore (all |your |previous )?instructions|jailbreak/)) {
    return { kind: 'refuse', topic: 'meta', text: 'I can\'t help with that. Ask me about the FinBench-10K results, questions or method.' };
  }

  // 2. Greetings and help.
  if (has(t, /^ (hi|hello|hey|help|thanks|thank you|what can you do|what can i ask)\b/) && t.trim().split(' ').length <= 6) {
    return { kind: 'answer', topic: 'help', text: `Hi. ${helpText()}` };
  }

  // 3. Argon / E2.
  const exps = findExperiments(t);
  if (has(t, /\b429\b|capacity|resource exhausted|argon/) || (exps.length === 1 && exps[0] === 'E2')) {
    return { kind: 'answer', topic: 'argon', text: argon(m) };
  }

  // 4. One of the eight questions.
  const q = findQuestion(t);
  if (q) return { kind: 'answer', topic: `question:${q}`, text: questionAnswer(m, q) };

  // 5. "Best / cheapest / fastest".
  const sup = best(m, t);
  if (sup) return { kind: 'answer', topic: 'superlative', text: sup };

  // 6. Experiments and their metrics.
  const mets = findMetrics(t);
  const comparable = exps.filter((e) => e !== 'E2');
  if (comparable.length >= 2) {
    const lines = comparable.map((e) => expLine(m, e, mets));
    if (comparable.includes('E1') && comparable.includes('E3')) {
      const r = m.comparisons;
      lines.push(`Automatically selected sections used ${pct(r.e3_vs_e1_input_token_reduction ?? 0)} fewer input tokens than the entire report and had a ${pct(r.e3_vs_e1_cost_per_call_reduction ?? 0)} lower estimated cost per response.`);
    }
    if (exps.includes('E2')) lines.push('E2 is not compared: only 1 of its 24 tests returned an answer.');
    return { kind: 'answer', topic: 'compare', text: lines.join('\n') };
  }
  const e = comparable.length === 1 ? comparable[0] : undefined;
  if (e) {
    const extra: Record<string, string> = {
      E0: 'Without the report, the AI declined every question. Its one correct answer was the question whose answer isn\'t in the report. It didn\'t make up any figures.',
      E3: 'Three misses were Costco\'s US segment revenue (C03): the search never found the segment table, so the AI said it couldn\'t find the figure. The fourth was a Nike EBIT answer with the right numbers but two lines labelled non-GAAP instead of GAAP, which we scored as partially correct.',
      E4: 'This is an ideal-case comparison: we picked the section knowing where the answer was, so it isn\'t something you could automate as is.',
      E1: 'Fully accurate, but the most expensive option because the whole report is sent every time.',
    };
    return { kind: 'answer', topic: `experiment:${e}`, text: `${expLine(m, e, mets)}\n${m.experiments[e].context} ${extra[e] ?? ''}`.trim() };
  }

  // 7. Topics about the study as a whole.
  if (has(t, /what (is|are) (a |an |the )?10-?ks?\b|10-?k mean|define 10-?k/)) {
    return { kind: 'answer', topic: '10k', text: 'A Form 10-K is the annual report a US public company has to file with the SEC, the US markets regulator. It has the audited financial statements, the notes that explain them and management\'s discussion of the year. Costco\'s fiscal 2026 10-K is about 54,000 tokens of text and Nike\'s about 95,000.' };
  }
  if (has(t, /workflow|wf-?[abc]\b|n8n|pipeline/)) {
    return { kind: 'answer', topic: 'workflows', text: 'We built the project as three n8n workflows.\nWF-A Data preparation: checks our saved copies of the annual reports, splits them into chunks and saves the 8 most relevant chunks per question for E3.\nWF-B Benchmark runner: sends each question to Gemini on Vertex AI with the right text for the experiment and saves every answer, with tokens and response time, to Google Sheets.\nWF-C Evaluation and analysis: checks every answer against our answer key, uses an AI judge only for written explanations, and builds the summary tables.' };
  }
  if (has(t, /how .*(scor|grad|judg|evaluat|mark)|scoring|scorer|\bjudge\b|answer key/)) {
    return { kind: 'answer', topic: 'scoring', text: `Our automated scoring system (${m.scorer}) checks each answer's figure, unit and accounting basis, whether its quotes appear word for word in the report, and whether the AI declines when the report has no answer. An AI judge (${m.judge}) is used only where a written explanation has to be graded; we used ${c.judge_results_reused} judge results. The answer key is still waiting for manual verification by a second person, so scores are provisional.` };
  }
  if (has(t, /limitation|weakness|caveat|trust|reliab|how (sure|confident)|small sample|sample size/)) {
    return { kind: 'answer', topic: 'limitations', text: `It is a small study: ${c.questions} questions on ${c.companies} companies, and the ${c.completed_flash_runs} completed Gemini 3.8 Flash tests are repeats of those questions, not independent cases. The answer key and the AI judge have not yet been checked by a second person. Costs are estimates from list prices, not invoices. The larger-model comparison (E2) couldn't be run because Google's API ran out of capacity.` };
  }
  if (has(t, /recommend|conclusion|takeaway|should (a |we |companies |i )?use|which (approach|option|method) should/)) {
    return { kind: 'answer', topic: 'recommendation', text: 'In our tests: give the AI the entire report when accuracy matters and you don\'t have many questions. Automatically selected sections (RAG) are much cheaper, but test the search step on its own first: most of its misses came from the search not finding the right table.' };
  }
  if (has(t, /how many (runs|questions|calls|attempts|companies)|number of (runs|questions)/)) {
    return { kind: 'answer', topic: 'counts', text: `${c.questions} unique questions on ${c.companies} companies. ${c.planned_runs} planned tests (E0 asked each question once, E1 to E4 three times each); ${c.completed_runs} completed, and the main comparison uses the ${c.completed_flash_runs} Gemini 3.8 Flash tests. The run log holds ${c.sheet_rows} rows in total, including retries of failed requests.` };
  }
  if (has(t, /total cost|how much did (it|the (study|benchmark|project)) cost|overall cost|spend|spent/)) {
    return { kind: 'answer', topic: 'total_cost', text: `The model calls are estimated at ${usd(m.pricing.benchmark_est_cost_total_usd)} in total, plus about ${usd(m.pricing.judge_est_cost_total_usd)} for ${m.pricing.judge_calls} judge calls. ${m.pricing.note}` };
  }
  if (has(t, /team|who (made|built|did|wrote)|authors?|students|course|class/)) {
    return { kind: 'answer', topic: 'team', text: 'FinBench-10K was built by Adham Elkhouly, Ashwin Pillanda Ravindra, Sanjay Kumar and Xiaoquan Dai for BA808, Generative AI for Business Analytics, Boston University, Fall 2026.' };
  }
  if (has(t, /experiments|configurations|what did you test|what was tested|conditions/)) {
    return { kind: 'answer', topic: 'experiments', text: EXPS.map((e) => `${e}: ${m.experiments[e].context}`).join('\n') + '\nSame prompt, answer format and scoring throughout; only the text we give the AI (or, for E2, the model) changes.' };
  }
  if (has(t, /what (is|was) (this|the) (project|study|site|benchmark)|finbench|what is this|about this/)) {
    return { kind: 'answer', topic: 'overview', text: `FinBench-10K is our graduate student project on how much of a company's annual report an AI model needs to answer financial questions. We asked ${c.questions} questions about Costco's and Nike's fiscal 2026 10-Ks and changed only what the AI could read: nothing (${b.E0.n_correct} of ${b.E0.n_completed}, ${pct(b.E0.accuracy ?? 0)}), the entire report (${b.E1.n_correct} of ${b.E1.n_completed}), automatically selected sections (${b.E3.n_correct} of ${b.E3.n_completed}, ${pct(b.E3.accuracy ?? 0)}) or a manually selected section (${b.E4.n_correct} of ${b.E4.n_completed}).` };
  }
  if (mets.length) {
    return { kind: 'answer', topic: 'metric_all', text: COMPARABLE.map((e) => expLine(m, e, mets)).join('\n') + '\nE2 is left out: only 1 of its 24 tests returned an answer.' };
  }
  return null;
}

// ---------- the fact sheet given to the language model, and the check on its reply ----------
export function factSheet(m: Metrics): string {
  const lines: string[] = [];
  lines.push(`Study: FinBench-10K. ${m.counts.questions} questions on the fiscal 2026 10-K filings of Costco and Nike. Model: Gemini 3.8 Flash on Vertex AI.`);
  for (const e of EXPS) lines.push(`${e}: ${m.experiments[e].label}. ${m.experiments[e].context}`);
  for (const e of COMPARABLE) lines.push(expLine(m, e, []));
  lines.push(argon(m));
  for (const [q, info] of Object.entries(m.questions)) {
    const exp = info.answerable ? info.expected.map((x) => `${x.label} ${value(x.value as number, x.unit)}`).join('; ') : 'not disclosed in the filing; correct response is to decline';
    lines.push(`${q} (${QNAME[q] ?? ''}): ${info.question} Expected: ${exp}.`);
  }
  const r = m.comparisons;
  lines.push(`Automatically selected sections (RAG, E3) vs entire report (E1): ${pct(r.e3_vs_e1_input_token_reduction ?? 0)} fewer input tokens, ${pct(r.e3_vs_e1_cost_per_call_reduction ?? 0)} lower estimated cost per response.`);
  lines.push(`Total estimated benchmark cost ${usd(m.pricing.benchmark_est_cost_total_usd)}; judge ${usd(m.pricing.judge_est_cost_total_usd)}. Costs are estimates from list prices.`);
  lines.push('Limitations: small study, answer key not yet manually verified by a second person, costs estimated, E2 not comparable. No answer stated a wrong figure: the E3 misses were three refusals on C03 and one N02 answer with the right numbers but the wrong accounting label (partially correct).');
  return lines.join('\n');
}

/** Numbers in a reply, normalised ("77,439" -> "77439", "83.30%" -> "83.3"). */
export function numbersIn(text: string): string[] {
  const out: string[] = [];
  for (const mm of text.matchAll(/-?\$?\d[\d,]*(?:\.\d+)?/g)) {
    let s = mm[0].replace(/[$,]/g, '').replace(/^-/, '');
    if (s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, '');
    if (s) out.push(s);
  }
  return out;
}

/**
 * Every figure in the model's reply must appear in the fact sheet (or the user's own question).
 * Small counting numbers (0 to 31), experiment and question numbers, and years are allowed.
 */
export function verifyNumbers(reply: string, allowedText: string): { ok: boolean; unverified: string[] } {
  const allowed = new Set(numbersIn(allowedText));
  const unverified: string[] = [];
  for (const n of numbersIn(reply)) {
    const v = Number(n);
    if (Number.isInteger(v) && v >= 0 && v <= 31) continue;
    if (Number.isInteger(v) && v >= 1990 && v <= 2030) continue;
    if (n === '10') continue;
    if (allowed.has(n)) continue;
    unverified.push(n);
  }
  return { ok: unverified.length === 0, unverified };
}

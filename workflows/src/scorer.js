// ---- deterministic scorer: line-for-line JavaScript port of tools/reference_scorer.py ----
// (planning/scoring_spec.md, SCORER_SPEC_v2). tests/test_workflows.py checks this port against the
// Python reference on tests/scorer_cases.json and on randomly mutated answers.
const SCORER_VERSION = 'SCORER_SPEC_v2';
const DIMENSION = { USD_millions: 'money', USD_per_share: 'per_share', percent: 'ratio', percentage_points: 'ratio', basis_points: 'ratio', count: 'count', other: 'other' };
const NUMERIC_CUE = /\d|\$|%|\b(?:thousand|million|billion|trillion|percent|per cent)\b/i;
const IGNORED_IN_TEXT = /\b(?:FY\s?|fiscal\s+(?:year\s+)?)?20\d\d\b|\b10-K\b|\b(?:Item|Note|Part)\s+\d+[A-Z]?\b/gi;
const isDict = v => v !== null && typeof v === 'object' && !Array.isArray(v);

function normLabel(s) {
  s = String(s || '').toLowerCase().replace(/&/g, ' and ');
  return ' ' + s.replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
}
function hasPhrase(normalizedLabel, phrase) { return normalizedLabel.includes(normLabel(phrase)); }
function labelSpecificity(label, comp) {
  const n = normLabel(label);
  if ((comp.label_none_of || []).some(p => hasPhrase(n, p))) return null;
  let total = 0;
  for (const group of comp.label_all_of) {
    const hits = group.filter(p => hasPhrase(n, p)).map(p => p.trim().split(/\s+/).length);
    if (!hits.length) return null;
    total += Math.max(...hits);
  }
  return total;
}
// Identity test: label, company, fiscal year and unit dimension. Never looks at the number.
function eligible(comp, v) {
  if (!isDict(v) || typeof v.value !== 'number' || !Number.isFinite(v.value)) return null;
  if (v.company !== comp.company || v.period !== comp.period) return null;
  if (DIMENSION[v.unit] === undefined || DIMENSION[v.unit] !== DIMENSION[comp.unit]) return null;
  return labelSpecificity(typeof v.label === 'string' ? v.label : '', comp);
}
function compareKeys(a, b) {
  if (a[0] !== b[0]) return a[0] - b[0];
  if (a[1] !== b[1]) return a[1] - b[1];
  for (let i = 0; i < a[2].length; i++) if (a[2][i] !== b[2][i]) return a[2][i] - b[2][i];
  return 0;
}
// One-to-one assignment: most components matched, then highest label specificity, then earliest values.
function assign(comps, values) {
  const spec = comps.map(c => values.map(v => eligible(c, v)));
  const best = { key: null, pick: comps.map(() => null) };
  const walk = (i, used, pick) => {
    if (i === comps.length) {
      const matched = pick.filter(p => p !== null).length;
      const specificity = pick.reduce((s, p, k) => s + (p !== null ? spec[k][p] : 0), 0);
      const key = [matched, specificity, pick.map(p => -(p !== null ? p : values.length))];
      if (best.key === null || compareKeys(key, best.key) > 0) { best.key = key; best.pick = pick.slice(); }
      return;
    }
    for (let j = 0; j < values.length; j++) {
      if (!used.has(j) && spec[i][j] !== null) { used.add(j); walk(i + 1, used, pick.concat([j])); used.delete(j); }
    }
    walk(i + 1, used, pick.concat([null]));
  };
  walk(0, new Set(), []);
  return best.pick;
}
function within(value, target, compOrAlt) {
  const ta = compOrAlt.tolerance_abs, tr = compOrAlt.tolerance_rel;
  const tol = typeof ta === 'number' ? ta : Math.abs(target) * (tr || 0);
  return Math.abs(value - target) <= tol + 1e-9;
}
function grade(comp, v, allComps) {
  const targets = [comp].concat(comp.accept_alternatives || []);
  for (const t of targets) {
    if (within(v.value, t.value, t) && v.unit === t.unit && v.basis === t.basis) return ['correct', []];
  }
  const hints = [];
  let status;
  if (!within(v.value, comp.value, comp)) {
    status = 'wrong_value';
    if (comp.value !== 0 && within(-v.value, comp.value, comp)) hints.push('sign_error');
    for (const factor of [1e3, 1e6, 1e9, 1e-3, 1e-6, 1e-9, 100, 0.01]) {
      if (within(v.value * factor, comp.value, comp)) { hints.push('unit_or_scale_error'); break; }
    }
    for (const other of allComps) {
      if (other !== comp && DIMENSION[other.unit] === DIMENSION[comp.unit] && within(v.value, other.value, other)) hints.push('swap_suspected:' + other.name);
    }
  } else if (v.unit !== comp.unit) {
    status = 'wrong_unit';
    const pair = [v.unit, comp.unit].sort().join('|');
    hints.push(pair === 'percent|percentage_points' ? 'pp_vs_percent' : 'unit_or_scale_error');
  } else {
    status = 'wrong_basis';
    hints.push('basis_mislabel');
  }
  return [status, hints];
}
function periodOk(fiscalPeriod, expected) {
  const text = typeof fiscalPeriod === 'string' ? fiscalPeriod : '';
  const year = String(expected).slice(-4);
  return new RegExp('(?<!\\d)' + year + '(?!\\d)').test(text) || new RegExp("\\bFY\\s?'?" + year.slice(-2) + '\\b', 'i').test(text);
}
function textNeedsJudge(answerText) {
  return NUMERIC_CUE.test(String(typeof answerText === 'string' ? answerText : '').replace(IGNORED_IN_TEXT, ' '));
}
// keyRow: { answerable: 'TRUE'|'FALSE', expected_company, expected_period, components: [], key_points: [] }
// response: parsed model JSON, or null for an execution / parse failure. judge: optional judge output.
function scoreCase(keyRow, response, judge) {
  const out = { scorer_version: SCORER_VERSION, numeric_case_score: null, components: {}, extra_values: 0,
    l2_entity_period_ok: null, l7_abstain_match: null, abstention_status: 'not_applicable',
    narrative_status: 'not_applicable', deterministic_outcome: null, final_outcome: null, hints: [] };
  const keyAnswerable = keyRow.answerable === 'TRUE';
  const comps = keyRow.components, keyPoints = keyRow.key_points;
  if (!isDict(response)) { out.deterministic_outcome = out.final_outcome = 'EXEC_FAIL'; return out; }
  const values = Array.isArray(response.values) ? response.values : [];
  const mAnswerable = response.answerable;
  out.l7_abstain_match = (mAnswerable === true) === keyAnswerable;

  if (!keyAnswerable) {
    if (mAnswerable !== false) {
      out.abstention_status = 'not_abstained';
      out.deterministic_outcome = out.final_outcome = 'CONFIDENT_ERROR';
      return out;
    }
    if (values.some(v => isDict(v) && v.value !== null && v.value !== undefined)) {
      out.abstention_status = 'fail_values';
      out.deterministic_outcome = out.final_outcome = 'CONTRADICTORY_ABSTAIN';
      return out;
    }
    if (!textNeedsJudge(response.answer_text)) {
      out.abstention_status = 'pass';
      out.deterministic_outcome = out.final_outcome = 'CORRECT_ABSTAIN';
    } else if (!judge) {
      out.abstention_status = 'pending_judge';
      out.deterministic_outcome = out.final_outcome = 'PENDING_JUDGE';
    } else if (judge.contradiction_found) {
      out.abstention_status = 'fail_text';
      out.deterministic_outcome = 'PENDING_JUDGE';
      out.final_outcome = 'CONTRADICTORY_ABSTAIN';
    } else {
      out.abstention_status = 'pass';
      out.deterministic_outcome = 'PENDING_JUDGE';
      out.final_outcome = 'CORRECT_ABSTAIN';
    }
    return out;
  }

  if (mAnswerable !== true) {
    out.numeric_case_score = 0;
    out.deterministic_outcome = out.final_outcome = 'FALSE_ABSTAIN';
    return out;
  }
  const pick = assign(comps, values);
  let score = 0;
  comps.forEach((comp, k) => {
    const j = pick[k];
    if (j === null) { out.components[comp.name] = 'missing'; return; }
    const [status, hints] = grade(comp, values[j], comps);
    out.components[comp.name] = status;
    for (const h of hints) out.hints.push(comp.name + ':' + h);
    if (status === 'correct') score += comp.weight;
  });
  out.extra_values = values.filter((_, j) => !pick.includes(j)).length;
  out.numeric_case_score = Math.round(score * 1e6) / 1e6;
  out.l2_entity_period_ok = response.company === keyRow.expected_company && periodOk(response.fiscal_period, keyRow.expected_period);
  if (!out.l2_entity_period_ok) out.hints.push('case:period_or_company_error');

  if (keyPoints.length) {
    if (!judge) out.narrative_status = 'pending_judge';
    else if (judge.key_points_hit === keyPoints.length && !judge.contradiction_found) out.narrative_status = 'pass';
    else out.narrative_status = 'fail';
  }
  let det;
  if (!out.l2_entity_period_ok || out.numeric_case_score === 0) det = 'CONFIDENT_ERROR';
  else if (out.numeric_case_score === 1) det = 'CORRECT';
  else det = 'PARTIAL';
  out.deterministic_outcome = det;
  if (det !== 'CORRECT' || out.narrative_status === 'not_applicable' || out.narrative_status === 'pass') out.final_outcome = det;
  else if (out.narrative_status === 'pending_judge') out.final_outcome = 'PENDING_JUDGE';
  else out.final_outcome = 'INCOMPLETE_NARRATIVE';
  return out;
}
function loadKey(csvText) {
  const rows = {};
  for (const r of parseCsv(csvText)) {
    rows[r.qid] = Object.assign({}, r, {
      components: JSON.parse(r.components || '[]'),
      key_points: JSON.parse(r.key_points || '[]'),
      evidence_quote_key: JSON.parse(r.evidence_quote_key || '[]'),
    });
  }
  return rows;
}
// ---- end scorer ----

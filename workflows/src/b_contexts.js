// WF-B · Assemble Contexts
// Holds the frozen filing texts ONCE. The request body is assembled from here at call
// time (see the "Call Vertex AI" body expression), so run items stay small.
//@include shared
const cfg = $('Experiment Configuration').first().json;
pinnedCommit(cfg.github_base_url);
const manifest = asJson($('Load Manifest').first().json, 'Load Manifest');
const costco = asText($('Load Costco Filing').first().json, 'Load Costco Filing');
const nike = asText($('Load Nike Filing').first().json, 'Load Nike Filing');

// Runbook node 7: assert the text lengths equal the MANIFEST values before any model call.
const texts = { costco, nike };
const chars = {};
for (const filing of manifest.filings || []) {
  const key = String(filing.text.file).split('/').pop().split('_')[0];
  if (!(key in texts)) continue;
  chars[key] = texts[key].length;
  if (texts[key].length !== filing.text.chars) {
    throw new Error(`Frozen text for ${key} has ${texts[key].length} characters; MANIFEST.json says ${filing.text.chars}. The pinned commit and the manifest disagree.`);
  }
}
if (chars.costco === undefined || chars.nike === undefined) throw new Error('MANIFEST.json does not list both frozen texts.');

// Cross-company questions get both filings with the runbook's two header lines (§7.3).
const both = '=== COSTCO 10-K FY2026 ===\n' + costco + '\n\n=== NIKE 10-K FY2026 ===\n' + nike;
return [{ json: { costco, nike, both, chars: { costco: costco.length, nike: nike.length, both: both.length } } }];

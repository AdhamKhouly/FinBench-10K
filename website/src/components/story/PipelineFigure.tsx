import type { SceneFacts } from './sceneTextures';

const LIT = [3, 9, 12, 18, 22, 27, 33, 38, 41, 30, 6, 46];
const MISS = 44;
const PAPER = '#ffffff';
/** The AI flow (cobalt accent). */
const LEDGER = '#6f9bff';
/** The highlighter on the answer row of the report page. */
const HIGHLIGHT = '#f5b83d';
const GOOD = '#5fd0a0';
/** The passage the search missed. */
const AMBER = '#ff8f80';
const INK = '#0b0f14';

/** Static drawing of the pipeline: the same six steps as the 3D scene, including the passage retrieval
 *  missed. Used as the poster while the 3D scene loads and as the fallback when WebGL is unavailable or
 *  reduced motion is requested. */
export function PipelineFigure({ active = -1, topK, facts, className = '' }: { active?: number; topK: number; facts: SceneFacts; className?: string }) {
  const lit = new Set(LIT.slice(0, topK));
  const all = active < 0;
  const on = (...steps: number[]) => (all || steps.includes(active) ? 1 : 0.32);
  const picked = all || active >= 2; // the selection is known from step 3 on
  const scored = all || active === 5;
  const cap = 'text-[13px] [font-family:var(--font-sans)] fill-[#b8c2ce]';
  const num = 'fill-[#8fb0ff] [font-family:var(--font-mono)]';
  const mono = '[font-family:var(--font-mono)]';
  const rows: [string, string, string][] = [
    ['answerable:', 'true', '#b8c2ce'],
    ['value:', String(facts.value), LEDGER],
    ['unit:', facts.unit, PAPER],
    ['basis:', facts.basis, PAPER],
    ['evidence:', `"${facts.evidence}"`, '#b8c2ce'],
  ];
  return (
    <svg viewBox="0 0 640 492" role="img" aria-labelledby="pf-t pf-d" className={`h-auto w-full ${className}`} data-testid="pipeline-static">
      <title id="pf-t">How a question about the annual report becomes a scored answer</title>
      <desc id="pf-d">
        A page of the annual report with the row {facts.target} highlighted is cut into chunks. A search keeps the {topK} closest to the question and sends them to
        the AI model, which returns a structured answer: value {facts.value}, unit {facts.unit}, basis {facts.basis}, with the table row quoted as evidence. The
        automated scoring system checks whether it should have answered, the value, unit, basis and quote, and marks the answer {facts.outcome.toLowerCase()}. One
        chunk is outlined in red: for question {facts.missedQid}, the search did not return the segment table.
      </desc>
      <defs>
        <marker id="pf-a" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">
          <path d="M0 0l8 4-8 4z" fill={LEDGER} />
        </marker>
        <radialGradient id="pf-g">
          <stop offset="0" stopColor={LEDGER} stopOpacity="0.55" />
          <stop offset="1" stopColor={LEDGER} stopOpacity="0" />
        </radialGradient>
        <pattern id="pf-grid" width="24" height="24" patternUnits="userSpaceOnUse">
          <path d="M24 0H0V24" fill="none" stroke="#253041" strokeWidth="0.6" />
        </pattern>
        <radialGradient id="pf-fade" cx="0.5" cy="0.5" r="0.6">
          <stop offset="0.3" stopColor="#fff" stopOpacity="0.9" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <mask id="pf-m">
          <rect width="640" height="492" fill="url(#pf-fade)" />
        </mask>
      </defs>
      <rect width="640" height="492" fill="url(#pf-grid)" mask="url(#pf-m)" opacity="0.7" />

      {/* 1: the filing */}
      <g opacity={on(0)}>
        <text x="30" y="30" className={cap}><tspan className={num}>1 </tspan>The annual report</text>
        {[3, 2, 1].map((i) => (
          <rect key={i} x={30 + i * 5} y={44 + i * 4} width="150" height="190" rx="2" fill={PAPER} opacity={1 - i * 0.2} stroke={INK} strokeWidth="1" />
        ))}
        <rect x="30" y="44" width="150" height="190" rx="2" fill={PAPER} stroke={INK} strokeWidth="1" />
        <rect x="42" y="57" width="66" height="3" fill="#14110f" opacity="0.45" />
        <rect x="42" y="67" width="112" height="6" fill="#14110f" opacity="0.85" />
        <rect x="42" y="82" width="126" height="1" fill="#14110f" opacity="0.3" />
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
          const y = 92 + i * 16;
          if (i === 3) {
            return (
              <g key={i}>
                <rect x="36" y={y - 3} width="138" height="14" fill={HIGHLIGHT} opacity="0.85" />
                <rect x="36" y={y - 3} width="2.5" height="14" fill="#8a5a00" />
                <text x="42" y={y + 7.5} className="fill-[#0b0f14] text-[9px] font-semibold [font-family:var(--font-sans)]">{facts.target}</text>
                <text x="168" y={y + 7.5} textAnchor="end" className={`fill-[#0b0f14] text-[9px] font-medium ${mono}`}>{facts.value.toLocaleString('en-US')}</text>
              </g>
            );
          }
          const head = i === 0 || i === 4;
          return (
            <g key={i} opacity={head ? 0.6 : 0.3} fill="#14110f">
              <rect x="42" y={y + 2} width={head ? 40 : [0, 46, 62, 0, 0, 58, 74, 52][i]} height="4" />
              {head ? null : <rect x="140" y={y + 2} width="28" height="4" />}
            </g>
          );
        })}
      </g>
      <path d="M194 136h34" stroke={LEDGER} strokeWidth="1.5" markerEnd="url(#pf-a)" />

      {/* 2 and 3: chunks, and the few that retrieval keeps */}
      <g opacity={on(1, 2)}>
        <text x="244" y="30" className={cap}><tspan className={num}>2 </tspan>Cut into chunks</text>
        <text x="598" y="30" textAnchor="end" className={cap} opacity={picked ? 1 : 0.4}><tspan className={num}>3 </tspan>Closest {topK} kept</text>
        {Array.from({ length: 48 }, (_, i) => {
          const x = 244 + (i % 8) * 45;
          const y = 52 + Math.floor(i / 8) * 26;
          const sel = picked && lit.has(i);
          const miss = picked && i === MISS;
          return (
            <g key={i}>
              <rect x={x} y={y} width="39" height="20" rx="1.5" fill={sel ? LEDGER : miss ? '#3a1d1a' : PAPER} opacity={sel || miss || !picked ? 1 : 0.22} />
              <g fill={miss ? AMBER : '#14110f'} opacity={sel || !picked ? 0.45 : miss ? 0.7 : 0.12}>
                <rect x={x + 4} y={y + 5} width={[30, 24, 28][i % 3]} height="2.5" />
                <rect x={x + 4} y={y + 11.5} width={[18, 29, 22][i % 3]} height="2.5" />
              </g>
            </g>
          );
        })}
        {picked ? (
          <g>
            <rect x={244 + (MISS % 8) * 45 - 2.5} y={52 + Math.floor(MISS / 8) * 26 - 2.5} width="44" height="25" rx="3" fill="none" stroke={AMBER} strokeWidth="1.5" strokeDasharray="5 3" />
            <path d={`M${244 + (MISS % 8) * 45 + 19.5} 205v9`} stroke={AMBER} strokeWidth="1" />
            <rect x="322" y="214" width="250" height="22" rx="3" fill={INK} stroke={AMBER} strokeWidth="1" />
            <text x="447" y="229" textAnchor="middle" className={`fill-[#ff8f80] text-[11px] ${mono}`}>segment table: not found ({facts.missedQid})</text>
          </g>
        ) : null}
      </g>
      <path d="M262 246C262 290 110 262 110 318" fill="none" stroke={LEDGER} strokeWidth="1.5" markerEnd="url(#pf-a)" />

      {/* 4: the model */}
      <g opacity={on(3)}>
        <circle cx="110" cy="390" r="74" fill="url(#pf-g)" opacity="0.5" />
        <ellipse cx="110" cy="390" rx="64" ry="22" fill="none" stroke={LEDGER} strokeWidth="1.4" transform="rotate(-24 110 390)" />
        <ellipse cx="110" cy="390" rx="64" ry="26" fill="none" stroke={LEDGER} strokeWidth="1" opacity="0.6" transform="rotate(38 110 390)" strokeDasharray="250 60" />
        <circle cx="110" cy="390" r="52" fill="none" stroke="#b8c2ce" strokeWidth="0.7" opacity="0.4" />
        <polygon points="110,366 131,378 131,402 110,414 89,402 89,378" fill="#121c33" stroke={LEDGER} strokeWidth="1.5" />
        <path d="M110 366v48M89 378l42 24M131 378l-42 24" stroke={LEDGER} strokeWidth="0.8" opacity="0.6" />
        <text x="110" y="482" textAnchor="middle" className={cap}><tspan className={num}>4 </tspan>Ask the AI model</text>
      </g>
      <path d="M186 390h48" stroke={LEDGER} strokeWidth="1.5" markerEnd="url(#pf-a)" />

      {/* 5 and 6: the structured answer, then the score */}
      <g opacity={on(4, 5)}>
        <text x="250" y="290" className={cap}><tspan className={num}>5 </tspan>Structured answer</text>
        <text x="616" y="290" textAnchor="end" className={cap} opacity={scored ? 1 : 0.4}><tspan className={num}>6 </tspan>Scored</text>
        <rect x="250" y="300" width="366" height="180" rx="6" fill="#121821" stroke={scored ? GOOD : LEDGER} strokeOpacity={scored ? 0.9 : 0.5} strokeWidth="1.2" />
        {rows.map(([k, v, color], i) => {
          const y = 325 + i * 24;
          return (
            <g key={k}>
              {i > 0 ? <rect x="264" y={y - 15} width="338" height="0.8" fill="#253041" /> : null}
              <text x="264" y={y} className={`fill-[#8e9aa9] text-[11.5px] ${mono}`}>{k}</text>
              <text x="350" y={y} fill={color} className={`${i === 1 ? 'text-[14px] font-medium' : i === 4 ? 'text-[10px]' : 'text-[11.5px]'} ${mono}`}>{v}</text>
              <circle cx="594" cy={y - 4} r="7" fill={scored ? GOOD : 'none'} stroke={scored ? GOOD : '#8e9aa9'} strokeOpacity={scored ? 1 : 0.55} strokeWidth="1" />
              {scored ? <path d={`M${590.5} ${y - 4}l2.6 2.6 4.4-5.2`} fill="none" stroke={INK} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /> : null}
            </g>
          );
        })}
        <rect x="264" y="444" width="338" height="1" fill="#253041" />
        <text x="264" y="466" className="fill-[#8e9aa9] text-[10.5px] [font-family:var(--font-sans)]">Scored against the answer key</text>
        {scored ? (
          <g>
            <rect x="528" y="453" width="74" height="19" rx="2" fill={GOOD} />
            <text x="565" y="466.5" textAnchor="middle" className="fill-[#0b0f14] text-[10px] font-semibold tracking-[0.06em] [font-family:var(--font-sans)]">{facts.outcome}</text>
          </g>
        ) : (
          <rect x="528" y="453" width="74" height="19" rx="3" fill="none" stroke="#8e9aa9" strokeOpacity="0.5" strokeDasharray="4 3" />
        )}
      </g>
    </svg>
  );
}

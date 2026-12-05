/** Static drawing of the pipeline. Used as the poster while the 3D scene loads and as the
 *  fallback when WebGL is unavailable or reduced motion is requested. */
export function PipelineFigure({ active = -1, topK }: { active?: number; topK: number }) {
  const lit = new Set([3, 9, 12, 18, 22, 27, 33, 38].slice(0, topK));
  const on = (i: number) => (active < 0 || active === i ? 1 : 0.35);
  const label = 'fill-[#c3cfc9] text-[13px] [font-family:var(--font-sans)]';
  return (
    <svg viewBox="0 0 640 360" role="img" aria-labelledby="pf-t pf-d" className="h-auto w-full" data-testid="pipeline-static">
      <title id="pf-t">How a filing becomes a scored answer</title>
      <desc id="pf-d">
        A stack of filing pages is cut into chunks. {topK} chunks are selected by retrieval and sent to the model, which returns a structured answer
        that is then scored.
      </desc>
      {/* document */}
      <g opacity={on(0)}>
        {[4, 3, 2, 1, 0].map((i) => (
          <rect key={i} x={28 + i * 5} y={92 - i * 5} width="84" height="112" rx="2" fill="#eef2ea" stroke="#0b1215" strokeWidth="1" />
        ))}
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <rect key={i} x="38" y={106 + i * 13} width={i === 3 ? 64 : i % 2 ? 50 : 60} height="4" fill={i === 3 ? '#1c6e56' : '#aab8b0'} />
        ))}
        <text x="74" y="232" textAnchor="middle" className={label}>10-K filing</text>
      </g>
      <path d="M140 148h34" stroke="#5fd0a8" strokeWidth="1.5" markerEnd="url(#pf-a)" />
      {/* chunks */}
      <g opacity={Math.max(on(1), on(2))}>
        {Array.from({ length: 40 }, (_, i) => {
          const c = i % 8;
          const r = Math.floor(i / 8);
          const sel = lit.has(i);
          return <rect key={i} x={186 + c * 19} y={98 + r * 21} width="15" height="15" rx="1.5" fill={sel ? '#5fd0a8' : '#eef2ea'} opacity={sel ? 1 : 0.45} />;
        })}
        <text x="260" y="232" textAnchor="middle" className={label}>Chunks, top {topK} kept</text>
      </g>
      <path d="M348 148h34" stroke="#5fd0a8" strokeWidth="1.5" markerEnd="url(#pf-a)" />
      {/* model */}
      <g opacity={on(3)}>
        <polygon points="430,104 468,126 468,170 430,192 392,170 392,126" fill="#111a1e" stroke="#5fd0a8" strokeWidth="1.5" />
        <path d="M430 104v88M392 126l76 44M468 126l-76 44" stroke="#5fd0a8" strokeWidth="0.8" opacity="0.6" />
        <text x="430" y="232" textAnchor="middle" className={label}>Model</text>
      </g>
      <path d="M478 148h34" stroke="#5fd0a8" strokeWidth="1.5" markerEnd="url(#pf-a)" />
      {/* answer + score */}
      <g opacity={Math.max(on(4), on(5))}>
        <rect x="522" y="96" width="88" height="104" rx="3" fill="#eef2ea" />
        <text x="530" y="116" className="fill-[#16211f] text-[11px] [font-family:var(--font-mono)]">{'{'}</text>
        {[0, 1, 2, 3].map((i) => (
          <rect key={i} x="536" y={124 + i * 14} width={[58, 44, 62, 36][i]} height="5" fill={i === 0 ? '#1c6e56' : '#8a9a93'} />
        ))}
        <text x="530" y="192" className="fill-[#16211f] text-[11px] [font-family:var(--font-mono)]">{'}'}</text>
        <circle cx="606" cy="100" r="13" fill="#5fd0a8" stroke="#0b1215" strokeWidth="2" opacity={active < 0 || active === 5 ? 1 : 0.4} />
        <path d="M600 100l4.5 4.5 8-9" fill="none" stroke="#0b1215" strokeWidth="2.4" opacity={active < 0 || active === 5 ? 1 : 0.4} />
        <text x="566" y="232" textAnchor="middle" className={label}>Answer, scored</text>
      </g>
      <defs>
        <marker id="pf-a" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">
          <path d="M0 0l8 4-8 4z" fill="#5fd0a8" />
        </marker>
      </defs>
    </svg>
  );
}

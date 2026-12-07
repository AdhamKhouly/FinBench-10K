import { ImageResponse } from 'next/og';
import { metrics } from '@/lib/data';
import { pct } from '@/lib/format';
import { SITE_TAGLINE } from '@/lib/site';

export const dynamic = 'force-static';
const size = { width: 1200, height: 630 };

// The social card in the site's colours: night surface, cool neutrals, cobalt accent, green for the results.
export function GET() {
  const b = metrics.by_experiment;
  const cells: [string, string, string, string][] = (['E0', 'E1', 'E3', 'E4'] as const).map((id) => {
    const e = b[id];
    const label = { E0: 'Without the report', E1: 'Entire report', E3: 'Relevant sections (RAG)', E4: 'Manually selected section' }[id];
    return [`${id} · ${label}`, pct(e.accuracy), `${e.n_correct}/${e.n_completed} correct`, id === 'E0' ? '#8e9aa9' : '#5fd0a0'];
  });
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', background: '#0b0f14', color: '#e8edf3', padding: 64 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 26 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{ display: 'flex', width: 26, height: 32, background: '#ffffff', position: 'relative' }}>
              <div style={{ position: 'absolute', left: 4, right: 4, top: 14, height: 5, background: '#f5b83d' }} />
            </div>
            <span>FinBench-10K</span>
          </div>
          <span style={{ color: '#8e9aa9', fontSize: 22 }}>BA808 · Boston University · Fall 2026</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: 70, lineHeight: 1.05, maxWidth: 1000, letterSpacing: -2 }}>{SITE_TAGLINE}</div>
          <div style={{ fontSize: 28, color: '#b8c2ce', marginTop: 22, maxWidth: 1000 }}>
            {`${metrics.counts.questions} questions on Costco's and Nike's fiscal 2026 annual reports. Share answered correctly in each experiment:`}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 24 }}>
          {cells.map(([label, value, count, color]) => (
            <div key={label} style={{ display: 'flex', flexDirection: 'column', flex: 1, borderTop: `3px solid ${color}`, paddingTop: 14 }}>
              <div style={{ fontSize: 52, color }}>{value}</div>
              <div style={{ fontSize: 20, color: '#b8c2ce' }}>{count}</div>
              <div style={{ fontSize: 21, color: '#e8edf3', marginTop: 6 }}>{label}</div>
            </div>
          ))}
        </div>
      </div>
    ),
    size,
  );
}

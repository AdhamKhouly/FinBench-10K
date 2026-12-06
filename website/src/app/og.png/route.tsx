import { ImageResponse } from 'next/og';
import { metrics } from '@/lib/data';
import { pct } from '@/lib/format';

export const dynamic = 'force-static';
const size = { width: 1200, height: 630 };

export function GET() {
  const b = metrics.by_experiment;
  const cells: [string, string, string][] = [
    ['No context', pct(b.E0.accuracy), '#f2a531'],
    ['Full filing', pct(b.E1.accuracy), '#63c79a'],
    ['Retrieval', pct(b.E3.accuracy), '#63c79a'],
    ['Oracle excerpt', pct(b.E4.accuracy), '#63c79a'],
  ];
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', background: '#0c0b0a', color: '#f3eee3', padding: 64 }}>
        <div style={{ display: 'flex', alignItems: 'center', fontSize: 30, color: '#63c79a' }}>FinBench-10K</div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: 68, lineHeight: 1.05, maxWidth: 980 }}>From financial filings to financial intelligence</div>
          <div style={{ fontSize: 28, color: '#9c9486', marginTop: 20 }}>
            {`${metrics.counts.questions} questions on two fiscal 2026 10-K filings. Accuracy by context strategy:`}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 24 }}>
          {cells.map(([label, value, color]) => (
            <div key={label} style={{ display: 'flex', flexDirection: 'column', flex: 1, borderTop: `3px solid ${color}`, paddingTop: 14 }}>
              <div style={{ fontSize: 52, color }}>{value}</div>
              <div style={{ fontSize: 24, color: '#cfc8ba' }}>{label}</div>
            </div>
          ))}
        </div>
      </div>
    ),
    size,
  );
}

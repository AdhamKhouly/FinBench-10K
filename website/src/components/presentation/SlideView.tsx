import type { CSSProperties, ReactNode } from 'react';
import type { DeckSlide } from '@/lib/types';

/* The deck file is produced elsewhere, so every field is read defensively. */
type Obj = Record<string, unknown>;
const arr = <T = Obj,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
const str = (v: unknown): string => (typeof v === 'string' || typeof v === 'number' ? String(v) : '');
const numOr = (v: unknown, d = 0): number => (typeof v === 'number' ? v : d);

interface Ctx { revealed: number; total: number }
/** Is element i of n visible, given how many of the slide's reveal steps have been shown? */
function on(c: Ctx, i: number, n: number): boolean {
  if (c.total <= 0 || c.revealed >= c.total) return true;
  return i < Math.ceil((c.revealed * n) / c.total);
}
function Rv({ c, i, n, children, className = '', style, tone }: { c: Ctx; i: number; n: number; children: ReactNode; className?: string; style?: CSSProperties; tone?: string }) {
  return (
    <div className={`rv ${className}`} data-on={on(c, i, n)} data-tone={tone} style={style}>
      {children}
    </div>
  );
}
const fmt = (v: number, unit: string): string =>
  unit === 'USD' ? `$${v.toFixed(4)}` : unit === '%' ? `${v}%` : unit === 'seconds' ? `${v.toFixed(1)} s` : new Intl.NumberFormat('en-US').format(v);

function Stats({ stats, c, offset = 0, n }: { stats: Obj[]; c: Ctx; offset?: number; n?: number }) {
  return (
    <>
      {stats.map((s, i) => (
        <Rv key={i} c={c} i={offset + i} n={n ?? stats.length}>
          <p className="s-stat">{str(s.value)}</p>
          <p className="s-small">{str(s.label)}</p>
        </Rv>
      ))}
    </>
  );
}

function Title({ v, c }: { v: Obj; c: Ctx }) {
  return (
    <div className="s-grid" style={{ gap: 'calc(var(--u) * 1.6)' }}>
      <Rv c={c} i={0} n={2}>
        <p style={{ fontFamily: 'var(--font-display)', fontSize: 'calc(var(--u) * 4.6)', lineHeight: 1.02, letterSpacing: '-0.02em', maxWidth: '90%' }}>{str(v.question)}</p>
      </Rv>
      <Rv c={c} i={1} n={2}>
        <p className="s-mono" style={{ fontSize: 'calc(var(--u) * 3.2)', color: 'var(--color-ledger)' }}>{str(v.answer)}</p>
        <p className="s-small">{str(v.answer_source)}</p>
      </Rv>
      <div className="s-tiny" style={{ marginTop: 'calc(var(--u) * 0.6)' }}>
        <p style={{ color: 'var(--color-soft)' }}>{arr<string>(v.team).join(', ')}</p>
        <p>{[v.course, v.school, v.date].map(str).filter(Boolean).join('. ')}</p>
      </div>
    </div>
  );
}

function CompareCards({ v, c }: { v: Obj; c: Ctx }) {
  const cards = arr(v.cards);
  return (
    <>
      <div className={`s-grid ${cards.length > 3 ? 'cols-3 keep-2' : 'cols-3'}`}>
        {cards.map((k, i) => (
          <Rv key={i} c={c} i={i} n={cards.length} className="s-card" tone={str(k.tone) || undefined}>
            <div className="contents">
              <p className="s-small">{str(k.title)}</p>
              <p className="s-stat" style={{ color: k.tone === 'bad' ? 'var(--color-amber)' : undefined, fontSize: cards.length > 3 ? 'calc(var(--u) * 1.9)' : undefined }}>{str(k.stat)}</p>
              {arr<string>(k.lines).map((l) => (
                <p key={l} className="s-small" style={{ marginTop: 'calc(var(--u) * 0.3)' }}>{l}</p>
              ))}
            </div>
          </Rv>
        ))}
      </div>
      {v.note ? <p className="s-tiny" style={{ marginTop: 'calc(var(--u) * 1.2)' }}>{str(v.note)}</p> : null}
    </>
  );
}

function DocumentVisual({ v, c }: { v: Obj; c: Ctx }) {
  const filings = arr(v.filings);
  const n = filings.length + 2;
  const maxTok = Math.max(1, ...filings.map((f) => Number(str(f.tokens).replace(/[^\d]/g, '')) || 0));
  return (
    <div className="split">
      <div className="s-sheet">
        <Rv c={c} i={0} n={n}>
          <p className="s-h">{str(v.document)}</p>
          <p style={{ fontSize: 'calc(var(--u) * 1.2)', opacity: 0.75 }}>{str(v.what)}</p>
          <div aria-hidden="true" style={{ marginTop: 'calc(var(--u) * 1)', display: 'grid', gap: 'calc(var(--u) * 0.55)' }}>
            {[92, 78, 88, 60].map((w, i) => (
              <span key={i} style={{ height: 'calc(var(--u) * 0.45)', width: `${w}%`, background: '#b7c4bb', display: 'block' }} />
            ))}
          </div>
        </Rv>
        <Rv c={c} i={n - 1} n={n} style={{ marginTop: 'calc(var(--u) * 1)' }}>
          <p className="s-mono" style={{ background: 'rgb(95 208 168 / 0.55)', padding: 'calc(var(--u) * 0.4) calc(var(--u) * 0.6)', fontSize: 'calc(var(--u) * 1.15)', overflowWrap: 'anywhere' }}>{str(v.needle)}</p>
          <p style={{ fontSize: 'calc(var(--u) * 1.05)', opacity: 0.75, marginTop: 'calc(var(--u) * 0.3)' }}>{str(v.needle_label)}</p>
        </Rv>
      </div>
      <div className="s-grid">
        {filings.map((f, i) => {
          const tok = Number(str(f.tokens).replace(/[^\d]/g, '')) || 0;
          return (
            <Rv key={i} c={c} i={i + 1} n={n}>
              <p className="s-h">{str(f.company)}</p>
              <p className="s-tiny">Fiscal year ended {str(f.fiscal_year_end)}</p>
              <div className="s-bar-track" style={{ marginTop: 'calc(var(--u) * 0.6)' }}>
                <span className="s-bar" style={{ width: on(c, i + 1, n) ? `${(tok / maxTok) * 100}%` : '0%', background: 'var(--color-paper)' }} />
              </div>
              <p className="s-mono s-small" style={{ marginTop: 'calc(var(--u) * 0.4)' }}>{str(f.tokens)}, {str(f.characters)}</p>
            </Rv>
          );
        })}
      </div>
    </div>
  );
}

function BigNumber({ v, c }: { v: Obj; c: Ctx }) {
  const stats = arr(v.stats);
  const grid = v.grid as Obj | undefined;
  const parts = (v.quote ? 1 : 0) + 1 + (stats.length ? 1 : 0) + (v.caveat ? 1 : 0);
  let k = 0;
  const qi = v.quote ? k++ : -1;
  const vi = k++;
  const si = stats.length ? k++ : -1;
  const ci = v.caveat ? k++ : -1;
  return (
    <div className="s-grid" style={{ gap: 'calc(var(--u) * 1.4)' }}>
      {v.quote ? (
        <Rv c={c} i={qi} n={parts}>
          <blockquote className="s-quote">{str(v.quote)}</blockquote>
          <p className="s-tiny" style={{ marginTop: 'calc(var(--u) * 0.4)', paddingLeft: 'calc(var(--u) * 1.45)' }}>{str(v.quote_source)}</p>
        </Rv>
      ) : null}
      <div className="split">
        <Rv c={c} i={vi} n={parts}>
          <p className="s-huge" style={{ fontSize: str(v.value).length > 5 ? 'calc(var(--u) * 6.4)' : undefined }}>{str(v.value)}</p>
          <p className="s-body" style={{ marginTop: 'calc(var(--u) * 0.5)', color: 'var(--color-paper)' }}>{str(v.label)}</p>
          {grid ? (
            <div aria-hidden="true" style={{ display: 'grid', gridTemplateColumns: 'repeat(12, calc(var(--u) * 1.5))', gap: 'calc(var(--u) * 0.4)', marginTop: 'calc(var(--u) * 1)' }}>
              {Array.from({ length: numOr(grid.total) }, (_, i) => (
                <span key={i} className={i < numOr(grid.completed) ? '' : 'hatch'} style={{ height: 'calc(var(--u) * 1.5)', borderRadius: 2, background: i < numOr(grid.completed) ? 'var(--color-ledger)' : undefined, border: '1px solid var(--color-rule)' }} />
              ))}
            </div>
          ) : null}
        </Rv>
        {stats.length ? (
          <div className="s-grid" style={{ gap: 'calc(var(--u) * 1)' }}>
            {stats.map((s, i) => (
              <Rv key={i} c={c} i={si} n={parts} style={{ borderTop: '1px solid var(--color-rule)', paddingTop: 'calc(var(--u) * 0.6)' }}>
                <p className="s-stat">{str(s.value)}</p>
                <p className="s-small">{str(s.label)}</p>
              </Rv>
            ))}
          </div>
        ) : null}
      </div>
      {v.caveat ? (
        <Rv c={c} i={ci} n={parts}>
          <p className="s-small" style={{ border: '1px solid var(--color-amber)', background: 'rgb(240 179 84 / 0.1)', color: 'var(--color-paper)', padding: 'calc(var(--u) * 0.6) calc(var(--u) * 1)', borderRadius: 'calc(var(--u) * 0.3)', display: 'inline-block' }}>{str(v.caveat)}</p>
        </Rv>
      ) : null}
    </div>
  );
}

function Chunks({ v, c }: { v: Obj; c: Ctx }) {
  const steps = arr(v.steps);
  const total = numOr(v.total_chunks_shown, 40);
  const selected = numOr(v.selected, 8);
  const picks = new Set(Array.from({ length: selected }, (_, i) => (i * 7 + 3) % total));
  const cut = on(c, 0, steps.length);
  const keep = on(c, Math.min(2, steps.length - 1), steps.length);
  const stat = v.stat as Obj | undefined;
  return (
    <div className="split">
      <div>
        <div role="img" aria-label={`${total} chunks drawn, ${selected} selected`} style={{ display: 'grid', gridTemplateColumns: 'repeat(10, 1fr)', gap: cut ? 'calc(var(--u) * 0.5)' : '0px', transition: 'gap 0.6s ease', maxWidth: 'calc(var(--u) * 34)' }}>
          {Array.from({ length: total }, (_, i) => (
            <span key={i} style={{ aspectRatio: '1.5', borderRadius: 2, transition: 'background-color 0.5s, opacity 0.5s', background: keep && picks.has(i) ? 'var(--color-ledger)' : 'var(--color-paper)', opacity: keep && !picks.has(i) ? 0.25 : 1 }} />
          ))}
        </div>
        <p className="s-tiny" style={{ marginTop: 'calc(var(--u) * 0.7)' }}>Illustration: {total} of the chunks drawn, {selected} kept.</p>
        {stat ? (
          <Rv c={c} i={steps.length - 1} n={steps.length} style={{ marginTop: 'calc(var(--u) * 1)' }}>
            <p className="s-stat">{str(stat.value)}</p>
            <p className="s-small">{str(stat.label)}</p>
          </Rv>
        ) : null}
      </div>
      <div>
        <ol className="s-grid" style={{ gap: 'calc(var(--u) * 0.9)' }}>
          {steps.map((s, i) => (
            <li key={i}>
              <Rv c={c} i={i} n={steps.length}>
                <p className="s-h" style={{ fontSize: 'calc(var(--u) * 1.7)' }}>{str(s.label)}</p>
                <p className="s-small">{str(s.detail)}</p>
              </Rv>
            </li>
          ))}
        </ol>
        {v.note ? <p className="s-tiny" style={{ marginTop: 'calc(var(--u) * 1)' }}>{str(v.note)}</p> : null}
      </div>
    </div>
  );
}

function BigQuote({ v, c }: { v: Obj; c: Ctx }) {
  const quote = str(v.quote);
  const emphasis = arr<string>(v.emphasis);
  const measures = arr<string>(v.measures);
  const lit = on(c, 1, 3);
  const re = emphasis.length ? new RegExp(`(${emphasis.map((e) => e.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'g') : null;
  const parts = re ? quote.split(re) : [quote];
  return (
    <div>
      <Rv c={c} i={0} n={3}>
        <p style={{ fontFamily: 'var(--font-display)', fontSize: 'calc(var(--u) * 3.1)', lineHeight: 1.16, letterSpacing: '-0.012em', maxWidth: '94%' }}>
          {parts.map((p, i) =>
            emphasis.includes(p) ? (
              <span key={i} style={{ transition: 'color 0.5s, box-shadow 0.5s', color: lit ? 'var(--color-ledger)' : undefined, boxShadow: lit ? 'inset 0 -0.12em 0 rgb(95 208 168 / 0.5)' : undefined }}>{p}</span>
            ) : (
              <span key={i}>{p}</span>
            ),
          )}
        </p>
      </Rv>
      <Rv c={c} i={2} n={3} className="s-row" style={{ marginTop: 'calc(var(--u) * 2.2)', flexDirection: 'row', flexWrap: 'wrap', gap: 'calc(var(--u) * 0.8)' }}>
        {measures.map((m, k) => (
          <span key={m} className="s-chip">{m}{arr<string>(v.measure_notes)[k] ? <span style={{ opacity: 0.7 }}>{': '}{arr<string>(v.measure_notes)[k]}</span> : null}</span>
        ))}
      </Rv>
    </div>
  );
}

function TableVisual({ v, c }: { v: Obj; c: Ctx }) {
  const columns = arr<string>(v.columns);
  const rows = arr<string[]>(v.rows);
  const hlRows = new Set(arr<string>(v.highlight_rows));
  const hlCells = arr<string[]>(v.highlight_cells);
  const stats = arr(v.stats);
  const cards = arr(v.cards);
  const side = stats.length || cards.length;
  const n = 1 + (side ? Math.max(stats.length, cards.length) : 0);
  const isHl = (row: string[], col: number) => hlCells.some(([r, k]) => str(row[0]).startsWith(str(r)) && columns[col] === k);
  const table = (
    <Rv c={c} i={0} n={n}>
      <table className="s-table">
        {v.caption ? <caption className="s-tiny" style={{ textAlign: 'left', paddingBottom: 'calc(var(--u) * 0.4)' }}>{str(v.caption)}</caption> : null}
        <thead>
          <tr>{columns.map((h) => <th key={h} scope="col">{h}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r[0]} className={hlRows.has(str(r[0])) ? 's-hl' : undefined}>
              {r.map((cell, i) =>
                i === 0 ? (
                  <th key={i} scope="row" className={/^[A-Z]\d\d$/.test(cell) ? 's-mono' : undefined}>{cell}</th>
                ) : (
                  <td key={i} className={`${/^\d+\/\d+$/.test(cell) ? 's-mono' : ''} ${isHl(r, i) ? 's-hl' : ''}`}>{cell}</td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </Rv>
  );
  if (!side) return table;
  return (
    <div className="split" style={{ alignItems: 'start' }}>
      {table}
      <div className="s-grid" style={{ gap: 'calc(var(--u) * 1)' }}>
        <Stats stats={stats} c={c} offset={1} n={n} />
        {cards.map((k, i) => (
          <Rv key={i} c={c} i={1 + i} n={n} className="s-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 'calc(var(--u) * 1)', alignItems: 'baseline' }}>
              <p className="s-h" style={{ fontSize: 'calc(var(--u) * 1.5)' }}>{str(k.title)}</p>
              <p className="s-stat" style={{ fontSize: 'calc(var(--u) * 1.6)', color: 'var(--color-amber)', whiteSpace: 'nowrap' }}>{str(k.stat)}</p>
            </div>
            {arr<string>(k.lines).map((l) => (
              <p key={l} className="s-small" style={{ marginTop: 'calc(var(--u) * 0.35)', fontSize: 'calc(var(--u) * 1.08)' }}>{l}</p>
            ))}
          </Rv>
        ))}
      </div>
    </div>
  );
}

function ExperimentGrid({ v, c }: { v: Obj; c: Ctx }) {
  const cards = arr(v.cards);
  return (
    <>
      <div className="s-grid cols-5" style={{ gap: 'calc(var(--u) * 1)' }}>
        {cards.map((k, i) => (
          <Rv key={i} c={c} i={i} n={cards.length} className="s-card">
            <p className="s-stat" style={{ fontSize: 'calc(var(--u) * 2)' }}>{str(k.id)}</p>
            <p className="s-h" style={{ fontSize: 'calc(var(--u) * 1.55)', marginTop: 'calc(var(--u) * 0.3)' }}>{str(k.title)}</p>
            {arr<string>(k.lines).map((l) => (
              <p key={l} className="s-small" style={{ marginTop: 'calc(var(--u) * 0.4)' }}>{l}</p>
            ))}
            <p className="s-tiny" style={{ marginTop: 'calc(var(--u) * 0.8)' }}>{str(k.model)}</p>
            <p className="s-mono s-small" style={{ color: 'var(--color-paper)' }}>{str(k.stat)}</p>
          </Rv>
        ))}
      </div>
      {v.note ? <p className="s-tiny" style={{ marginTop: 'calc(var(--u) * 1.2)' }}>{str(v.note)}</p> : null}
    </>
  );
}

function Pipeline({ v, c }: { v: Obj; c: Ctx }) {
  const steps = arr(v.steps);
  const wfs = arr(v.workflows);
  const n = steps.length + (wfs.length ? 1 : 0);
  return (
    <div>
      <ol className="s-grid cols-6" style={{ gap: 'calc(var(--u) * 0.7)' }}>
        {steps.map((s, i) => (
          <li key={i} style={{ display: 'flex' }}>
            <Rv c={c} i={i} n={n} className="s-card" style={{ padding: 'calc(var(--u) * 0.9) calc(var(--u) * 1)', flex: 1 }}>
              <p className="s-mono s-tiny" style={{ color: 'var(--color-ledger)' }}>{i + 1}</p>
              <p className="s-h" style={{ fontSize: 'calc(var(--u) * 1.4)' }}>{str(s.label)}</p>
              <p className="s-small" style={{ fontSize: 'calc(var(--u) * 1.02)', marginTop: 'calc(var(--u) * 0.3)' }}>{str(s.detail)}</p>
            </Rv>
          </li>
        ))}
      </ol>
      {wfs.length ? (
        <Rv c={c} i={n - 1} n={n} className="s-grid cols-3" style={{ marginTop: 'calc(var(--u) * 1.3)', gap: 'calc(var(--u) * 0.9)' }}>
          {wfs.map((w, i) => (
            <div key={i} style={{ borderTop: 'calc(var(--u) * 0.2) solid var(--color-ledger)', paddingTop: 'calc(var(--u) * 0.6)' }}>
              <p>
                <span className="s-mono" style={{ color: 'var(--color-ledger)' }}>{str(w.id)}</span> {str(w.name)}
                <span className="s-tiny"> (steps {arr<number>(w.covers).map((x) => x + 1).join(', ')})</span>
              </p>
              <p className="s-small" style={{ fontSize: 'calc(var(--u) * 1.08)' }}>{str(w.detail)}</p>
            </div>
          ))}
        </Rv>
      ) : null}
    </div>
  );
}

function Bars({ series, unit, max, c, offset, n, compact = false }: { series: Obj[]; unit: string; max?: number; c: Ctx; offset: number; n: number; compact?: boolean }) {
  const top = max ?? Math.max(1e-9, ...series.map((s) => Math.max(numOr(s.value), numOr(s.p90))));
  return (
    <ul className="s-grid" style={{ gap: compact ? 'calc(var(--u) * 0.9)' : 'calc(var(--u) * 1.3)' }}>
      {series.map((s, i) => {
        const shown = on(c, offset + i, n);
        return (
          <li key={i} style={{ display: 'grid', gridTemplateColumns: compact ? 'calc(var(--u) * 2.6) minmax(0, 1fr) calc(var(--u) * 10.5)' : 'calc(var(--u) * 11.5) minmax(0, 1fr) calc(var(--u) * 12.5)', gap: 'calc(var(--u) * 1)', alignItems: 'center', opacity: shown ? 1 : 0.25, transition: 'opacity 0.4s' }}>
            <span style={{ color: 'var(--color-paper)', fontSize: compact ? 'calc(var(--u) * 1.2)' : 'calc(var(--u) * 1.6)' }}>{str(s.label)}</span>
            <span className="s-bar-track" style={{ height: compact ? undefined : 'calc(var(--u) * 2.4)' }}>
              <span className="s-bar" style={{ width: shown ? `${Math.max(0.8, (numOr(s.value) / top) * 100)}%` : '0%' }} />
              {s.p90 != null ? <span style={{ position: 'absolute', top: 0, bottom: 0, width: 'calc(var(--u) * 0.25)', background: 'var(--color-amber)', left: `${Math.min(99, (numOr(s.p90) / top) * 100)}%`, opacity: shown ? 1 : 0 }} /> : null}
            </span>
            <span className="s-mono" style={{ color: 'var(--color-paper)', fontSize: compact ? 'calc(var(--u) * 1.15)' : 'calc(var(--u) * 1.6)', whiteSpace: 'nowrap' }}>
              {fmt(numOr(s.value), unit)}
              {s.p90 != null ? ` / ${fmt(numOr(s.p90), unit)}` : ''}
              {s.detail ? <span className="s-tiny"> {str(s.detail)}</span> : null}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function BarChart({ v, c }: { v: Obj; c: Ctx }) {
  const panels = arr(v.panels);
  const series = arr(v.series);
  const callout = v.callout as Obj | undefined;
  if (panels.length) {
    return (
      <>
        <div className="s-grid cols-3" style={{ gap: 'calc(var(--u) * 1.8)' }}>
          {panels.map((p, i) => (
            <Rv key={i} c={c} i={i} n={panels.length}>
              <p className="s-small" style={{ color: 'var(--color-paper)', marginBottom: 'calc(var(--u) * 0.7)' }}>{str(p.title)}</p>
              <Bars series={arr(p.series)} unit={str(p.unit)} c={c} offset={i} n={panels.length} compact />
            </Rv>
          ))}
        </div>
        {v.note ? <p className="s-tiny" style={{ marginTop: 'calc(var(--u) * 1.4)' }}>{str(v.note)}</p> : null}
      </>
    );
  }
  const n = series.length + (callout ? 1 : 0);
  return (
    <>
      <div className={callout ? 'split split-wide' : ''}>
        <div>
          <p className="s-tiny" style={{ marginBottom: 'calc(var(--u) * 0.7)' }}>{str(v.axis_title)}</p>
          <Bars series={series} unit={str(v.unit)} max={typeof v.max === 'number' ? v.max : undefined} c={c} offset={0} n={n} />
        </div>
        {callout ? (
          <Rv c={c} i={n - 1} n={n} className="s-card">
            <p className="s-huge" style={{ fontSize: 'calc(var(--u) * 6)' }}>{str(callout.value)}</p>
            <p className="s-small">{str(callout.label)}</p>
          </Rv>
        ) : null}
      </div>
      {v.note ? <p className="s-tiny" style={{ marginTop: 'calc(var(--u) * 1.4)' }}>{str(v.note)}</p> : null}
    </>
  );
}

function Takeaways({ v, c }: { v: Obj; c: Ctx }) {
  const groups = arr(v.groups);
  const items = arr<string>(v.items);
  if (groups.length) {
    return (
      <div className="s-grid cols-2" style={{ gap: 'calc(var(--u) * 2.4)' }}>
        {groups.map((g, i) => (
          <Rv key={i} c={c} i={i} n={groups.length}>
            <p className="s-h" style={{ color: i ? 'var(--color-amber)' : 'var(--color-ledger)' }}>{str(g.title)}</p>
            <ul className="s-grid" style={{ gap: 'calc(var(--u) * 0.7)', marginTop: 'calc(var(--u) * 0.9)' }}>
              {arr<string>(g.items).map((t) => (
                <li key={t} style={{ borderLeft: `calc(var(--u) * 0.2) solid ${i ? 'var(--color-amber)' : 'var(--color-ledger)'}`, paddingLeft: 'calc(var(--u) * 0.9)' }}>{t}</li>
              ))}
            </ul>
          </Rv>
        ))}
      </div>
    );
  }
  return (
    <div>
      <ol className="s-grid cols-2" style={{ gap: 'calc(var(--u) * 1.3) calc(var(--u) * 2.4)' }}>
        {items.map((t, i) => (
          <li key={t}>
            <Rv c={c} i={i} n={items.length} style={{ borderTop: '1px solid var(--color-rule)', paddingTop: 'calc(var(--u) * 0.7)', fontSize: 'calc(var(--u) * 1.75)', fontFamily: 'var(--font-display)', lineHeight: 1.2 }}>
              {t}
            </Rv>
          </li>
        ))}
      </ol>
      {v.closing ? <p className="s-body" style={{ marginTop: 'calc(var(--u) * 1.8)', color: 'var(--color-ledger)' }}>{str(v.closing)}</p> : null}
      {arr<string>(v.team).length ? <p className="s-tiny" style={{ marginTop: 'calc(var(--u) * 0.4)' }}>{arr<string>(v.team).join(', ')}</p> : null}
    </div>
  );
}

function Visual({ slide, c }: { slide: DeckSlide; c: Ctx }) {
  const v = (slide.visual ?? {}) as Obj;
  switch (slide.visual?.type) {
    case 'title': return <Title v={v} c={c} />;
    case 'compare-cards': return <CompareCards v={v} c={c} />;
    case 'document': return <DocumentVisual v={v} c={c} />;
    case 'big-number': return <BigNumber v={v} c={c} />;
    case 'chunks': return <Chunks v={v} c={c} />;
    case 'big-quote': return <BigQuote v={v} c={c} />;
    case 'table': return <TableVisual v={v} c={c} />;
    case 'experiment-grid': return <ExperimentGrid v={v} c={c} />;
    case 'pipeline': return <Pipeline v={v} c={c} />;
    case 'bar-chart': return <BarChart v={v} c={c} />;
    case 'takeaways': return <Takeaways v={v} c={c} />;
    default: return null;
  }
}

export function SlideView({ slide, count, revealed, sourceLine }: { slide: DeckSlide; count: number; revealed?: number; sourceLine?: string }) {
  const total = slide.reveal?.length ?? 0;
  const c: Ctx = { revealed: revealed ?? total, total };
  const isTitle = slide.visual?.type === 'title';
  return (
    <div className="slide" data-slide-id={slide.id} data-visual={slide.visual?.type}>
      {slide.kicker ? <p className="s-kicker">{slide.kicker}</p> : null}
      {isTitle ? <p className="s-small" style={{ marginTop: 'calc(var(--u) * 0.4)' }}>{slide.title}</p> : <p className="s-title" role="heading" aria-level={2}>{slide.title}</p>}
      {!isTitle && slide.body?.length ? (
        <div className="s-body">
          {slide.body.map((b) => (
            <p key={b}>{b}</p>
          ))}
        </div>
      ) : null}
      <div className="s-visual">
        <Visual slide={slide} c={c} />
        {isTitle && slide.body?.length ? (
          <div className="s-body" style={{ marginTop: 'calc(var(--u) * 1.4)' }}>
            {slide.body.map((b) => (
              <p key={b}>{b}</p>
            ))}
          </div>
        ) : null}
      </div>
      <div className="s-foot">
        <span>{sourceLine}</span>
        <span className="s-mono">{slide.n} / {count}</span>
      </div>
    </div>
  );
}

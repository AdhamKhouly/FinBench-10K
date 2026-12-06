/** Procedural canvas drawings for the 3D pipeline scene. No external assets: every texture is drawn
 *  here from the facts the page passes in (which come from the synced data files). */

export interface SceneFacts {
  /** Statement heading and source line printed on the top page. */
  heading: string;
  source: string;
  /** Income-statement rows from the filing excerpt: one cell for a group heading, else label + figures. */
  rows: string[][];
  /** Label of the row that holds the answer. */
  target: string;
  /** Short name of the question the scene follows. */
  query: string;
  value: number;
  unit: string;
  basis: string;
  evidence: string;
  /** Scorer outcome for that question in the retrieval experiment, in capitals. */
  outcome: string;
  /** Question whose key passage retrieval did not return. */
  missedQid: string;
}

export interface SceneFonts { mono: string; sans: string; serif: string }

const PAPER = '#f3eee3';
const PAPER_INK = '#14110f';
const SIGNAL_DEEP = '#8a5300';
const MISS = '#ef7d62';

/** Logical size of one page drawing. The four strips a page is cut into are 256 units tall each. */
const PW = 768;
const PH = 1024;
export const CARD_W = 880;
export const CARD_H = 740;
/** Vertical centre of each answer row on the card, and where its check mark sits. */
export const CARD_ROWS = [176, 268, 360, 452, 544];
export const CARD_CHECK_X = CARD_W - 66;
export const CARD_STAMP = { x: CARD_W - 48 - 250, y: 636, w: 250, h: 64 };

export function readFonts(): SceneFonts {
  const s = getComputedStyle(document.documentElement);
  const v = (name: string, fallback: string) => {
    const f = s.getPropertyValue(name).trim();
    return f ? `${f}, ${fallback}` : fallback;
  };
  return {
    mono: v('--font-plex-mono', 'ui-monospace, Menlo, monospace'),
    sans: v('--font-schibsted', 'system-ui, sans-serif'),
    serif: v('--font-fraunces', 'Georgia, serif'),
  };
}

function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function fit(ctx: CanvasRenderingContext2D, text: string, max: number): string {
  if (ctx.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 4 && ctx.measureText(`${t}…`).width > max) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}

function pageBase(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, PW, PH);
  // faint ledger rules, the same motif as the sheet in the hero
  ctx.fillStyle = 'rgba(20,17,15,0.045)';
  for (let y = 31; y < PH; y += 32) ctx.fillRect(0, y, PW, 1.5);
}

function pageShade(ctx: CanvasRenderingContext2D): void {
  const g = ctx.createLinearGradient(0, 0, PW, 0);
  g.addColorStop(0, 'rgba(12,11,10,0.16)');
  g.addColorStop(0.05, 'rgba(12,11,10,0.02)');
  g.addColorStop(0.9, 'rgba(12,11,10,0)');
  g.addColorStop(1, 'rgba(12,11,10,0.08)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, PW, PH);
  const v = ctx.createLinearGradient(0, 0, 0, PH);
  v.addColorStop(0, 'rgba(255,255,255,0.10)');
  v.addColorStop(1, 'rgba(12,11,10,0.07)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, PW, PH);
}

/** Grey bars standing in for paragraphs of text between y0 and y1. */
function prose(ctx: CanvasRenderingContext2D, r: () => number, y0: number, y1: number): void {
  let left = 0;
  for (let y = y0; y + 10 <= y1; y += 32) {
    if (left === 0) {
      left = 4 + Math.floor(r() * 4);
      if (r() < 0.45 && y + 42 <= y1) {
        ctx.fillStyle = 'rgba(20,17,15,0.62)';
        ctx.fillRect(64, y - 1, 150 + r() * 150, 12);
        continue;
      }
      if (y > y0) continue; // blank line between paragraphs
    }
    left -= 1;
    ctx.fillStyle = 'rgba(20,17,15,0.24)';
    ctx.fillRect(64, y, (left === 0 ? 0.35 + r() * 0.4 : 0.9 + r() * 0.1) * (PW - 128), 9);
  }
}

function statementPage(ctx: CanvasRenderingContext2D, f: SceneFacts, fonts: SceneFonts, mark = true): void {
  pageBase(ctx);
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(20,17,15,0.7)';
  ctx.font = `400 21px ${fonts.mono}`;
  ctx.fillText(fit(ctx, f.source, PW - 128), 64, 64);
  ctx.fillStyle = PAPER_INK;
  ctx.font = `400 44px ${fonts.serif}`;
  ctx.fillText(fit(ctx, f.heading, PW - 128), 64, 124);
  ctx.fillStyle = 'rgba(20,17,15,0.3)';
  ctx.fillRect(64, 176, PW - 128, 2);
  // numeric columns, right aligned
  const cols = [PW - 64, PW - 64 - 150];
  let y = 290;
  for (const row of f.rows.slice(0, 8)) {
    const label = row[0] ?? '';
    if (row.length === 1) {
      ctx.font = `500 21px ${fonts.sans}`;
      ctx.fillStyle = 'rgba(20,17,15,0.66)';
      ctx.textAlign = 'left';
      ctx.fillText(label, 64, y + 4);
    } else {
      const hit = label === f.target;
      if (hit && mark) {
        ctx.fillStyle = 'rgba(242,165,49,0.66)';
        ctx.fillRect(40, y - 27, PW - 80, 54);
        ctx.fillStyle = SIGNAL_DEEP;
        ctx.fillRect(40, y - 27, 7, 54);
      } else if (!hit) {
        ctx.fillStyle = 'rgba(20,17,15,0.12)';
        ctx.fillRect(64, y - 30, PW - 128, 1.5);
      }
      ctx.fillStyle = PAPER_INK;
      ctx.textAlign = 'left';
      ctx.font = `${hit ? 600 : 400} 28px ${fonts.sans}`;
      ctx.fillText(fit(ctx, label, PW - 128 - 320), 64, y);
      ctx.textAlign = 'right';
      ctx.font = `${hit ? 500 : 400} 28px ${fonts.mono}`;
      ctx.fillText(row[1] ?? '', cols[1] ?? 0, y);
      ctx.fillStyle = hit ? PAPER_INK : 'rgba(20,17,15,0.6)';
      ctx.fillText(row[2] ?? '', cols[0] ?? 0, y);
    }
    y += 62;
  }
  ctx.textAlign = 'left';
  prose(ctx, rng(11), 808, PH - 48);
  pageShade(ctx);
}

function prosePage(ctx: CanvasRenderingContext2D, seed: number): void {
  pageBase(ctx);
  prose(ctx, rng(seed), 56, PH - 48);
  pageShade(ctx);
}

/** A page whose third strip is a small table: the kind of passage question C03 needed. */
function tablePage(ctx: CanvasRenderingContext2D): void {
  pageBase(ctx);
  const r = rng(29);
  prose(ctx, r, 56, 500);
  ctx.fillStyle = 'rgba(20,17,15,0.62)';
  ctx.fillRect(64, 536, 250, 12);
  for (let i = 0; i < 5; i++) {
    const y = 586 + i * 36;
    ctx.fillStyle = 'rgba(20,17,15,0.14)';
    ctx.fillRect(64, y - 13, PW - 128, 1.5);
    ctx.fillStyle = i === 4 ? 'rgba(20,17,15,0.6)' : 'rgba(20,17,15,0.3)';
    ctx.fillRect(64, y, 150 + r() * 110, 10);
    for (let c = 0; c < 3; c++) ctx.fillRect(PW - 64 - c * 132 - 84, y, 84, 10);
  }
  prose(ctx, r, 792, PH - 48);
  pageShade(ctx);
}

/** Four page drawings in a 2 x 2 atlas: statement, prose, table, prose. */
export function drawAtlas(canvas: HTMLCanvasElement, f: SceneFacts, fonts: SceneFonts): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const s = canvas.width / 2;
  const pages = [
    () => statementPage(ctx, f, fonts),
    () => prosePage(ctx, 3),
    () => tablePage(ctx),
    () => prosePage(ctx, 17),
  ];
  pages.forEach((draw, i) => {
    ctx.save();
    ctx.translate((i % 2) * s, Math.floor(i / 2) * s);
    ctx.beginPath();
    ctx.rect(0, 0, s, s);
    ctx.clip();
    ctx.scale(s / PW, s / PH);
    draw();
    ctx.restore();
  });
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** The structured answer: one row per field, with an empty slot where each check will land. */
export function drawCard(canvas: HTMLCanvasElement, f: SceneFacts, fonts: SceneFonts): void {
  // A slip of paper with the JSON fields typed on it, ink on cream, ruled like a ledger.
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const INK_SOFT = '#3f3930';
  const INK_MUTED = '#665e52';
  const HAIR = 'rgba(20,17,15,0.16)';
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.scale(canvas.width / CARD_W, canvas.height / CARD_H);
  roundRect(ctx, 3, 3, CARD_W - 6, CARD_H - 6, 3);
  ctx.fillStyle = '#f6f1e6';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(20,17,15,0.25)';
  ctx.stroke();

  ctx.textBaseline = 'middle';
  ctx.fillStyle = PAPER_INK;
  ctx.font = `500 26px ${fonts.sans}`;
  ctx.fillText('Structured answer', 48, 66);
  ctx.textAlign = 'right';
  ctx.fillStyle = INK_MUTED;
  ctx.font = `400 22px ${fonts.mono}`;
  ctx.fillText('JSON', CARD_W - 48, 66);
  ctx.textAlign = 'left';
  ctx.fillStyle = PAPER_INK;
  ctx.fillRect(48, 108, CARD_W - 96, 2);

  const rows: [string, string, string, string][] = [
    ['answerable', 'true', 'abstention', INK_SOFT],
    ['value', String(f.value), 'value', SIGNAL_DEEP],
    ['unit', f.unit, 'unit', PAPER_INK],
    ['basis', f.basis, 'basis', PAPER_INK],
    ['evidence', `"${f.evidence}"`, 'evidence', INK_SOFT],
  ];
  rows.forEach(([key, val, check, color], i) => {
    const y = CARD_ROWS[i] ?? 0;
    if (i > 0) {
      ctx.fillStyle = HAIR;
      ctx.fillRect(48, y - 46, CARD_W - 96, 1.5);
    }
    ctx.fillStyle = INK_MUTED;
    ctx.font = `400 26px ${fonts.mono}`;
    ctx.fillText(`${key}:`, 48, y);
    ctx.fillStyle = color;
    const big = i === 1;
    ctx.font = `${big ? 500 : 400} ${big ? 38 : i === 4 ? 22 : 28}px ${fonts.mono}`;
    ctx.fillText(fit(ctx, val, CARD_CHECK_X - 30 - 110 - 250), 250, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = INK_MUTED;
    ctx.font = `400 18px ${fonts.sans}`;
    ctx.fillText(check, CARD_CHECK_X - 34, y);
    ctx.textAlign = 'left';
    ctx.beginPath();
    ctx.arc(CARD_CHECK_X, y, 19, 0, Math.PI * 2);
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(20,17,15,0.3)';
    ctx.stroke();
  });

  ctx.fillStyle = PAPER_INK;
  ctx.fillRect(48, 596, CARD_W - 96, 2);
  ctx.fillStyle = INK_MUTED;
  ctx.font = `400 24px ${fonts.sans}`;
  ctx.fillText('Scored against the answer key', 48, CARD_STAMP.y + CARD_STAMP.h / 2);
  ctx.setLineDash([8, 7]);
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(20,17,15,0.3)';
  roundRect(ctx, CARD_STAMP.x, CARD_STAMP.y, CARD_STAMP.w, CARD_STAMP.h, 3);
  ctx.stroke();
  ctx.restore();
}

/** A tick in ledger green, drawn as if by pen: an open circle and a check. */
export function drawCheck(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const s = canvas.width;
  const GREEN = '#2f7d5b';
  ctx.clearRect(0, 0, s, s);
  ctx.strokeStyle = GREEN;
  ctx.lineWidth = s * 0.07;
  ctx.beginPath();
  ctx.arc(s / 2, s / 2, s / 2 - s * 0.06, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = s * 0.11;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(s * 0.28, s * 0.52);
  ctx.lineTo(s * 0.44, s * 0.68);
  ctx.lineTo(s * 0.73, s * 0.34);
  ctx.stroke();
}

/** The verdict as a rubber stamp: green ink outline and letters, no fill. */
export function drawStamp(canvas: HTMLCanvasElement, text: string, fonts: SceneFonts): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const GREEN = '#2f7d5b';
  ctx.clearRect(0, 0, w, h);
  roundRect(ctx, 3, 3, w - 6, h - 6, h * 0.05);
  ctx.lineWidth = h * 0.06;
  ctx.strokeStyle = GREEN;
  ctx.stroke();
  ctx.fillStyle = GREEN;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `600 ${h * 0.5}px ${fonts.sans}`;
  if ('letterSpacing' in ctx) (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${h * 0.06}px`;
  ctx.fillText(text, w / 2 + h * 0.03, h / 2 + h * 0.03, w - h * 0.4);
}

/** Soft round glow, white on transparent; tinted by the material that uses it. */
export function drawGlow(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const s = canvas.width;
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.45)');
  g.addColorStop(0.6, 'rgba(255,255,255,0.1)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
}

/** The retrieval sweep: a bright line with a soft band trailing above it. */
export function drawSweep(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.8, 'rgba(255,255,255,0.22)');
  g.addColorStop(0.9, 'rgba(255,255,255,1)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // fade the two ends
  ctx.globalCompositeOperation = 'destination-in';
  const e = ctx.createLinearGradient(0, 0, w, 0);
  e.addColorStop(0, 'rgba(0,0,0,0)');
  e.addColorStop(0.08, 'rgba(0,0,0,1)');
  e.addColorStop(0.92, 'rgba(0,0,0,1)');
  e.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = e;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';
}

/** Dashed amber outline for the passage that was not retrieved. */
export function drawMissFrame(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(239,125,98,0.12)';
  roundRect(ctx, 5, 5, w - 10, h - 10, 3);
  ctx.fill();
  ctx.setLineDash([14, 9]);
  ctx.lineWidth = 6;
  ctx.strokeStyle = MISS;
  ctx.stroke();
}

/** One page of the statement on its own canvas (3:4), for a scene that lights the answer row itself. */
export function drawStatement(canvas: HTMLCanvasElement, f: SceneFacts, fonts: SceneFonts, mark = false): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.save();
  ctx.scale(canvas.width / PW, canvas.height / PH);
  statementPage(ctx, f, fonts, mark);
  ctx.restore();
}

/** Where the answer row sits on the statement page, as fractions of the page: its centre from the top, its
 *  height, and the left and right edges of the band. Null if the target row is not among the rows drawn. */
export function statementBand(f: SceneFacts): { y: number; h: number; x0: number; x1: number } | null {
  const i = f.rows.slice(0, 8).findIndex((r) => r.length > 1 && r[0] === f.target);
  if (i < 0) return null;
  return { y: (290 + i * 62) / PH, h: 54 / PH, x0: 40 / PW, x1: (PW - 40) / PW };
}

/** A plain page of grey text bars, for the loose sheets under the statement. */
export function drawProsePage(canvas: HTMLCanvasElement, seed: number): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.save();
  ctx.scale(canvas.width / PW, canvas.height / PH);
  prosePage(ctx, seed);
  ctx.restore();
}

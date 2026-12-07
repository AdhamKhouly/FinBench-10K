// Turns the untouched originals in assets-src/redesign/ into the shipped AVIF and WebP files in
// public/assets/redesign/photos/ (<name>-<width>.avif / .webp), then `node scripts/photo-index.mjs` rebuilds
// the registry. Credits and licences for every entry: ASSET_CREDITS.md.
//
//   node scripts/render-report-pages.mjs   # report page previews (from frozen/*.htm)
//   node scripts/optimize-images.mjs
//   node scripts/photo-index.mjs
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(root, 'assets-src/redesign');
const out = path.join(root, 'public/assets/redesign/photos');
const shots = path.resolve(root, '../workflows/Screenshots');

/** name, source file, output widths, optional crop (left, top, width, height in source pixels). */
const IMAGES = [
  // Report page previews rendered from the saved annual reports (public SEC filings).
  { name: 'report-costco-cover', file: path.join(src, 'reports/report-costco-cover.png'), widths: [480, 960] },
  { name: 'report-nike-cover', file: path.join(src, 'reports/report-nike-cover.png'), widths: [480, 960] },
  { name: 'report-costco-income-statement', file: path.join(src, 'reports/report-costco-income-statement.png'), widths: [720, 1440] },
  { name: 'report-costco-segment-note', file: path.join(src, 'reports/report-costco-segment-note.png'), widths: [720, 1440] },
  { name: 'report-nike-ebit', file: path.join(src, 'reports/report-nike-ebit.png'), widths: [720, 1440] },
  { name: 'report-covers', compose: ['reports/report-costco-cover.png', 'reports/report-nike-cover.png'], widths: [800, 1600] },
  // Our own n8n editor screenshots (WF-B benchmark runner, WF-C evaluation), cropped to the nodes.
  { name: 'n8n-benchmark-runner', file: path.join(shots, 'WF-B .png'), crop: [990, 222, 1160, 440], widths: [580, 1160] },
  { name: 'n8n-evaluation', file: path.join(shots, 'WF-C.png'), crop: [700, 360, 820, 300], widths: [410, 820] },
  // Company context photographs (Wikimedia Commons, CC0).
  { name: 'costco-warehouse', file: path.join(src, 'photos/costco-warehouse-neihu.jpg'), widths: [800, 1600] },
  { name: 'running-shoes-wall', file: path.join(src, 'photos/running-shoes-display.jpg'), widths: [800, 1600] },
];

/** The tops of two cover pages side by side on a cool grey ground, each with a soft shadow. */
async function compose(files) {
  // The top of each cover (title block and company name), so the text stays legible at card size.
  const tops = await Promise.all(files.map((f) => sharp(path.join(src, f)).extract({ left: 0, top: 0, width: 1632, height: 1280 }).png().toBuffer()));
  const pages = await Promise.all(tops.map((b) => sharp(b).resize({ width: 1100 }).png().toBuffer({ resolveWithObject: true })));
  const h = Math.max(...pages.map((p) => p.info.height));
  const gap = 90;
  const pad = 110;
  const W = pad * 2 + pages.reduce((s, p) => s + p.info.width, 0) + gap;
  const H = h + pad * 2;
  const layers = [];
  let x = pad;
  for (const [i, p] of pages.entries()) {
    const y = pad + (i ? 40 : 0) - 20;
    const shadow = await sharp({ create: { width: p.info.width + 80, height: p.info.height + 80, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite([{ input: await sharp({ create: { width: p.info.width, height: p.info.height, channels: 4, background: { r: 15, g: 23, b: 32, alpha: 0.28 } } }).png().toBuffer(), left: 40, top: 52 }])
      .blur(22).png().toBuffer();
    layers.push({ input: shadow, left: x - 40, top: y - 40 });
    layers.push({ input: p.data, left: x, top: y });
    x += p.info.width + gap;
  }
  return sharp({ create: { width: W, height: H, channels: 3, background: '#e3e8ee' } }).composite(layers).png().toBuffer();
}

await mkdir(out, { recursive: true });
for (const img of IMAGES) {
  let base = img.compose ? sharp(await compose(img.compose)) : sharp(img.file).rotate();
  if (img.crop) {
    const [left, top, width, height] = img.crop;
    base = sharp(await base.extract({ left, top, width, height }).toBuffer());
  }
  const buf = await base.png().toBuffer();
  const { width } = await sharp(buf).metadata();
  for (const w of img.widths) {
    const rw = Math.min(w, width);
    const resized = sharp(buf).resize({ width: rw });
    await resized.clone().avif({ quality: 52, effort: 6 }).toFile(path.join(out, `${img.name}-${w}.avif`));
    await resized.clone().webp({ quality: 80, effort: 6 }).toFile(path.join(out, `${img.name}-${w}.webp`));
  }
  console.log(`${img.name}: ${img.widths.join(', ')} (source ${width}px wide)`);
}

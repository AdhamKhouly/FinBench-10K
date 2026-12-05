const nf = new Intl.NumberFormat('en-US');

export const int = (v: number | null | undefined): string => (v == null ? 'n/a' : nf.format(Math.round(v)));

/** 0.8333 -> "83.3%", 1 -> "100%", 0.125 -> "12.5%". */
export function pct(v: number | null | undefined, digits = 1): string {
  if (v == null) return 'n/a';
  const x = v * 100;
  const s = x.toFixed(digits);
  return `${digits > 0 ? s.replace(/\.0+$/, '') : s}%`;
}
export const pct0 = (v: number | null | undefined): string => (v == null ? 'n/a' : `${Math.round(v * 100)}%`);
export const points = (v: number | null | undefined): string => (v == null ? 'n/a' : `${(v * 100).toFixed(1)} pts`);
export const usd = (v: number | null | undefined, digits = 4): string => (v == null ? 'n/a' : `$${v.toFixed(digits)}`);
export const secs = (ms: number | null | undefined): string => (ms == null ? 'n/a' : `${(ms / 1000).toFixed(1)} s`);
export const frac = (a: number, b: number): string => `${a} of ${b}`;

export function longDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}
export function unitValue(value: number | null, unit?: string): string {
  if (value == null) return 'null';
  if (unit === 'USD_millions') return `${value < 0 ? '(' : ''}$${nf.format(Math.abs(value))}${value < 0 ? ')' : ''} million`;
  if (unit === 'percent') return `${value}%`;
  return `${nf.format(value)}${unit ? ` ${unit}` : ''}`;
}
export function bytes(n: number): string {
  if (n > 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(n / 1024))} KB`;
}

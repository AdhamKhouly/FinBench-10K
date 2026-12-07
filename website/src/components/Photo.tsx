import type { CSSProperties } from 'react';
import { PHOTOS } from '@/lib/photos';

/** A photograph from the registry in src/lib/photos.ts: AVIF and WebP sources at several widths, the
 *  picture's own width and height so nothing shifts, a blurred placeholder behind it while it loads, lazy by
 *  default. Pictures are shown as they are (see .photo in globals.css); add className="photo-doc" for a report
 *  page preview and "photo-contain" to letterbox a wide screenshot.
 *
 *  - `grade`: "warm" (default: no change, the name is kept), "low" (slightly dimmed, for night sections) or
 *    "duotone" (greys).
 *  - `priority`: only for a picture in the first viewport; it is then fetched eagerly at high priority.
 *  - The frame takes the picture's aspect ratio unless `fill` is set, in which case it fills its parent.
 *  A name that is not in the registry renders an empty frame of the requested ratio. */
export function Photo({
  name, alt, sizes = '100vw', priority = false, grade = 'warm', fill = false, ratio, className = '', position, drift = false,
}: {
  name: string;
  /** Empty string for a decorative picture. */
  alt: string;
  sizes?: string;
  priority?: boolean;
  grade?: 'warm' | 'low' | 'duotone';
  fill?: boolean;
  /** Crop to this ratio (width / height) instead of the picture's own. */
  ratio?: number;
  className?: string;
  /** CSS object-position for the crop. */
  position?: string;
  /** Moves a little slower than the page while it crosses the viewport (ignored with reduced motion). */
  drift?: boolean;
}) {
  const p = PHOTOS[name];
  const style: CSSProperties = {
    ...(fill ? { position: 'absolute', inset: 0 } : { aspectRatio: String(ratio ?? (p ? p.width / p.height : 3 / 2)) }),
    ...(p?.blur ? { backgroundImage: `url("${p.blur}")` } : {}),
  };
  const cls = `photo ${grade === 'low' ? 'photo-low' : grade === 'duotone' ? 'photo-duotone' : ''} ${drift ? 'drift' : ''} ${className}`;
  if (!p) return <span className={cls} style={style} data-photo-missing={name} role={alt ? 'img' : undefined} aria-label={alt || undefined} />;
  const set = (ext: string) => p.widths.map((w) => `${p.base}-${w}.${ext} ${w}w`).join(', ');
  const largest = p.widths.at(-1);
  return (
    <picture className={cls} style={style} data-photo={name}>
      {p.formats.includes('avif') ? <source type="image/avif" srcSet={set('avif')} sizes={sizes} /> : null}
      <source type="image/webp" srcSet={set('webp')} sizes={sizes} />
      {/* A plain img: with a static export next/image would not optimise anything. */}
      <img
        src={`${p.base}-${largest}.webp`}
        alt={alt}
        width={p.width}
        height={p.height}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : undefined}
        decoding="async"
        style={position ? { objectPosition: position } : undefined}
      />
    </picture>
  );
}

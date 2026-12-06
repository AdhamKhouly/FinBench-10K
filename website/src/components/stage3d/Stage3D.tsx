'use client';

import { useInView } from 'motion/react';
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { useHydrated, useReducedMotionPref, useWebGL } from '@/lib/hooks';

export interface StageContext {
  /** True while the stage is on screen: pass it to StageCanvas so rendering pauses off screen. */
  active: boolean;
  /** Call once the first frame is drawn; the fallback then fades out. */
  onReady: () => void;
}

/** Shared frame for every 3D scene on the site.
 *
 *  - `fallback` is server-rendered and is all a visitor sees without WebGL, with reduced motion, without
 *    JavaScript, and until the scene has drawn its first frame. It stays in the DOM afterwards, hidden.
 *  - `children` is a render prop that returns the scene, which must be a `next/dynamic` import with
 *    `ssr: false` so three.js is fetched only when this component decides to mount it.
 *  - `mount="near"` mounts when the stage is within `margin` of the viewport; `mount="idle"` (for a scene
 *    above the fold) waits for the page to load and the main thread to go quiet first.
 *  - With `still`, the scene is also skipped when the visitor asked for reduced motion (default true).
 */
export function Stage3D({
  fallback, children, className = '', label, mount = 'near', margin = '700px 0px', still = true, grab = false, testId,
}: {
  fallback: ReactNode;
  children: (ctx: StageContext) => ReactNode;
  className?: string;
  /** Describes the scene for assistive technology. */
  label: string;
  mount?: 'near' | 'idle';
  margin?: string;
  still?: boolean;
  /** Shows a grab cursor: the scene can be dragged. */
  grab?: boolean;
  testId?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const hydrated = useHydrated();
  const reduced = useReducedMotionPref();
  const webgl = useWebGL();
  const near = useInView(ref, { once: true, margin: margin as never });
  const active = useInView(ref);
  const [idle, setIdle] = useState(mount !== 'idle');
  const [ready, setReady] = useState(false);
  const onReady = useCallback(() => setReady(true), []);

  useEffect(() => {
    if (mount !== 'idle') return;
    let timer = 0;
    let handle = 0;
    let started = false;
    // Parsing three.js and compiling the scene's shaders costs the main thread several hundred milliseconds
    // (seconds on a phone). The scene waits for the visitor's first sign of life (pointer, touch, scroll or
    // key) or six quiet seconds, whichever comes first, so the page is interactive before the 3D work starts.
    // Until then the server-rendered fallback is what shows.
    const events = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'] as const;
    const go = () => {
      if (started) return;
      started = true;
      events.forEach((e) => window.removeEventListener(e, go));
      const ric = window.requestIdleCallback;
      if (ric) handle = ric(() => setIdle(true), { timeout: 2500 });
      else timer = window.setTimeout(() => setIdle(true), 300);
    };
    const start = () => {
      timer = window.setTimeout(go, 6000);
      events.forEach((e) => window.addEventListener(e, go, { once: true, passive: true }));
    };
    if (document.readyState === 'complete') start();
    else window.addEventListener('load', start, { once: true });
    return () => {
      window.removeEventListener('load', start);
      events.forEach((e) => window.removeEventListener(e, go));
      window.clearTimeout(timer);
      if (handle) window.cancelIdleCallback?.(handle);
    };
  }, [mount]);

  const use3d = hydrated && webgl && near && idle && !(still && reduced);
  return (
    <div ref={ref} className={`stage3d ${className}`} data-ready={use3d && ready} data-3d={use3d} data-grab={grab || undefined} data-testid={testId}>
      <div className="stage3d-fallback h-full w-full">{fallback}</div>
      {use3d ? (
        <div className="stage3d-canvas" role="img" aria-label={label}>
          {children({ active, onReady })}
        </div>
      ) : null}
    </div>
  );
}

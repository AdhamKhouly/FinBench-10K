'use client';

import { useSyncExternalStore } from 'react';

const QUERY = '(prefers-reduced-motion: reduce)';
function subscribeMotion(cb: () => void): () => void {
  const m = window.matchMedia(QUERY);
  m.addEventListener('change', cb);
  return () => m.removeEventListener('change', cb);
}
/** True when the visitor asked for reduced motion. False during server rendering. */
export function useReducedMotionPref(): boolean {
  return useSyncExternalStore(subscribeMotion, () => window.matchMedia(QUERY).matches, () => false);
}

let webgl: boolean | undefined;
function detectWebGL(): boolean {
  if (webgl !== undefined) return webgl;
  try {
    const c = document.createElement('canvas');
    webgl = Boolean(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    webgl = false;
  }
  return webgl;
}
const noop = () => () => {};
/** True once the browser has confirmed WebGL. False on the server and before hydration. */
export function useWebGL(): boolean {
  return useSyncExternalStore(noop, detectWebGL, () => false);
}
/** True after hydration. */
export function useHydrated(): boolean {
  return useSyncExternalStore(noop, () => true, () => false);
}

'use client';

/* The three.js half of the shared 3D stage. Import this file only from scene modules that are themselves
 * loaded with next/dynamic({ ssr: false }), so three.js stays out of the first load. */
import { Canvas, type CanvasProps, useFrame, useThree } from '@react-three/fiber';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

/** Calls onReady after the scene has drawn a few frames, so the fallback never fades to an empty canvas. */
function FirstFrame({ onReady, frames = 3 }: { onReady?: () => void; frames?: number }) {
  const n = useRef(0);
  useFrame(() => {
    if (n.current > frames) return;
    n.current += 1;
    if (n.current === frames) onReady?.();
  });
  return null;
}

/** Canvas with the site's defaults: device pixel ratio capped at 1.75, rendering paused while `active` is
 *  false, transparent background, sRGB output with ACES tone mapping unless `flat`. */
export function StageCanvas({ active = true, onReady, children, dpr = [1, 1.75], gl, ...rest }: { active?: boolean; onReady?: () => void; children: ReactNode } & Omit<CanvasProps, 'children'>) {
  return (
    <Canvas frameloop={active ? 'always' : 'never'} dpr={dpr} gl={{ antialias: true, alpha: true, powerPreference: 'high-performance', ...(gl as object) }} aria-hidden="true" {...rest}>
      <FirstFrame onReady={onReady} />
      {children}
    </Canvas>
  );
}

/* ---------------------------------------------------------------- loaders */
let gltfLoader: GLTFLoader | undefined;
const gltfCache = new Map<string, Promise<GLTF>>();
/** Loads a GLB (meshopt-compressed geometry and WebP textures are supported). Cached per URL. */
export function loadGLB(url: string): Promise<GLTF> {
  if (!gltfLoader) {
    gltfLoader = new GLTFLoader();
    gltfLoader.setMeshoptDecoder(MeshoptDecoder);
  }
  let p = gltfCache.get(url);
  if (!p) {
    p = gltfLoader.loadAsync(url);
    gltfCache.set(url, p);
  }
  return p;
}

/** A GLB scene once it has loaded, else null. A failed download leaves the rest of the scene as it is. */
export function useGLB(url: string): THREE.Group | null {
  const [scene, setScene] = useState<THREE.Group | null>(null);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    let live = true;
    loadGLB(url).then((g) => {
      if (!live) return;
      setScene(g.scene.clone(true));
      invalidate();
    }, () => {});
    return () => { live = false; };
  }, [url, invalidate]);
  return scene;
}

const texLoader = new THREE.TextureLoader();
/** A colour or data texture once loaded, else null. `srgb` for colour maps, not for normal or roughness maps. */
export function useTexture(url: string | null, { srgb = true, repeat = 1, anisotropy = 4 }: { srgb?: boolean; repeat?: number; anisotropy?: number } = {}): THREE.Texture | null {
  const [tex, setTex] = useState<THREE.Texture | null>(null);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    if (!url) return;
    let live = true;
    let made: THREE.Texture | undefined;
    texLoader.load(url, (t) => {
      if (!live) { t.dispose(); return; }
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(repeat, repeat);
      t.anisotropy = anisotropy;
      made = t;
      setTex(t);
      invalidate();
    }, undefined, () => {});
    return () => { live = false; made?.dispose(); };
  }, [url, srgb, repeat, anisotropy, invalidate]);
  return tex;
}

/** Sets an HDRI as the scene's environment light (not its background). Loaded after the first frames. */
export function Environment({ url, intensity = 1, rotation = 0 }: { url: string; intensity?: number; rotation?: number }) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    let live = true;
    let env: THREE.WebGLRenderTarget | undefined;
    new HDRLoader().load(url, (hdr) => {
      if (!live) { hdr.dispose(); return; }
      hdr.mapping = THREE.EquirectangularReflectionMapping;
      const pmrem = new THREE.PMREMGenerator(gl);
      env = pmrem.fromEquirectangular(hdr);
      pmrem.dispose();
      hdr.dispose();
      scene.environment = env.texture;
      scene.environmentIntensity = intensity;
      scene.environmentRotation.set(0, rotation, 0);
      invalidate();
    }, undefined, () => {});
    return () => {
      live = false;
      if (scene.environment === env?.texture) scene.environment = null;
      env?.dispose();
    };
  }, [url, intensity, rotation, gl, scene, invalidate]);
  return null;
}

'use client';

/* The hero still life: the filing on a desk under a lamp. Real CC0 props, textures and HDRI from Poly Haven
 * (ASSET_CREDITS.md); the top page is drawn from the frozen filing text. Units are metres. Loaded only by
 * HeroStage through next/dynamic, so three.js is not in the first load. */
import { useFrame, useThree } from '@react-three/fiber';
import { type RefObject, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Environment, StageCanvas, useGLB, useTexture } from '@/components/stage3d/StageCanvas';
import { drawProsePage, drawStatement, readFonts, statementBand, type SceneFacts } from '@/components/story/sceneTextures';

export interface Orbit { yaw: number; pitch: number }

/** Shipped files (public/assets/redesign, CC0 Poly Haven, credits in ASSET_CREDITS.md). Each is optional: the
 *  scene is complete without it and gains it when it arrives. */
export const HERO_ASSETS = {
  env: '/assets/redesign/hdri/fireplace-256.hdr',
  table: '/assets/redesign/models/wooden-table.glb',
  wood: { map: '/assets/redesign/textures/dark-wood-diff-1024.webp', normal: '/assets/redesign/textures/dark-wood-nor-gl-1024.webp', rough: '/assets/redesign/textures/dark-wood-rough-1024.webp' },
  paper: '/assets/redesign/textures/paper001-normal-1024.webp',
  lamp: '/assets/redesign/models/desk-lamp.glb',
  notepads: '/assets/redesign/models/office-notepads.glb',
  spectacles: '/assets/redesign/models/round-spectacles.glb',
  pens: '/assets/redesign/models/stationery-supplies.glb',
};

const PAGE_W = 0.216;
const PAGE_H = 0.279;
const STACK_T = 0.014;
const PAGE_YAW = 0.16;
const FOV = 30;
const LOOK = new THREE.Vector3(0.015, 0.02, 0.0);
const YAW_MAX = 0.55;
const PITCH_MAX = 0.2;
const lampHead = new THREE.Vector3(0.06, 0.38, -0.1);

/** A prop scaled to a real-world size and set down on the table top (y = 0), centred on (x, z). `size` is
 *  the length in metres of its longest horizontal side, or its height with `by: 'height'`. */
function Prop({ url, at, turn = 0, size, by = 'width', onBox, tint }: { url: string; at: [number, number]; turn?: number; size: number; by?: 'width' | 'height'; onBox?: (b: THREE.Box3) => void; tint?: (m: THREE.MeshStandardMaterial) => void }) {
  const scene = useGLB(url);
  const placed = useMemo(() => {
    if (!scene) return null;
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.castShadow = true;
      m.receiveShadow = true;
      if (tint) (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => tint(x as THREE.MeshStandardMaterial));
    });
    const box = new THREE.Box3().setFromObject(scene);
    const dim = box.getSize(new THREE.Vector3());
    const k = size / Math.max(1e-6, by === 'height' ? dim.y : Math.max(dim.x, dim.z));
    const c = box.getCenter(new THREE.Vector3());
    return { k, offset: new THREE.Vector3(-c.x * k, -box.min.y * k, -c.z * k) };
  }, [scene, size, by, tint]);
  useEffect(() => {
    if (scene && placed && onBox) onBox(new THREE.Box3().setFromObject(scene));
  }, [scene, placed, onBox]);
  if (!scene || !placed) return null;
  return (
    <group position={[at[0], 0, at[1]]} rotation-y={turn}>
      <primitive object={scene} position={placed.offset} scale={placed.k} />
    </group>
  );
}

/** The real wooden table: scaled to 1.7 m and lowered so its top is at y = 0. Until it loads, a plane with
 *  the dark wood texture stands in. */
function Table() {
  const scene = useGLB(HERO_ASSETS.table);
  const placed = useMemo(() => {
    if (!scene) return null;
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.receiveShadow = true;
      m.castShadow = false;
    });
    const box = new THREE.Box3().setFromObject(scene);
    const dim = box.getSize(new THREE.Vector3());
    const k = 1.7 / Math.max(dim.x, dim.z);
    const c = box.getCenter(new THREE.Vector3());
    return { k, offset: new THREE.Vector3(-c.x * k, -box.max.y * k, -c.z * k) };
  }, [scene]);
  if (!scene || !placed) return <Desk />;
  return <primitive object={scene} position={placed.offset} scale={placed.k} rotation-y={0} />;
}

function Desk() {
  const map = useTexture(HERO_ASSETS.wood.map, { repeat: 2.2, anisotropy: 8 });
  const normal = useTexture(HERO_ASSETS.wood.normal, { srgb: false, repeat: 2.2 });
  const rough = useTexture(HERO_ASSETS.wood.rough, { srgb: false, repeat: 2.2 });
  return (
    <mesh rotation-x={-Math.PI / 2} receiveShadow>
      <planeGeometry args={[4, 4]} />
      <meshStandardMaterial color={map ? '#ffffff' : '#3a2a1c'} map={map} normalMap={normal} roughnessMap={rough} roughness={rough ? 1 : 0.62} metalness={0} envMapIntensity={0.5} />
    </mesh>
  );
}

function canvasTexture(draw: (c: HTMLCanvasElement) => void, w = 1024, h = 1365): { canvas: HTMLCanvasElement; tex: THREE.CanvasTexture } {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return { canvas, tex };
}

function Filing({ facts }: { facts: SceneFacts }) {
  const invalidate = useThree((s) => s.invalidate);
  const page = useMemo(() => canvasTexture((c) => drawStatement(c, facts, readFonts())), [facts]);
  const under = useMemo(() => [canvasTexture((c) => drawProsePage(c, 3), 512, 683), canvasTexture((c) => drawProsePage(c, 17), 512, 683)], []);
  const band = statementBand(facts);
  const bandW = band ? (band.x1 - band.x0) * PAGE_W : 0;
  const bandX0 = band ? (band.x0 - 0.5) * PAGE_W : 0;
  const bandZ = band ? (band.y - 0.5) * PAGE_H : 0;
  const mark = useRef<THREE.Mesh>(null);
  const markMat = useRef<THREE.MeshBasicMaterial>(null);
  const glow = useRef<THREE.PointLight>(null);
  const t0 = useRef<number | null>(null);

  useEffect(() => {
    let live = true;
    document.fonts.ready.then(() => {
      if (!live) return;
      drawStatement(page.canvas, facts, readFonts());
      page.tex.needsUpdate = true;
      invalidate();
    });
    return () => { live = false; };
  }, [page, facts, invalidate]);
  useEffect(() => () => { page.tex.dispose(); under.forEach((u) => u.tex.dispose()); }, [page, under]);

  // The amber light finds the row: the stroke draws from the left a moment after the scene appears, then breathes.
  useFrame((state) => {
    if (t0.current == null) t0.current = state.clock.elapsedTime;
    const t = state.clock.elapsedTime - t0.current;
    const k = Math.min(1, Math.max(0, (t - 0.9) / 1.3));
    const e = 1 - (1 - k) ** 3;
    if (mark.current) {
      mark.current.scale.x = Math.max(0.0001, e);
      mark.current.position.x = bandX0 + (bandW * e) / 2;
    }
    if (markMat.current) markMat.current.opacity = 0.5 + Math.sin(t * 1.4) * 0.05;
    if (glow.current) glow.current.intensity = e * (0.05 + Math.sin(t * 1.4) * 0.008);
  });

  const edge = '#e6dfd0';
  return (
    <group rotation-y={PAGE_YAW} position={[0, 0, 0.01]}>
      {/* loose sheets under the stack */}
      {under.map((u, i) => (
        <mesh key={i} rotation-x={-Math.PI / 2} rotation-z={i ? -0.2 : 0.13} position={[i ? 0.035 : -0.03, 0.0006 + i * 0.0005, i ? 0.02 : -0.012]} receiveShadow castShadow>
          <planeGeometry args={[PAGE_W, PAGE_H]} />
          <meshStandardMaterial map={u.tex} roughness={0.9} />
        </mesh>
      ))}
      {/* the filing: a ream of pages with the statement on top */}
      <mesh position={[0, 0.002 + STACK_T / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[PAGE_W, STACK_T, PAGE_H]} />
        <meshStandardMaterial color={edge} roughness={0.95} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.002 + STACK_T + 0.0004, 0]} receiveShadow>
        <planeGeometry args={[PAGE_W, PAGE_H]} />
        <meshStandardMaterial map={page.tex} roughness={0.88} />
      </mesh>
      {band ? (
        <>
          <mesh ref={mark} rotation-x={-Math.PI / 2} position={[bandX0, 0.002 + STACK_T + 0.0009, bandZ]} renderOrder={2}>
            <planeGeometry args={[bandW, band.h * PAGE_H]} />
            <meshBasicMaterial ref={markMat} color="#f2a531" transparent opacity={0.5} depthWrite={false} blending={THREE.MultiplyBlending} premultipliedAlpha toneMapped={false} />
          </mesh>
          <pointLight ref={glow} color="#f2a531" intensity={0} distance={0.3} decay={2} position={[0, 0.06, bandZ]} />
        </>
      ) : null}
    </group>
  );
}

function Rig({ orbit }: { orbit: RefObject<Orbit> }) {
  const cur = useRef({ yaw: 0, pitch: 0 });
  const gl = useThree((s) => s.gl);

  // Drag to turn, within limits. Horizontal drags only on touch, so the page still scrolls.
  useEffect(() => {
    const el = gl.domElement;
    let id = -1;
    let x = 0;
    let y = 0;
    const down = (e: PointerEvent) => {
      id = e.pointerId;
      x = e.clientX;
      y = e.clientY;
      if (e.pointerType === 'mouse') el.setPointerCapture(id);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      const o = orbit.current;
      if (!o) return;
      o.yaw = THREE.MathUtils.clamp(o.yaw - ((e.clientX - x) / el.clientWidth) * 1.6, -YAW_MAX, YAW_MAX);
      if (e.pointerType === 'mouse') o.pitch = THREE.MathUtils.clamp(o.pitch + ((e.clientY - y) / el.clientHeight) * 0.9, -PITCH_MAX, PITCH_MAX);
      x = e.clientX;
      y = e.clientY;
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId === id) id = -1;
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
    };
  }, [gl, orbit]);

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.1);
    const t = state.clock.elapsedTime;
    const o = orbit.current ?? { yaw: 0, pitch: 0 };
    const k = 1 - Math.exp(-delta * 5);
    cur.current.yaw += (o.yaw - cur.current.yaw) * k;
    cur.current.pitch += (o.pitch - cur.current.pitch) * k;
    // Fit. Wide screens: the page sits right of centre (an off-axis lens shift), so the headline has the dark
    // half of the table. Narrow screens: the stage is its own block, the page centred and closer.
    const aspect = state.size.width / Math.max(1, state.size.height);
    const tan = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const wide = aspect > 1.25;
    const dist = (wide ? Math.max(0.95, 0.3 / (2 * tan)) : Math.max(0.66, 0.36 / (2 * tan * aspect)));
    const cam = state.camera as THREE.PerspectiveCamera;
    const shift = wide ? -0.17 * 2 * tan * aspect * cam.filmGauge : 0;
    if (Math.abs(cam.filmOffset - shift) > 0.01) {
      cam.filmOffset = shift;
      cam.updateProjectionMatrix();
    }
    const yaw = 0.2 + cur.current.yaw + Math.sin(t * 0.21) * 0.035;
    const pitch = 0.56 + cur.current.pitch + Math.sin(t * 0.17) * 0.012;
    state.camera.position.set(LOOK.x + Math.sin(yaw) * Math.cos(pitch) * dist, LOOK.y + Math.sin(pitch) * dist, LOOK.z + Math.cos(yaw) * Math.cos(pitch) * dist);
    state.camera.lookAt(LOOK);
  });
  return null;
}

function Lamp() {
  const light = useRef<THREE.SpotLight>(null);
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    const l = light.current;
    if (!l) return;
    l.target.position.set(0.0, 0, 0.02);
    scene.add(l.target);
    return () => { scene.remove(l.target); };
  }, [scene]);
  return (
    <spotLight
      ref={light}
      position={lampHead}
      color="#ffd8a3"
      intensity={1.6}
      angle={0.5}
      penumbra={0.85}
      decay={2}
      distance={2.2}
      castShadow
      shadow-mapSize-width={1024}
      shadow-mapSize-height={1024}
      shadow-bias={-0.0006}
      shadow-radius={6}
    />
  );
}

/** The lamp's own enamel is a saturated orange-red that fights the amber accent: darken it to a bronze-black
 *  enamel, and let the bulb material glow warm. */
function lampTint(m: THREE.MeshStandardMaterial) {
  if (!m?.isMeshStandardMaterial) return;
  if (/light/i.test(m.name)) {
    m.emissive = new THREE.Color('#ffd8a3');
    m.emissiveIntensity = 2.2;
    return;
  }
  m.color.multiply(new THREE.Color('#3a332b'));
  m.roughness = Math.min(1, (m.roughness ?? 0.5) + 0.1);
}

export default function HeroScene({ facts, orbit, active, onReady }: { facts: SceneFacts; orbit: RefObject<Orbit>; active: boolean; onReady: () => void }) {
  return (
    <StageCanvas
      active={active}
      onReady={onReady}
      shadows="soft"
      camera={{ position: [0.2, 0.45, 0.5], fov: FOV, near: 0.02, far: 12 }}
      gl={{ toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 0.95 }}
      data-testid="hero-3d"
    >
      <fog attach="fog" args={['#0c0b0a', 1.25, 2.9]} />
      <Environment url={HERO_ASSETS.env} intensity={0.07} rotation={1.1} />
      <hemisphereLight args={['#ffe2bd', '#120e0a', 0.05]} />
      <Lamp />
      <Rig orbit={orbit} />
      <Table />
      <Filing facts={facts} />
      <Prop url={HERO_ASSETS.lamp} at={[0.42, -0.3]} turn={0.35} size={0.6} by="height" tint={lampTint} />
      <Prop url={HERO_ASSETS.notepads} at={[0.4, 0.02]} turn={-1.2} size={0.42} />
      <Prop url={HERO_ASSETS.spectacles} at={[0.19, 0.06]} turn={-0.9} size={0.13} />
      <Prop url={HERO_ASSETS.pens} at={[0.36, -0.3]} turn={-0.4} size={0.3} />
    </StageCanvas>
  );
}

'use client';

/* The deck's one 3D scene: Costco's filing on a desk under a lamp. The canvas is created once and kept;
 * each slide that uses it only names a state (SceneKey) and a reveal step, and every value below (camera,
 * the stack, the cut cards, the model's light, the answer form) eases toward that state's target in about
 * half a second. Loaded only through DeskStage with next/dynamic, so three.js is not in the first load.
 * Props, textures and HDRI: CC0 Poly Haven and ambientCG (ASSET_CREDITS.md). Filing text and chunk
 * positions come from src/data through DeckFacts. Units are metres. */
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Environment, StageCanvas, useGLB, useTexture } from '@/components/stage3d/StageCanvas';

export type SceneKey = 'desk' | 'empty' | 'handover' | 'chunks' | 'pipeline';
export interface SceneFacts {
  heading: string;
  note: string;
  columns: string[];
  rows: string[][];
  target: string;
  question: string;
  chunks: number;
  lit: number[];
  answer: { company: string; period: string; value: string; unit: string; basis: string; evidence: string };
}

const A = {
  env: '/assets/redesign/hdri/fireplace-256.hdr',
  table: '/assets/redesign/models/wooden-table.glb',
  wood: '/assets/redesign/textures/dark-wood-diff-1024.webp',
  lamp: '/assets/redesign/models/desk-lamp.glb',
  spectacles: '/assets/redesign/models/round-spectacles.glb',
  pens: '/assets/redesign/models/stationery-supplies.glb',
};

const PAGE_W = 0.216;
const PAGE_H = 0.279;
const STACK = 0.016;
const COLS = 20;
const CW = 0.0135;
const CD = 0.0108;
const GX = 0.0162;
const GZ = 0.0152;

type V3 = [number, number, number];
interface Shot { pos: V3; look: V3; land: [number, number]; port: [number, number]; pb?: number }
const SHOTS: Record<SceneKey, Shot> = {
  desk: { pos: [0.06, 0.4, 0.36], look: [0, 0, 0.005], land: [0.71, 0.5], port: [0.5, 0.72] },
  empty: { pos: [0.02, 0.5, 0.42], look: [0, 0, 0.03], land: [0.71, 0.5], port: [0.5, 0.6] },
  handover: { pos: [0.27, 0.5, 0.62], look: [0.27, 0.07, 0], land: [0.7, 0.5], port: [0.5, 0.56], pb: 1.35 },
  chunks: { pos: [0.0, 0.72, 0.46], look: [0, 0, 0.0], land: [0.71, 0.42], port: [0.5, 0.6], pb: 1.25 },
  pipeline: { pos: [0.27, 1.0, 1.18], look: [0.27, 0.03, 0], land: [0.69, 0.33], port: [0.5, 0.5], pb: 1.2 },
};

interface Target { stack: number; stackX: number; page: number; mark: number; q: number; cut: number; lit: number; travel: number; beam: number; beamX: number; cardX: number; answer: number; tick: number }
function target(key: SceneKey, step: number, total: number): Target {
  const on = (k: number) => total <= 0 || step >= total || step > k;
  const t: Target = { stack: 1, stackX: 0, page: 1, mark: 0, q: 0, cut: 0, lit: 0, travel: 0, beam: 0, beamX: 0.42, cardX: 0.56, answer: 0, tick: 0 };
  if (key === 'desk') t.mark = on(1) ? 1 : 0;
  if (key === 'empty') Object.assign(t, { stack: 0, page: 0, q: 1 });
  if (key === 'handover') Object.assign(t, { stackX: on(0) ? 0.2 : 0.06, beam: 1, beamX: 0.42 });
  if (key === 'chunks') Object.assign(t, { stack: 0, page: 0, cut: on(0) ? 1 : 0.15, lit: on(2) ? (on(3) ? 1.6 : 1) : 0 });
  if (key === 'pipeline') {
    const cut = on(2);
    Object.assign(t, { stack: cut ? 0 : 1, page: cut ? 0 : 1, cut: cut ? 1 : 0, lit: cut ? 1 : 0, beamX: 0.3, cardX: 0.54, beam: on(3) ? 1 : 0, travel: on(3) ? 1 : 0, answer: on(4) ? 1 : 0, tick: on(5) ? 1 : 0 });
  }
  return t;
}

/* ---------------------------------------------------------------- canvas drawings (from DeckFacts) */
function fonts() {
  const s = getComputedStyle(document.documentElement);
  const v = (n: string, f: string) => {
    const x = s.getPropertyValue(n).trim();
    return x ? `${x}, ${f}` : f;
  };
  return { serif: v('--font-fraunces', 'Georgia, serif'), mono: v('--font-plex-mono', 'Menlo, monospace'), sans: v('--font-schibsted', 'system-ui, sans-serif') };
}
function makeCanvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return { c, tex };
}

/** Draws the statement page and returns where the target row sits, as fractions of the page. */
function drawStatement(c: HTMLCanvasElement, f: SceneFacts): { y: number; h: number } {
  const ctx = c.getContext('2d')!;
  const W = c.width;
  const H = c.height;
  const F = fonts();
  ctx.fillStyle = '#f3eee3';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#14110f';
  ctx.textAlign = 'center';
  ctx.font = `500 44px ${F.serif}`;
  ctx.fillText('COSTCO WHOLESALE CORPORATION', W / 2, 130);
  ctx.font = `400 40px ${F.serif}`;
  ctx.fillText(f.heading, W / 2, 190);
  ctx.font = `400 26px ${F.sans}`;
  ctx.fillStyle = '#5a5246';
  ctx.fillText(f.note, W / 2, 232);
  const L = 80;
  const cols = [600, 790, 960];
  ctx.textAlign = 'right';
  ctx.font = `400 21px ${F.sans}`;
  f.columns.forEach((h, i) => {
    const [a, b] = h.split(/,\s*/);
    ctx.fillText(a ?? h, cols[i]!, 312);
    ctx.fillText(b ?? '', cols[i]!, 338);
  });
  ctx.fillStyle = '#14110f';
  ctx.fillRect(L, 356, W - 2 * L, 2);
  let y = 410;
  let hit = { y: 0, h: 0 };
  const rowH = 66;
  for (const r of f.rows) {
    if (r.length === 1) {
      ctx.textAlign = 'left';
      ctx.font = `600 22px ${F.sans}`;
      ctx.fillStyle = '#5a5246';
      ctx.fillText(r[0]!, L, y + 10);
      y += rowH * 0.85;
      continue;
    }
    if (r[0] === f.target) hit = { y: (y - 20) / H, h: 42 / H };
    ctx.textAlign = 'left';
    ctx.font = `400 28px ${F.sans}`;
    ctx.fillStyle = '#14110f';
    ctx.fillText(r[0]!, L, y + 10);
    ctx.textAlign = 'right';
    ctx.font = `400 28px ${F.mono}`;
    r.slice(1).forEach((v, i) => ctx.fillText(v, cols[i]!, y + 10));
    ctx.fillStyle = 'rgba(20,17,15,0.14)';
    ctx.fillRect(L, y + 30, W - 2 * L, 1);
    y += rowH;
  }
  // the rest of the page: the prose that continues the statement, drawn as soft lines
  ctx.fillStyle = 'rgba(20,17,15,0.13)';
  let ry = y + 50;
  let k = 7;
  while (ry < H - 90) {
    k = (k * 1103515245 + 12345) % 2147483648;
    ctx.fillRect(L, ry, (W - 2 * L) * (0.55 + (k % 1000) / 2300), 12);
    ry += 30;
  }
  return hit;
}

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const w of text.split(' ')) {
    const t = line ? `${line} ${w}` : w;
    if (ctx.measureText(t).width > max && line) {
      out.push(line);
      line = w;
    } else line = t;
  }
  if (line) out.push(line);
  return out;
}
function drawQuestion(c: HTMLCanvasElement, f: SceneFacts) {
  const ctx = c.getContext('2d')!;
  const F = fonts();
  ctx.fillStyle = '#fbf8f0';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = '#8a5300';
  ctx.font = `500 30px ${F.mono}`;
  ctx.fillText('QUESTION C01', 56, 84);
  ctx.fillStyle = '#14110f';
  ctx.font = `400 56px ${F.serif}`;
  wrap(ctx, f.question, c.width - 112).forEach((l, i) => ctx.fillText(l, 56, 170 + i * 70));
}
function drawAnswer(c: HTMLCanvasElement, f: SceneFacts) {
  const ctx = c.getContext('2d')!;
  const F = fonts();
  ctx.fillStyle = '#fbf8f0';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = '#5a5246';
  ctx.font = `500 30px ${F.mono}`;
  ctx.fillText('ANSWER FORM', 56, 78);
  const rows: [string, string][] = [['company', f.answer.company], ['period', f.answer.period], ['value', f.answer.value], ['unit', f.answer.unit], ['basis', f.answer.basis]];
  rows.forEach(([k, v], i) => {
    const y = 160 + i * 84;
    ctx.fillStyle = 'rgba(20,17,15,0.15)';
    ctx.fillRect(56, y - 54, c.width - 112, 2);
    ctx.fillStyle = '#5a5246';
    ctx.font = `400 36px ${F.mono}`;
    ctx.fillText(k, 56, y);
    ctx.fillStyle = '#14110f';
    ctx.font = `500 ${k === 'value' ? 52 : 38}px ${F.mono}`;
    ctx.fillText(v, 330, y);
  });
  ctx.fillStyle = '#5a5246';
  ctx.font = `400 26px ${F.mono}`;
  ctx.fillText('evidence', 56, 600);
  ctx.fillStyle = '#14110f';
  wrap(ctx, f.answer.evidence, c.width - 386).slice(0, 2).forEach((l, i) => ctx.fillText(l, 330, 600 + i * 34));
}

/* ---------------------------------------------------------------- props */
function Prop({ url, at, turn = 0, size, by = 'width', tint }: { url: string; at: [number, number]; turn?: number; size: number; by?: 'width' | 'height'; tint?: (m: THREE.MeshStandardMaterial) => void }) {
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
  if (!scene || !placed) return null;
  return (
    <group position={[at[0], 0, at[1]]} rotation-y={turn}>
      <primitive object={scene} position={placed.offset} scale={placed.k} />
    </group>
  );
}
function lampTint(m: THREE.MeshStandardMaterial) {
  if (!m?.isMeshStandardMaterial || m.userData.deckTinted) return;
  m.userData.deckTinted = true;
  if (/light/i.test(m.name)) {
    m.emissive = new THREE.Color('#ffd8a3');
    m.emissiveIntensity = 2.2;
    return;
  }
  m.color.multiply(new THREE.Color('#3a332b'));
}
function Table() {
  const scene = useGLB(A.table);
  const map = useTexture(A.wood, { repeat: 2.2, anisotropy: 8 });
  const placed = useMemo(() => {
    if (!scene) return null;
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) m.receiveShadow = true;
    });
    const box = new THREE.Box3().setFromObject(scene);
    const dim = box.getSize(new THREE.Vector3());
    const k = 2.1 / Math.max(dim.x, dim.z);
    const c = box.getCenter(new THREE.Vector3());
    return { k, offset: new THREE.Vector3(-c.x * k + 0.25, -box.max.y * k, -c.z * k - 0.05) };
  }, [scene]);
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.0005, 0]} receiveShadow>
        <planeGeometry args={[5, 5]} />
        <meshStandardMaterial color={map ? '#ffffff' : '#3a2a1c'} map={map} roughness={0.7} />
      </mesh>
      {scene && placed ? <primitive object={scene} position={placed.offset} scale={placed.k} /> : null}
    </>
  );
}

/* ---------------------------------------------------------------- the moving parts */
const damp = (a: number, b: number, k: number) => a + (b - a) * k;
/** Flags canvas textures for re-upload (kept outside components so the hooks linter sees no mutation). */
function markDirty(...t: THREE.Texture[]) {
  t.forEach((x) => { x.needsUpdate = true; });
}

function World({ facts, sceneKey, step, total, active }: { facts: SceneFacts; sceneKey: SceneKey; step: number; total: number; active: boolean }) {
  const invalidate = useThree((s) => s.invalidate);
  const scene = useThree((s) => s.scene);
  const page = useMemo(() => makeCanvas(1024, 1323), []);
  const qcard = useMemo(() => makeCanvas(1024, 560), []);
  const ans = useMemo(() => makeCanvas(1024, 720), []);
  const hit = useRef({ y: 0.5, h: 0.04 });
  const frames = useRef(0);
  const cur = useRef<Target & { ox: number; oy: number }>({ ...target(sceneKey, step, total), ox: 0, oy: 0 });
  const camPos = useRef(new THREE.Vector3(...SHOTS[sceneKey].pos));
  const camLook = useRef(new THREE.Vector3(...SHOTS[sceneKey].look));
  const goal = useRef<{ key: SceneKey; t: Target }>({ key: sceneKey, t: target(sceneKey, step, total) });
  useLayoutEffect(() => {
    goal.current = { key: sceneKey, t: target(sceneKey, step, total) };
    invalidate();
  }, [sceneKey, step, total, active, invalidate]);

  const stack = useRef<THREE.Group>(null);
  const stackBox = useRef<THREE.Mesh>(null);
  const pageMat = useRef<THREE.MeshStandardMaterial>(null);
  const pageMesh = useRef<THREE.Mesh>(null);
  const mark = useRef<THREE.Mesh>(null);
  const qMesh = useRef<THREE.Mesh>(null);
  const qMat = useRef<THREE.MeshStandardMaterial>(null);
  const cards = useRef<THREE.InstancedMesh>(null);
  const beam = useRef<THREE.Group>(null);
  const beamMat = useRef<THREE.ShaderMaterial>(null);
  const beamLight = useRef<THREE.PointLight>(null);
  const card = useRef<THREE.Group>(null);
  const cardMat = useRef<THREE.MeshStandardMaterial>(null);
  const tick = useRef<THREE.Mesh>(null);
  const lamp = useRef<THREE.SpotLight>(null);
  const litSet = useMemo(() => new Set(facts.lit), [facts.lit]);

  const draw = useMemo(() => () => {
    hit.current = drawStatement(page.c, facts);
    drawQuestion(qcard.c, facts);
    drawAnswer(ans.c, facts);
    markDirty(page.tex, qcard.tex, ans.tex);
    invalidate();
  }, [page, qcard, ans, facts, invalidate]);
  useLayoutEffect(() => {
    draw();
    let live = true;
    document.fonts?.ready.then(() => live && draw());
    return () => { live = false; };
  }, [draw]);
  useEffect(() => () => { page.tex.dispose(); qcard.tex.dispose(); ans.tex.dispose(); }, [page, qcard, ans]);
  useEffect(() => {
    const l = lamp.current;
    if (!l) return;
    l.target.position.set(0.02, 0, 0.02);
    scene.add(l.target);
    return () => { scene.remove(l.target); };
  }, [scene]);

  // Instance colours: paper for every chunk, amber for the ones retrieval returned.
  useLayoutEffect(() => {
    const m = cards.current;
    if (!m) return;
    const paper = new THREE.Color('#e9e2d3');
    const amber = new THREE.Color('#f2a531');
    for (let i = 0; i < facts.chunks; i++) m.setColorAt(i, litSet.has(i) ? amber : paper);
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [facts.chunks, litSet]);

  const tmp = useMemo(() => ({ o: new THREE.Object3D(), v: new THREE.Vector3() }), []);
  const rows = Math.ceil(facts.chunks / COLS);

  useFrame((state, raw) => {
    const dt = Math.min(raw, 0.1);
    const k = 1 - Math.exp(-dt * 7);
    const c = cur.current;
    const g = goal.current.t;
    let moving = 0;
    (Object.keys(g) as (keyof Target)[]).forEach((key) => {
      moving = Math.max(moving, Math.abs(g[key] - c[key]));
      c[key] = damp(c[key], g[key], k);
    });

    // camera: position, aim, and where on screen the subject sits (a view offset, so text keeps its side)
    const shot = SHOTS[goal.current.key];
    const w = state.size.width;
    const h = state.size.height;
    const portrait = h > w * 1.05;
    const aspect = w / Math.max(1, h);
    const back = portrait ? shot.pb ?? 1.55 : aspect < 1.6 ? 1.1 : 1;
    const look = tmp.v.set(...shot.look);
    const want = new THREE.Vector3(...shot.pos).sub(look).multiplyScalar(back).add(look);
    moving = Math.max(moving, camPos.current.distanceTo(want) * 20, camLook.current.distanceTo(look) * 20);
    camPos.current.lerp(want, k);
    camLook.current.lerp(look, k);
    const t = state.clock.elapsedTime;
    state.camera.position.copy(camPos.current);
    state.camera.lookAt(camLook.current);
    const off = portrait ? shot.port : shot.land;
    moving = Math.max(moving, Math.abs((off[0] - 0.5) * w - c.ox) / 200, Math.abs((off[1] - 0.5) * h - c.oy) / 200);
    c.ox = damp(c.ox, (off[0] - 0.5) * w, k);
    c.oy = damp(c.oy, (off[1] - 0.5) * h, k);
    // Render on demand: keep asking for frames only while something is still easing (and for the first few).
    frames.current += 1;
    if (moving > 0.002 || frames.current < 6) invalidate();
    const cam = state.camera as THREE.PerspectiveCamera;
    cam.setViewOffset(w, h, -c.ox, -c.oy, w, h);

    // the filing
    if (stack.current) {
      stack.current.position.x = c.stackX;
      stack.current.visible = c.stack > 0.02 || c.page > 0.02;
    }
    if (stackBox.current) {
      stackBox.current.scale.y = Math.max(0.001, c.stack);
      stackBox.current.position.y = (STACK * c.stack) / 2;
    }
    if (pageMat.current) {
      pageMat.current.opacity = c.page;
      pageMat.current.transparent = c.page < 0.99;
      if (pageMesh.current) pageMesh.current.position.y = STACK * c.stack + 0.0005;
    }
    if (mark.current) {
      const bandW = PAGE_W * (1 - 150 / 1024);
      mark.current.scale.x = Math.max(0.0001, c.mark * c.page);
      mark.current.position.set(-bandW / 2 + (bandW * c.mark) / 2, STACK * c.stack + 0.001, (hit.current.y + hit.current.h / 2 - 0.5) * PAGE_H);
      mark.current.scale.z = 1;
      mark.current.visible = c.mark > 0.01 && c.page > 0.3;
    }
    if (qMat.current && qMesh.current) {
      qMat.current.opacity = c.q;
      qMesh.current.visible = c.q > 0.01;
      qMesh.current.position.y = 0.0006 + (1 - c.q) * 0.03;
    }
    if (lamp.current) lamp.current.intensity = 1.5 + c.beam * 0.1;

    // the chunks: cut from the page (cut 0: packed inside the page) out to a grid; kept ones lift and travel
    const m = cards.current;
    if (m) {
      m.visible = c.cut > 0.02;
      for (let i = 0; i < facts.chunks; i++) {
        const col = i % COLS;
        const row = Math.floor(i / COLS);
        const gx = (col - (COLS - 1) / 2) * GX;
        const gz = (row - (rows - 1) / 2) * GZ;
        const px = (col / (COLS - 1) - 0.5) * PAGE_W * 0.86;
        const pz = (row / Math.max(1, rows - 1) - 0.5) * PAGE_H * 0.9;
        const x = px + (gx - px) * c.cut;
        const z = pz + (gz - pz) * c.cut;
        const lit = litSet.has(i);
        const lift = lit ? c.lit : 0;
        const tr = lit ? c.travel : 0;
        const order = facts.lit.indexOf(i);
        const tx = c.beamX - 0.03 + (order % 2) * 0.02;
        const tz = (order - 3.5) * 0.012;
        const fx = x + (tx - x) * tr;
        const fz = z + (tz - z) * tr;
        const y = 0.0008 + lift * 0.012 + Math.sin(tr * Math.PI) * 0.05 + (lit ? order * 0.0004 * tr : 0);
        const dim = lit ? 1 : 1 - c.travel * 0.999;
        const sc = (0.35 + 0.65 * c.cut) * Math.max(0.0001, dim) * (lit ? 1 + lift * 0.25 : 1);
        tmp.o.position.set(fx, y, fz);
        tmp.o.rotation.set(-Math.PI / 2, 0, lit ? tr * 0.2 : 0);
        tmp.o.scale.set(sc, sc, 1);
        tmp.o.updateMatrix();
        m.setMatrixAt(i, tmp.o.matrix);
      }
      m.instanceMatrix.needsUpdate = true;
    }

    // the model: a column of light
    if (beam.current) {
      beam.current.visible = c.beam > 0.01;
      beam.current.position.x = c.beamX;
    }
    if (beamMat.current) {
      beamMat.current.uniforms.uAmount!.value = c.beam;
      beamMat.current.uniforms.uTime!.value = t;
    }
    if (beamLight.current) beamLight.current.intensity = c.beam * 0.09;

    // the answer form
    if (card.current) {
      card.current.visible = c.answer > 0.01;
      card.current.position.set(c.cardX - (1 - c.answer) * 0.1, 0.0008 + Math.sin(c.answer * Math.PI) * 0.04, 0.0);
      card.current.rotation.set(0, -0.08, 0);
    }
    if (cardMat.current) cardMat.current.opacity = c.answer;
    if (tick.current) {
      tick.current.visible = c.tick > 0.02;
      tick.current.scale.setScalar(Math.max(0.0001, c.tick));
    }
  });

  return (
    <>
      <spotLight ref={lamp} position={[-0.2, 0.55, -0.22]} color="#ffd8a3" intensity={1.5} angle={0.62} penumbra={0.85} decay={2} distance={2.4} castShadow shadow-mapSize-width={1024} shadow-mapSize-height={1024} shadow-bias={-0.0006} shadow-radius={6} />
      <group ref={stack}>
        <mesh ref={stackBox} castShadow receiveShadow>
          <boxGeometry args={[PAGE_W, STACK, PAGE_H]} />
          <meshStandardMaterial color="#e6dfd0" roughness={0.95} />
        </mesh>
        <mesh rotation-x={-Math.PI / 2} position={[0, STACK + 0.0005, 0]} receiveShadow ref={pageMesh}>
          <planeGeometry args={[PAGE_W, PAGE_H]} />
          <meshStandardMaterial ref={pageMat} map={page.tex} roughness={0.88} />
        </mesh>
        <mesh ref={mark} rotation-x={-Math.PI / 2} renderOrder={2}>
          <planeGeometry args={[PAGE_W * (1 - 150 / 1024), PAGE_H * (42 / 1323)]} />
          <meshBasicMaterial color="#f2a531" transparent opacity={0.55} depthWrite={false} blending={THREE.MultiplyBlending} premultipliedAlpha toneMapped={false} />
        </mesh>
      </group>
      <mesh ref={qMesh} rotation-x={-Math.PI / 2} rotation-z={0.06} position={[0.0, 0.0006, 0.02]} castShadow receiveShadow>
        <planeGeometry args={[0.2, 0.11]} />
        <meshStandardMaterial ref={qMat} map={qcard.tex} roughness={0.9} transparent />
      </mesh>
      <instancedMesh ref={cards} args={[undefined, undefined, facts.chunks]} castShadow receiveShadow frustumCulled={false}>
        <planeGeometry args={[CW, CD]} />
        <meshStandardMaterial roughness={0.85} side={THREE.DoubleSide} />
      </instancedMesh>
      <group ref={beam}>
        {[0, Math.PI / 2].map((r) => (
          <mesh key={r} rotation-y={r} position={[0, 0.3, 0]} renderOrder={3}>
            <planeGeometry args={[0.1, 0.62]} />
            <shaderMaterial
              ref={r === 0 ? beamMat : undefined}
              transparent
              depthWrite={false}
              blending={THREE.AdditiveBlending}
              side={THREE.DoubleSide}
              uniforms={{ uAmount: { value: 0 }, uTime: { value: 0 } }}
              vertexShader="varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }"
              fragmentShader="uniform float uAmount; uniform float uTime; varying vec2 vUv; void main(){ float x = 1.0 - abs(vUv.x - 0.5) * 2.0; float core = pow(x, 3.0); float fall = smoothstep(1.0, 0.0, vUv.y) * smoothstep(0.0, 0.08, vUv.y); float flick = 0.9 + 0.1 * sin(uTime * 2.0 + vUv.y * 9.0); gl_FragColor = vec4(vec3(0.95, 0.65, 0.19) * (core * 1.25 + pow(x, 8.0) * 0.8) * fall * flick * uAmount, 1.0); }"
            />
          </mesh>
        ))}
        <pointLight ref={beamLight} color="#f2a531" intensity={0} distance={0.5} decay={2} position={[0, 0.05, 0]} />
      </group>
      <group ref={card}>
        <mesh rotation-x={-Math.PI / 2} castShadow receiveShadow>
          <planeGeometry args={[0.2, 0.14]} />
          <meshStandardMaterial ref={cardMat} map={ans.tex} roughness={0.9} transparent />
        </mesh>
        <mesh ref={tick} rotation-x={-Math.PI / 2} position={[0.085, 0.001, -0.055]}>
          <circleGeometry args={[0.014, 32]} />
          <meshBasicMaterial color="#63c79a" toneMapped={false} />
        </mesh>
      </group>
      <Prop url={A.lamp} at={[-0.36, -0.3]} turn={0.9} size={0.62} by="height" tint={lampTint} />
      <Prop url={A.spectacles} at={[-0.2, 0.14]} turn={0.6} size={0.13} />
      <Prop url={A.pens} at={[-0.5, -0.06]} turn={0.3} size={0.3} />
    </>
  );
}

export default function DeskScene({ facts, sceneKey, step, total, active, onReady }: { facts: SceneFacts; sceneKey: SceneKey; step: number; total: number; active: boolean; onReady: () => void }) {
  return (
    <StageCanvas
      active={active}
      frameloop={active ? 'demand' : 'never'}
      onReady={onReady}
      shadows
      camera={{ position: SHOTS[sceneKey].pos, fov: 30, near: 0.02, far: 12 }}
      gl={{ toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 0.95 }}
      data-testid="deck-3d"
    >
      <fog attach="fog" args={['#0c0b0a', 1.45, 3.4]} />
      <Environment url={A.env} intensity={0.07} rotation={1.1} />
      <hemisphereLight args={['#ffe2bd', '#120e0a', 0.06]} />
      <Table />
      <World facts={facts} sceneKey={sceneKey} step={step} total={total} active={active} />
    </StageCanvas>
  );
}

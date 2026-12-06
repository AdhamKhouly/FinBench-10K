'use client';

import { type ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import type { MotionValue } from 'motion/react';
import { type RefObject, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Environment, StageCanvas, useTexture } from '@/components/stage3d/StageCanvas';
import {
  CARD_CHECK_X, CARD_H, CARD_ROWS, CARD_STAMP, CARD_W,
  drawAtlas, drawCard, drawCheck, drawGlow, drawMissFrame, drawStamp, drawSweep, readFonts,
  type SceneFacts,
} from './sceneTextures';

/* ---------------------------------------------------------------- downloaded assets (see ASSET_CREDITS.md)
   The reading room: the same CC0 files as the home hero. Fireplace HDRI (Greg Zaal, Poly Haven) as warm,
   low environment light; the Dark Wood texture (Poly Haven) for the desk under the chunks; Paper 001
   (ambientCG) roughness and normal maps so each chunk reads as a slip of paper. Every file is optional: the
   scene is complete without it and gains it when it arrives. */
const ASSETS = {
  env: '/assets/redesign/hdri/fireplace-256.hdr',
  wood: { map: '/assets/redesign/textures/dark-wood-diff-1024.webp', normal: '/assets/redesign/textures/dark-wood-nor-gl-1024.webp', rough: '/assets/redesign/textures/dark-wood-rough-1024.webp' },
  paper: { normal: '/assets/redesign/textures/paper001-normal-1024.webp', rough: '/assets/redesign/textures/paper001-rough-1024.webp' },
};
// The model is an instrument, not a light source: brass and ink rings round a dark lens.
const BRASS = '#a8844f';
const INK = '#1c1915';

/* ---------------------------------------------------------------- layout (world units)
   The story runs left to right: filing, chunk grid, model, answer. The camera follows it. */
const PAGES = 12;
const STRIPS = 4;
const N = PAGES * STRIPS;
const COLS = 4;
const ROWS = N / COLS;
const PAGE_W = 1.5;
const STRIP_H = 0.5;
const THICK = 0.016;
const TILE_S = 0.42;
const PITCH_X = 0.72;
const PITCH_Y = 0.27;
const DOC = new THREE.Vector3(-4.3, 0.05, 0);
const GRID = new THREE.Vector3(-0.4, 0, 0);
const MODEL = new THREE.Vector3(3.0, 0.05, 0);
const ANSWER = new THREE.Vector3(5.6, 0, 0.1);
const FLOOR_Y = -2.15;
const CARD_WU = 2.2;
const CARD_HU = (CARD_WU * CARD_H) / CARD_W;
const FOV = 34;
const TAN = Math.tan(THREE.MathUtils.degToRad(FOV / 2));

// Camera framing at each of the six steps: centre, the width and height that must fit, and a slight orbit.
const KEYS = [
  { x: DOC.x - 0.1, y: -0.05, w: 2.7, h: 3.3, yaw: 0.02 },
  { x: GRID.x, y: 0, w: 3.6, h: 3.9, yaw: 0.1 },
  { x: GRID.x, y: -0.36, w: 3.8, h: 4.9, yaw: 0 },
  { x: 1.45, y: 0, w: 5.3, h: 3.9, yaw: -0.07 },
  { x: 4.75, y: 0, w: 4.3, h: 3.0, yaw: -0.1 },
  { x: ANSWER.x, y: 0, w: 2.75, h: 2.5, yaw: 0 },
];
// Extra width in the middle of a move, so both ends of it stay in view.
const BULGE = [2.2, 0, 0.5, 0.3, 0];

const DOC_Q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.3, 0.44, 0.02));
const GRID_Q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.06, 0.2, 0));
const GRID_N = new THREE.Vector3(0, 0, 1).applyQuaternion(GRID_Q);
const AXIS_Y = new THREE.Vector3(0, 1, 0);
const AXIS_Z = new THREE.Vector3(0, 0, 1);

const WHITE = new THREE.Color(1, 1, 1);
const SELECTED = new THREE.Color(1, 0.86, 0.6);
const DIMMED = new THREE.Color(0.16, 0.145, 0.125);
const MISSED = new THREE.Color(0.52, 0.3, 0.24);
// The model's light is amber; vermilion marks what retrieval missed; green appears only on the verdict.
const LIGHT = new THREE.Color('#f2a531');
const MISS_C = new THREE.Color('#ef7d62');

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (t: number) => t * t * (3 - 2 * t);
const outCubic = (t: number) => 1 - (1 - t) ** 3;
const outBack = (t: number) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;
const lerp = THREE.MathUtils.lerp;

// Scratch objects, reused every frame.
const _p = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _qa = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _c = new THREE.Color();
const _m = new THREE.Matrix4();
const _look = new THREE.Vector3();
const GRID_HALF_W = ((COLS - 1) / 2) * PITCH_X + (PAGE_W * TILE_S) / 2;

/** Moves an HTML label to the screen position of a point in the scene. */
function place(el: HTMLElement | null, world: THREE.Vector3, camera: THREE.Camera, width: number, height: number, opacity: number): void {
  if (!el) return;
  el.style.opacity = opacity < 0.01 ? '0' : opacity.toFixed(2);
  if (opacity < 0.01) return;
  world.project(camera);
  el.style.transform = `translate3d(${((world.x * 0.5 + 0.5) * width).toFixed(1)}px,${((0.5 - world.y * 0.5) * height).toFixed(1)}px,0)`;
}

interface Tile {
  doc: THREE.Vector3;
  docQ: THREE.Quaternion;
  grid: THREE.Vector3;
  /** Grid position after the tile has been lifted out as a retrieved passage. */
  lift: THREE.Vector3;
  /** Control point of the curve the tile follows into the model. */
  ctrl: THREE.Vector3;
  page: number;
  rowFrac: number;
  selected: boolean;
  missed: boolean;
  order: number;
}

// Which tiles retrieval keeps (tile 1 is the strip of the top page that holds the answer row) and the one it misses.
const PICKS = [1, 6, 13, 19, 24, 30, 35, 41, 9, 22, 33, 44];
const MISS = 46;

function buildTiles(topK: number): Tile[] {
  const picks = PICKS.slice(0, Math.max(1, Math.min(PICKS.length, topK)));
  const out: Tile[] = [];
  for (let i = 0; i < N; i++) {
    const page = Math.floor(i / STRIPS);
    const strip = i % STRIPS;
    const fan = page * 0.011;
    const docQ = DOC_Q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(AXIS_Z, fan));
    const local = new THREE.Vector3(0, (STRIPS / 2 - 0.5 - strip) * STRIP_H, 0).applyAxisAngle(AXIS_Z, fan);
    local.x += page * 0.016;
    local.y -= page * 0.008;
    local.z -= page * 0.036;
    const doc = local.applyQuaternion(DOC_Q).add(DOC);
    const row = Math.floor(i / COLS);
    const col = i % COLS;
    const grid = new THREE.Vector3((col - (COLS - 1) / 2) * PITCH_X, ((ROWS - 1) / 2 - row) * PITCH_Y, 0).applyQuaternion(GRID_Q).add(GRID);
    const order = picks.indexOf(i);
    const lift = grid.clone().addScaledVector(GRID_N, 0.4);
    const ctrl = lift.clone().lerp(MODEL, 0.5);
    ctrl.y += (order % 2 ? -1 : 1) * (0.55 + (order % 4) * 0.22);
    ctrl.z += 1.1;
    out.push({ doc, docQ, grid, lift, ctrl, page, rowFrac: row / (ROWS - 1), selected: order >= 0, missed: i === MISS, order: Math.max(0, order) });
  }
  return out;
}

function bezier(out: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, t: number): THREE.Vector3 {
  const u = 1 - t;
  return out.set(
    u * u * a.x + 2 * u * t * b.x + t * t * c.x,
    u * u * a.y + 2 * u * t * b.y + t * t * c.y,
    u * u * a.z + 2 * u * t * b.z + t * t * c.z,
  );
}

/* ---------------------------------------------------------------- GPU resources, built once */
interface Kit {
  canvases: { atlas: HTMLCanvasElement; card: HTMLCanvasElement; stamp: HTMLCanvasElement };
  tex: { atlas: THREE.CanvasTexture; card: THREE.CanvasTexture; check: THREE.CanvasTexture; stamp: THREE.CanvasTexture; glow: THREE.CanvasTexture; sweep: THREE.CanvasTexture; miss: THREE.CanvasTexture };
  tileGeo: THREE.BoxGeometry;
  glowAttr: THREE.InstancedBufferAttribute;
  tileMat: THREE.MeshStandardMaterial;
  trailGeo: THREE.BufferGeometry;
  lensGeo: THREE.CylinderGeometry;
  dispose: () => void;
}

function canvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function buildKit(tiles: Tile[], facts: SceneFacts, small: boolean): Kit {
  const fonts = readFonts();
  const atlasC = canvas(small ? 1024 : 2048, small ? 1024 : 2048);
  const cardC = canvas(1024, Math.round((1024 * CARD_H) / CARD_W));
  const checkC = canvas(96, 96);
  const stampC = canvas(500, 128);
  const glowC = canvas(128, 128);
  const sweepC = canvas(256, 128);
  const missC = canvas(320, 128);
  drawAtlas(atlasC, facts, fonts);
  drawCard(cardC, facts, fonts);
  drawCheck(checkC);
  drawStamp(stampC, facts.outcome, fonts);
  drawGlow(glowC);
  drawSweep(sweepC);
  drawMissFrame(missC);
  const mk = (c: HTMLCanvasElement, aniso = 1) => {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = aniso;
    return t;
  };
  const tex = { atlas: mk(atlasC, 8), card: mk(cardC, 8), check: mk(checkC), stamp: mk(stampC, 4), glow: mk(glowC), sweep: mk(sweepC), miss: mk(missC, 4) };

  // One box per chunk. Each instance shows its own strip of a page drawing and has its own glow.
  const tileGeo = new THREE.BoxGeometry(PAGE_W, STRIP_H, THICK);
  const uv = new Float32Array(N * 4);
  tiles.forEach((t, i) => {
    const slot = t.page === 0 ? 0 : [3, 1, 2][t.page % 3] ?? 1;
    const strip = i % STRIPS;
    uv[i * 4] = (slot % 2) * 0.5;
    uv[i * 4 + 1] = 1 - Math.floor(slot / 2) * 0.5 - ((strip + 1) / STRIPS) * 0.5;
    uv[i * 4 + 2] = 0.5;
    uv[i * 4 + 3] = 0.5 / STRIPS;
  });
  tileGeo.setAttribute('aUv', new THREE.InstancedBufferAttribute(uv, 4));
  const glowAttr = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3);
  glowAttr.setUsage(THREE.DynamicDrawUsage);
  tileGeo.setAttribute('aGlow', glowAttr);
  const tileMat = new THREE.MeshStandardMaterial({ map: tex.atlas, roughness: 0.92, metalness: 0, envMapIntensity: 0.6 });
  tileMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aUv;\nattribute vec3 aGlow;\nvarying vec3 vGlow;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv = aUv.xy + vMapUv * aUv.zw;\n#endif\nvGlow = aGlow;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGlow;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vGlow * diffuseColor.rgb;');
  };

  // Faint curves from each retrieved chunk to the model.
  const SEG = 28;
  const pos: number[] = [];
  for (const t of tiles) {
    if (!t.selected) continue;
    for (let k = 0; k < SEG; k++) {
      bezier(_p, t.lift, t.ctrl, MODEL, k / SEG);
      pos.push(_p.x, _p.y, _p.z);
      bezier(_p, t.lift, t.ctrl, MODEL, (k + 1) / SEG);
      pos.push(_p.x, _p.y, _p.z);
    }
  }
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));

  // The lens at the centre of the instrument: a thin disc, faced towards the camera.
  const lensGeo = new THREE.CylinderGeometry(0.6, 0.6, 0.035, 96, 1);
  lensGeo.rotateX(Math.PI / 2);

  return {
    canvases: { atlas: atlasC, card: cardC, stamp: stampC },
    tex, tileGeo, glowAttr, tileMat, trailGeo, lensGeo,
    dispose: () => {
      Object.values(tex).forEach((t) => t.dispose());
      tileGeo.dispose();
      tileMat.dispose();
      trailGeo.dispose();
      lensGeo.dispose();
    },
  };
}

/** Redraws the text-bearing textures once the site's web fonts are ready. */
function redrawText(kit: Kit, facts: SceneFacts): void {
  const fonts = readFonts();
  drawAtlas(kit.canvases.atlas, facts, fonts);
  drawCard(kit.canvases.card, facts, fonts);
  drawStamp(kit.canvases.stamp, facts.outcome, fonts);
  kit.tex.atlas.needsUpdate = true;
  kit.tex.card.needsUpdate = true;
  kit.tex.stamp.needsUpdate = true;
}

const cardX = (lx: number) => (lx / CARD_W - 0.5) * CARD_WU;
const cardY = (ly: number) => (0.5 - ly / CARD_H) * CARD_HU;

interface Labels { query: RefObject<HTMLDivElement | null>; miss: RefObject<HTMLDivElement | null> }

/** What a click on the chunk grid selected: a retrieved chunk (by its place in the retrieval order) or the missed passage. */
export type ScenePick = { kind: 'chunk'; order: number } | { kind: 'miss' };

function Scene({ progress, topK, facts, labels, onPick }: { progress: MotionValue<number>; topK: number; facts: SceneFacts; labels: Labels; onPick?: (p: ScenePick) => void }) {
  const tiles = useMemo(() => buildTiles(topK), [topK]);
  const small = useThree((s) => s.size.width < 480);
  const invalidate = useThree((s) => s.invalidate);
  const [kit] = useState(() => buildKit(tiles, facts, small));
  const picked = Math.max(1, tiles.filter((t) => t.selected).length);
  const miss = tiles[MISS];

  const inst = useRef<THREE.InstancedMesh>(null);
  const desk = useRef<THREE.Mesh>(null);
  const keyLight = useRef<THREE.DirectionalLight>(null);
  const paperNormal = useTexture(ASSETS.paper.normal, { srgb: false, repeat: 1 });
  const paperRough = useTexture(ASSETS.paper.rough, { srgb: false, repeat: 1 });
  const woodMap = useTexture(ASSETS.wood.map, { repeat: 9, anisotropy: 8 });
  const woodNormal = useTexture(ASSETS.wood.normal, { srgb: false, repeat: 9 });
  const woodRough = useTexture(ASSETS.wood.rough, { srgb: false, repeat: 9 });
  const sweepG = useRef<THREE.Group>(null);
  const sweepMat = useRef<THREE.MeshBasicMaterial>(null);
  const missMat = useRef<THREE.MeshBasicMaterial>(null);
  const trailMat = useRef<THREE.LineBasicMaterial>(null);
  const model = useRef<THREE.Group>(null);
  const rings = useRef<(THREE.Mesh | null)[]>([]);
  const lensMat = useRef<THREE.MeshPhysicalMaterial>(null);
  const rimMat = useRef<THREE.MeshStandardMaterial>(null);
  const scene3 = useThree((s) => s.scene);
  const beam = useRef<THREE.Mesh>(null);
  const beamMat = useRef<THREE.MeshBasicMaterial>(null);
  const card = useRef<THREE.Group>(null);
  const checks = useRef<(THREE.Mesh | null)[]>([]);
  const stamp = useRef<THREE.Mesh>(null);
  const stampMat = useRef<THREE.MeshBasicMaterial>(null);
  const smoothP = useRef(progress.get());
  const clock = useRef(0);

  // Chunks can be read while the grid is on show: from the retrieval sweep until they leave for the model.
  const pickable = (id: number | undefined): ScenePick | null => {
    const p = smoothP.current;
    if (id === undefined || p < 1.55 || p > 2.75) return null;
    const t = tiles[id];
    if (t?.selected) return { kind: 'chunk', order: t.order };
    if (t?.missed) return { kind: 'miss' };
    return null;
  };
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    const hit = pickable(e.instanceId);
    if (!hit) return;
    e.stopPropagation();
    onPick?.(hit);
  };
  // The cursor is set on the element the event came from (the canvas), not through the renderer.
  const cursor = (e: ThreeEvent<PointerEvent>, value: string) => {
    const el = e.nativeEvent.target as HTMLElement | null;
    if (el?.style) el.style.cursor = value;
  };
  const onMove = (e: ThreeEvent<PointerEvent>) => cursor(e, pickable(e.instanceId) ? 'pointer' : '');
  const onOut = (e: ThreeEvent<PointerEvent>) => cursor(e, '');

  useEffect(() => {
    let live = true;
    document.fonts.ready.then(() => {
      if (!live) return;
      redrawText(kit, facts);
      invalidate();
    });
    return () => {
      live = false;
    };
  }, [kit, facts, invalidate]);
  useEffect(() => () => kit.dispose(), [kit]);

  // Paper relief on every chunk once the maps arrive.
  useEffect(() => {
    const m = inst.current?.material as THREE.MeshStandardMaterial | undefined;
    if (!paperNormal || !paperRough || !m) return;
    m.normalMap = paperNormal;
    m.normalScale.set(0.35, 0.35);
    m.roughnessMap = paperRough;
    m.needsUpdate = true;
    invalidate();
  }, [paperNormal, paperRough, invalidate]);
  // The key light follows the story along the desk; its target has to be in the scene to be updated.
  useEffect(() => {
    const l = keyLight.current;
    if (!l) return;
    scene3.add(l.target);
    return () => { scene3.remove(l.target); };
  }, [scene3]);

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.1);
    clock.current += delta;
    const time = clock.current;
    const target = progress.get();
    smoothP.current += (target - smoothP.current) * (1 - Math.exp(-delta * 6.5));
    if (Math.abs(target - smoothP.current) < 0.0004) smoothP.current = target;
    const p = smoothP.current;

    const split = clamp01(p); // filing -> chunks
    const pick = clamp01(p - 1); // retrieval sweep
    // The chunks are still arriving when step 4 comes to rest; the answer leaves once the last one is in.
    const travel = clamp01((p - 2.3) / 1.2); // retrieved chunks -> model
    const reply = clamp01((p - 3.4) / 0.6); // structured answer
    const check = clamp01(p - 4); // score

    /* camera: follow the story, fit each step to the viewport */
    const aspect = state.size.width / Math.max(1, state.size.height);
    const i0 = Math.min(KEYS.length - 2, Math.floor(p));
    const a = KEYS[i0]!;
    const b = KEYS[i0 + 1]!;
    const e = smooth(clamp01(p - i0));
    const w = lerp(a.w, b.w, e) + Math.sin(e * Math.PI) * (BULGE[i0] ?? 0);
    const h = lerp(a.h, b.h, e);
    const dist = Math.max(w / aspect, h) / (2 * TAN);
    const yaw = lerp(a.yaw, b.yaw, e) + Math.sin(time * 0.31) * 0.012;
    const cx = lerp(a.x, b.x, e);
    const cy = lerp(a.y, b.y, e) + Math.sin(time * 0.43) * 0.015;
    state.camera.position.set(cx + Math.sin(yaw) * dist, cy + dist * 0.085, Math.cos(yaw) * dist);
    state.camera.lookAt(_look.set(cx, cy, 0));

    if (desk.current) desk.current.position.x = cx;
    if (keyLight.current) {
      keyLight.current.position.set(cx - 2.6, 5.2, 4.2);
      keyLight.current.target.position.set(cx, FLOOR_Y, -0.4);
    }
    const absorb = smooth(clamp01((travel - 0.3) / 0.5)) * (1 - 0.6 * smooth(reply)) + Math.sin(reply * Math.PI) * 0.35;

    /* chunks */
    const mesh = inst.current;
    if (mesh) {
      const glowAttr = mesh.geometry.getAttribute('aGlow') as THREE.InstancedBufferAttribute;
      const sweep = clamp01((pick - 0.06) / 0.62);
      const bob = Math.sin(time * 0.9) * 0.035;
      for (let i = 0; i < N; i++) {
        const t = tiles[i]!;
        const ts = smooth(clamp01(split * 1.6 - (i / N) * 0.6));
        const arc = Math.sin(ts * Math.PI);
        _p.lerpVectors(t.doc, t.grid, ts);
        _p.z += arc * 0.9;
        _p.y += arc * 0.2 + bob * (1 - ts);
        _q.slerpQuaternions(t.docQ, GRID_Q, ts);
        let sc = lerp(1, TILE_S, ts);
        const hit = smooth(clamp01((sweep - t.rowFrac * 0.8) / 0.2));
        _c.copy(WHITE).multiplyScalar(1 - Math.min(t.page, 7) * 0.045 * (1 - ts));
        let glow = 0;
        if (t.selected) {
          _p.addScaledVector(GRID_N, hit * 0.4);
          _c.lerp(SELECTED, hit);
          glow = hit * 0.5;
          const tt = smooth(clamp01(travel * 1.6 - (t.order / picked) * 0.6));
          if (tt > 0) {
            bezier(_p, t.lift, t.ctrl, MODEL, tt);
            _q.multiply(_qa.setFromAxisAngle(AXIS_Y, tt * 2.4));
            sc *= (1 - 0.5 * tt) * (1 - smooth(clamp01((tt - 0.8) / 0.2)));
            glow += tt * 0.5;
          }
          glowAttr.setXYZ(i, LIGHT.r * glow * 0.6, LIGHT.g * glow * 0.6, LIGHT.b * glow * 0.6);
        } else if (t.missed) {
          _c.lerp(MISSED, hit);
          glowAttr.setXYZ(i, MISS_C.r * hit * 0.14, MISS_C.g * hit * 0.14, MISS_C.b * hit * 0.14);
        } else {
          _c.lerp(DIMMED, hit * 0.9);
        }
        sc = Math.max(sc, 0.0001);
        mesh.setMatrixAt(i, _m.compose(_p, _q, _s.set(sc, sc, sc)));
        mesh.setColorAt(i, _c);
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      glowAttr.needsUpdate = true;

      /* the query sweeping down the grid */
      const band = Math.sin(clamp01(sweep * 1.02) * Math.PI) ** 0.6 * (pick > 0.02 ? 1 : 0);
      if (sweepG.current) {
        const half = ((ROWS - 1) / 2) * PITCH_Y + 0.2;
        sweepG.current.position.set(GRID.x, lerp(half, -half, clamp01(sweep / 0.9)), 0).addScaledVector(GRID_N, 0.5);
        sweepG.current.visible = band > 0.01;
      }
      if (sweepMat.current) sweepMat.current.opacity = band * 0.6;
      if (sweepG.current) {
        _p.set(-GRID_HALF_W - 0.3, 0.12, 0).applyQuaternion(GRID_Q).add(sweepG.current.position);
        place(labels.query.current, _p, state.camera, state.size.width, state.size.height, clamp01(band * 1.6));
      }

      /* the passage that was not retrieved */
      const missOn = smooth(clamp01((pick - 0.78) / 0.18));
      if (missMat.current) missMat.current.opacity = missOn * (0.82 + Math.sin(time * 2.2) * 0.18);
      if (miss) {
        _p.set(0, -(STRIP_H * TILE_S) / 2 - 0.07, 0.03).applyQuaternion(GRID_Q).add(miss.grid);
        place(labels.miss.current, _p, state.camera, state.size.width, state.size.height, missOn * (1 - smooth(clamp01((travel - 0.15) / 0.3))));
      }
    }

    if (trailMat.current) trailMat.current.opacity = Math.sin(clamp01(travel) * Math.PI) ** 0.7 * 0.55;

    /* the instrument: two rings turn slowly like a gimbal, faster while the chunks arrive; the lens rim takes a
       little of the amber light it receives, nothing more */
    if (model.current) model.current.scale.setScalar(1 + absorb * 0.04);
    const spin = time * 0.18 + p * 0.8;
    rings.current.forEach((r, i) => {
      if (!r) return;
      const dir = i % 2 ? -1 : 1;
      r.rotation.set(i ? 1.2 + Math.sin(time * 0.2) * 0.05 : 0.18, spin * dir * (i ? 0.8 : 0.35), i ? 0.5 : 0);
    });
    if (rimMat.current) rimMat.current.emissiveIntensity = absorb * 0.35;
    if (lensMat.current) lensMat.current.opacity = 0.62 + absorb * 0.1;

    /* answer card */
    if (card.current) {
      const out = outCubic(reply);
      card.current.position.lerpVectors(MODEL, ANSWER, out);
      card.current.position.z += Math.sin(out * Math.PI) * 0.5 + 0.02;
      card.current.position.y += Math.sin(time * 0.8) * 0.012 * (1 - check);
      card.current.scale.setScalar(Math.max(0.0001, smooth(clamp01(reply * 1.25))));
      card.current.rotation.set(0, lerp(-1.25, -0.2, out) * (1 - smooth(clamp01(check * 1.2))), 0);
      if (beam.current) {
        const len = Math.max(0.001, card.current.position.x - MODEL.x - 0.5);
        beam.current.position.set(MODEL.x + 0.5 + len / 2, MODEL.y, 0);
        beam.current.scale.set(len, 1, 1);
      }
    }
    if (beamMat.current) beamMat.current.opacity = Math.sin(reply * Math.PI) * 0.6 + reply * (1 - check) * 0.12;
    checks.current.forEach((c, i) => {
      if (!c) return;
      const t = clamp01((check - 0.06 - i * 0.12) / 0.16);
      c.scale.setScalar(Math.max(0.0001, t <= 0 ? 0 : outBack(t)));
    });
    const settle = clamp01((check - 0.72) / 0.22);
    if (stamp.current) stamp.current.scale.setScalar(Math.max(0.0001, settle <= 0 ? 0 : lerp(1.5, 1, outCubic(settle))));
    if (stampMat.current) stampMat.current.opacity = clamp01(settle * 2);
  });

  return (
    <>
      <fog attach="fog" args={['#0c0b0a', 7, 17]} />
      <Environment url={ASSETS.env} intensity={0.45} rotation={1.1} />
      <hemisphereLight args={['#ffe2bd', '#120e0a', 0.55]} />
      {/* the lamp: one warm key light from the upper left, soft shadows on the desk */}
      <directionalLight
        ref={keyLight}
        position={[-6, 5.2, 4.2]}
        intensity={2.6}
        color="#ffd9a8"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={6}
        shadow-camera-bottom={-6}
        shadow-camera-near={0.5}
        shadow-camera-far={20}
        shadow-bias={-0.0008}
        shadow-radius={8}
      />
      <pointLight position={[MODEL.x - 0.6, 1.4, 1.6]} intensity={1.2} distance={6} decay={2} color="#ffcf94" />

      <mesh ref={desk} rotation-x={-Math.PI / 2} position={[0, FLOOR_Y, 0]} receiveShadow>
        <planeGeometry args={[46, 60]} />
        <meshStandardMaterial color={woodMap ? '#8a7666' : '#2a1d13'} map={woodMap} normalMap={woodNormal} roughnessMap={woodRough} roughness={woodRough ? 1 : 0.7} metalness={0} envMapIntensity={0.35} />
      </mesh>

      <instancedMesh ref={inst} args={[kit.tileGeo, kit.tileMat, N]} frustumCulled={false} castShadow receiveShadow onClick={onClick} onPointerMove={onMove} onPointerOut={onOut} />

      <group ref={sweepG} quaternion={GRID_Q} visible={false}>
        <mesh position={[0, 0.2, 0]} renderOrder={3}>
          <planeGeometry args={[GRID_HALF_W * 2 + 0.7, 0.5]} />
          <meshBasicMaterial ref={sweepMat} map={kit.tex.sweep} color="#f2a531" transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} />
        </mesh>
      </group>

      {miss ? (
        <group position={miss.grid} quaternion={GRID_Q}>
          <mesh position={[0, 0, 0.03]} renderOrder={2}>
            <planeGeometry args={[PAGE_W * TILE_S + 0.1, STRIP_H * TILE_S + 0.1]} />
            <meshBasicMaterial ref={missMat} map={kit.tex.miss} transparent opacity={0} depthWrite={false} />
          </mesh>
        </group>
      ) : null}

      <lineSegments geometry={kit.trailGeo} renderOrder={1}>
        <lineBasicMaterial ref={trailMat} color="#f2a531" transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} />
      </lineSegments>

      <group ref={model} position={MODEL}>
        {/* the lens: dark glass with a brass rim */}
        <mesh geometry={kit.lensGeo} castShadow>
          <meshPhysicalMaterial ref={lensMat} color="#15130f" roughness={0.06} metalness={0.1} clearcoat={1} clearcoatRoughness={0.04} envMapIntensity={1.4} transparent opacity={0.62} />
        </mesh>
        <mesh castShadow>
          <torusGeometry args={[0.62, 0.028, 16, 128]} />
          <meshStandardMaterial ref={rimMat} color={BRASS} metalness={1} roughness={0.28} emissive="#f2a531" emissiveIntensity={0} envMapIntensity={1.2} />
        </mesh>
        <mesh>
          <sphereGeometry args={[0.05, 24, 16]} />
          <meshStandardMaterial color={BRASS} metalness={1} roughness={0.3} />
        </mesh>
        {[0.86, 1.02].map((r, i) => (
          <mesh
            key={r}
            castShadow
            ref={(el) => {
              rings.current[i] = el;
            }}
          >
            <torusGeometry args={[r, i ? 0.012 : 0.022, 12, 160, i ? Math.PI * 1.7 : Math.PI * 2]} />
            <meshStandardMaterial color={i ? INK : BRASS} metalness={i ? 0.5 : 1} roughness={i ? 0.45 : 0.3} envMapIntensity={1} />
          </mesh>
        ))}
      </group>

      <mesh ref={beam} renderOrder={1}>
        <planeGeometry args={[1, 0.02]} />
        <meshBasicMaterial ref={beamMat} color="#f2a531" transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>

      <group ref={card} position={ANSWER} scale={0.0001}>
        <mesh renderOrder={5}>
          <planeGeometry args={[CARD_WU, CARD_HU]} />
          <meshBasicMaterial map={kit.tex.card} transparent depthWrite={false} />
        </mesh>
        {CARD_ROWS.map((y, i) => (
          <mesh
            key={y}
            position={[cardX(CARD_CHECK_X), cardY(y), 0.012]}
            scale={0.0001}
            renderOrder={6}
            ref={(el) => {
              checks.current[i] = el;
            }}
          >
            <planeGeometry args={[0.108, 0.108]} />
            <meshBasicMaterial map={kit.tex.check} transparent depthWrite={false} />
          </mesh>
        ))}
        <mesh ref={stamp} position={[cardX(CARD_STAMP.x + CARD_STAMP.w / 2), cardY(CARD_STAMP.y + CARD_STAMP.h / 2), 0.014]} scale={0.0001} renderOrder={6}>
          <planeGeometry args={[(CARD_STAMP.w / CARD_W) * CARD_WU, (CARD_STAMP.h / CARD_W) * CARD_WU]} />
          <meshBasicMaterial ref={stampMat} map={kit.tex.stamp} transparent opacity={0} depthWrite={false} />
        </mesh>
      </group>
    </>
  );
}

export default function FilingScene({ progress, topK, facts, active = true, onReady, onPick }: { progress: MotionValue<number>; topK: number; facts: SceneFacts; active?: boolean; onReady?: () => void; onPick?: (p: ScenePick) => void }) {
  const query = useRef<HTMLDivElement>(null);
  const miss = useRef<HTMLDivElement>(null);
  return (
    <>
      <StageCanvas active={active} onReady={onReady} shadows="soft" gl={{ toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }} camera={{ position: [DOC.x, 0.3, 9], fov: FOV, near: 0.1, far: 90 }} data-testid="pipeline-3d">
        <Scene progress={progress} topK={topK} facts={facts} labels={{ query, miss }} onPick={onPick} />
      </StageCanvas>
      {/* Labels follow points in the scene; the scene positions them every frame. */}
      <div ref={query} className="scene-anchor" style={{ opacity: 0 }}>
        <div className="scene-label scene-label-query">question: {facts.query}</div>
      </div>
      <div ref={miss} className="scene-anchor" style={{ opacity: 0 }}>
        <div className="scene-label scene-label-miss">
          segment table: not retrieved ({facts.missedQid})
          <small>a measured result for question {facts.missedQid}, drawn here as an illustration</small>
        </div>
      </div>
    </>
  );
}

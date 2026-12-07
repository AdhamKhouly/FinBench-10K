'use client';

/* The hero: what the project does, as one explanatory still. Two saved annual reports stand on a clean studio
 * floor. Costco's is open at the income statement (drawn from the saved report's rows), with the answer row
 * marked in the amber highlighter. A few pages' worth of chunks lift off it; each becomes a point in an
 * embedding space; the closest points flow into the model; the model returns a structured answer card.
 * Everything is procedural geometry and canvas drawings; the only file is the CC0 studio HDRI. Units are
 * metres. Loaded only by HeroStage through next/dynamic, so three.js is not in the first load. */
import { useFrame, useThree } from '@react-three/fiber';
import { type ReactNode, type RefObject, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Environment, StageCanvas } from '@/components/stage3d/StageCanvas';
import { CARD_H, CARD_W, drawCard, drawCover, drawFloor, drawStatement, readFonts, statementBand, type SceneFacts } from '@/components/story/sceneTextures';

export interface Orbit { yaw: number; pitch: number }

/** Shipped file (CC0 Poly Haven, credits in ASSET_CREDITS.md). Optional: the scene is complete without it. */
export const HERO_ASSETS = { env: '/assets/3d/studio-small-03-256.hdr' };

// Cover text of the two saved reports (frozen/*.htm), as printed on their first pages.
const COVERS = {
  costco: { company: 'Costco Wholesale Corporation', period: 'For the fiscal year ended August 30, 2026', address: '999 Lake Drive, Issaquah, WA 98027' },
  nike: { company: 'NIKE, Inc.', period: 'For the fiscal year ended May 31, 2026', address: 'One Bowerman Drive, Beaverton, Oregon 97005-6453' },
};

const BG = '#0b0f14';
const ACCENT = new THREE.Color('#6f9bff');
const POINT = new THREE.Color('#5b6878');
const PAGE_W = 0.216;
const PAGE_H = 0.279;
const STACK_T = 0.016;
const FOV = 30;
const YAW_MAX = 0.5;
const PITCH_MAX = 0.18;

/* Layout. The story reads left to right and slightly back: report -> chunks -> points -> model -> answer. */
// The two reports lie in one pile: Nike's underneath, Costco's on top, open at its income statement.
const COSTCO = new THREE.Vector3(0.01, STACK_T + 0.0006, 0.015);
const NIKE = new THREE.Vector3(-0.035, 0, -0.03);
const STRIPS = 4;
const CHUNK_K = 0.62;
const CLOUD = new THREE.Vector3(0.43, 0.12, -0.2);
const MODEL = new THREE.Vector3(0.64, 0.11, -0.12);
const CARD = new THREE.Vector3(0.8, 0.12, -0.02);
const LOOK = new THREE.Vector3(0.33, 0.07, -0.08);
const N_POINTS = 56;
const PICKED = [0, 1, 2, 3];

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const outCubic = (t: number) => 1 - (1 - t) ** 3;

function canvasTexture(draw: (c: HTMLCanvasElement) => void, w: number, h: number, aniso = 8): { canvas: HTMLCanvasElement; tex: THREE.CanvasTexture } {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = aniso;
  return { canvas, tex };
}

function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** The studio floor: the night surface with a faint measuring grid, fading into the fog. */
function Floor() {
  const grid = useMemo(() => {
    const t = canvasTexture((c) => drawFloor(c), 512, 512, 8);
    t.tex.wrapS = t.tex.wrapT = THREE.RepeatWrapping;
    t.tex.repeat.set(160, 160);
    return t;
  }, []);
  useEffect(() => () => grid.tex.dispose(), [grid]);
  return (
    <mesh rotation-x={-Math.PI / 2} receiveShadow position={[0.3, 0, -0.2]}>
      <planeGeometry args={[16, 16]} />
      {/* Lambert: no specular sheen, so the floor stays the colour of the night surface under a bright key. */}
      <meshLambertMaterial color="#ffffff" map={grid.tex} />
    </mesh>
  );
}

/** One report: a ream of white pages with a drawn top page. */
function Report({ at, yaw, tex, children }: { at: THREE.Vector3; yaw: number; tex: THREE.Texture; children?: ReactNode }) {
  return (
    <group position={at} rotation-y={yaw}>
      <mesh position={[0, STACK_T / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[PAGE_W, STACK_T, PAGE_H]} />
        <meshStandardMaterial color="#e9edf2" roughness={0.9} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, STACK_T + 0.0004, 0]} receiveShadow>
        <planeGeometry args={[PAGE_W, PAGE_H]} />
        <meshStandardMaterial map={tex} roughness={0.85} />
      </mesh>
      {children}
    </group>
  );
}

function Story({ facts }: { facts: SceneFacts }) {
  const invalidate = useThree((s) => s.invalidate);
  const small = useThree((s) => s.size.width < 640);
  const page = useMemo(() => canvasTexture((c) => drawStatement(c, facts, readFonts()), 1024, 1365), [facts]);
  const nike = useMemo(() => canvasTexture((c) => drawCover(c, COVERS.nike, readFonts()), 768, 1024), []);
  const card = useMemo(() => canvasTexture((c) => drawCard(c, facts, readFonts()), 1024, Math.round((1024 * CARD_H) / CARD_W)), [facts]);
  const band = statementBand(facts);
  // Which strip of the statement page holds the answer row (strips are quarters of the page, top to bottom).
  const hitStrip = band ? Math.min(STRIPS - 1, Math.floor(band.y * STRIPS)) : 1;

  // Strip textures share the statement canvas; each shows its own quarter.
  const strips = useMemo(() => Array.from({ length: STRIPS }, (_, i) => {
    const t = page.tex.clone();
    t.repeat.set(1, 1 / STRIPS);
    t.offset.set(0, 1 - (i + 1) / STRIPS);
    return t;
  }), [page]);

  // The embedding space: a loose cloud of points, one per chunk of the report. The first few are the chunks
  // that look most like the question; they sit nearest the query point.
  const cloud = useMemo(() => {
    const r = rng(7);
    const g = () => (r() + r() + r() - 1.5) / 1.5;
    return Array.from({ length: N_POINTS }, (_, i) => {
      const near = PICKED.includes(i);
      const s = near ? 0.025 : 0.085;
      return new THREE.Vector3(CLOUD.x + g() * s * 1.25, CLOUD.y + g() * s * 0.8 + (near ? 0.015 : 0), CLOUD.z + g() * s);
    });
  }, []);
  const query = useMemo(() => new THREE.Vector3(CLOUD.x + 0.012, CLOUD.y + 0.03, CLOUD.z + 0.01), []);
  const flowGeo = useMemo(() => {
    const pos: number[] = [];
    const _a = new THREE.Vector3();
    const _b = new THREE.Vector3();
    for (const i of PICKED) {
      const p = cloud[i]!;
      const ctrl = p.clone().lerp(MODEL, 0.5).add(new THREE.Vector3(0, 0.05 + i * 0.012, 0.02));
      const SEG = 20;
      for (let k = 0; k < SEG; k++) {
        const t0 = k / SEG;
        const t1 = (k + 1) / SEG;
        _a.set(0, 0, 0).addScaledVector(p, (1 - t0) ** 2).addScaledVector(ctrl, 2 * (1 - t0) * t0).addScaledVector(MODEL, t0 * t0);
        _b.set(0, 0, 0).addScaledVector(p, (1 - t1) ** 2).addScaledVector(ctrl, 2 * (1 - t1) * t1).addScaledVector(MODEL, t1 * t1);
        pos.push(_a.x, _a.y, _a.z, _b.x, _b.y, _b.z);
      }
    }
    // model -> answer card
    pos.push(MODEL.x + 0.04, MODEL.y, MODEL.z, CARD.x - 0.085, CARD.y, CARD.z - 0.01);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    return geo;
  }, [cloud]);

  useEffect(() => {
    let live = true;
    document.fonts.ready.then(() => {
      if (!live) return;
      const f = readFonts();
      drawStatement(page.canvas, facts, f);
      drawCover(nike.canvas, COVERS.nike, f);
      drawCard(card.canvas, facts, f);
      page.tex.needsUpdate = true;
      strips.forEach((s) => { s.needsUpdate = true; });
      nike.tex.needsUpdate = true;
      card.tex.needsUpdate = true;
      invalidate();
    });
    return () => { live = false; };
  }, [page, nike, card, strips, facts, invalidate]);
  useEffect(() => () => {
    page.tex.dispose();
    nike.tex.dispose();
    card.tex.dispose();
    strips.forEach((s) => s.dispose());
    flowGeo.dispose();
  }, [page, nike, card, strips, flowGeo]);

  const bandW = band ? (band.x1 - band.x0) * PAGE_W : 0;
  const bandX0 = band ? (band.x0 - 0.5) * PAGE_W : 0;
  const bandZ = band ? (band.y - 0.5) * PAGE_H : 0;
  const mark = useRef<THREE.Mesh>(null);
  const chunkRefs = useRef<(THREE.Group | null)[]>([]);
  const points = useRef<THREE.InstancedMesh>(null);
  const flowMat = useRef<THREE.LineDashedMaterial>(null);
  const flowLine = useRef<THREE.LineSegments>(null);
  const ring = useRef<THREE.Mesh>(null);
  const ringMat = useRef<THREE.MeshStandardMaterial>(null);
  const cardRef = useRef<THREE.Group>(null);
  const t0 = useRef<number | null>(null);

  useEffect(() => {
    flowLine.current?.computeLineDistances();
  }, [flowGeo]);

  // Point colours: grey for every chunk, the accent for the ones retrieved.
  useEffect(() => {
    const m = points.current;
    if (!m) return;
    const o = new THREE.Object3D();
    cloud.forEach((p, i) => {
      o.position.copy(p);
      o.scale.setScalar(PICKED.includes(i) ? 1.35 : 1);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, PICKED.includes(i) ? ACCENT : POINT);
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [cloud]);

  // One short build when the scene appears (highlighter, chunks lift, flow draws, answer arrives), then a slow
  // idle: chunks bob, the flow's dashes travel, the model's ring turns.
  useFrame((state) => {
    if (t0.current == null) t0.current = state.clock.elapsedTime;
    const t = state.clock.elapsedTime - t0.current;
    const e = outCubic(clamp01((t - 0.5) / 1.1));
    if (mark.current) {
      mark.current.scale.x = Math.max(0.0001, e);
      mark.current.position.x = bandX0 + (bandW * e) / 2;
    }
    chunkRefs.current.forEach((g, i) => {
      if (!g) return;
      const k = outCubic(clamp01((t - 0.9 - i * 0.12) / 1.2));
      const home = new THREE.Vector3(0.012 + i * 0.006, STACK_T + 0.002, (i - 1.5) * (PAGE_H / STRIPS));
      const away = new THREE.Vector3(0.2 + i * 0.012, 0.05 + i * 0.038, -0.03 - i * 0.045);
      g.position.lerpVectors(home, away, k);
      g.position.y += Math.sin(t * 0.9 + i) * 0.003 * k;
      g.rotation.set(-Math.PI / 2 + k * 1.05, k * -0.35, 0);
      const s = 1 - k * (1 - CHUNK_K);
      g.scale.setScalar(s);
    });
    const flow = clamp01((t - 2.0) / 1.0);
    if (flowMat.current) {
      flowMat.current.opacity = flow * 0.85;
      // dashes travel towards the model
      (flowMat.current as THREE.LineDashedMaterial & { dashOffset?: number }).dashOffset = -t * 0.02;
    }
    if (ring.current) ring.current.rotation.z = t * 0.5;
    if (ringMat.current) ringMat.current.emissiveIntensity = 0.6 + flow * 0.6 + Math.sin(t * 1.6) * 0.1;
    if (cardRef.current) {
      const k = outCubic(clamp01((t - 2.6) / 0.9));
      cardRef.current.scale.setScalar(Math.max(0.0001, k));
      cardRef.current.position.y = CARD.y + Math.sin(t * 0.7) * 0.003;
    }
  });

  return (
    <>
      <Report at={COSTCO} yaw={0.12} tex={page.tex}>
        {band ? (
          <mesh ref={mark} rotation-x={-Math.PI / 2} position={[bandX0, STACK_T + 0.0009, bandZ]} renderOrder={2}>
            <planeGeometry args={[bandW, band.h * PAGE_H]} />
            <meshBasicMaterial color="#f5b83d" transparent opacity={0.55} depthWrite={false} blending={THREE.MultiplyBlending} premultipliedAlpha toneMapped={false} />
          </mesh>
        ) : null}
        {/* the chunks: quarters of the statement page, lifted out */}
        {strips.map((tex, i) => (
          <group key={i} ref={(el) => { chunkRefs.current[i] = el; }}>
            <mesh castShadow renderOrder={3}>
              <planeGeometry args={[PAGE_W, PAGE_H / STRIPS]} />
              <meshStandardMaterial map={tex} roughness={0.85} side={THREE.DoubleSide} />
            </mesh>
            {i === hitStrip ? (
              <lineSegments renderOrder={4}>
                <edgesGeometry args={[new THREE.PlaneGeometry(PAGE_W + 0.006, PAGE_H / STRIPS + 0.006)]} />
                <lineBasicMaterial color={ACCENT} toneMapped={false} />
              </lineSegments>
            ) : null}
          </group>
        ))}
      </Report>
      <Report at={NIKE} yaw={-0.16} tex={nike.tex} />

      {/* the embedding space */}
      <instancedMesh ref={points} args={[undefined, undefined, N_POINTS]} frustumCulled={false}>
        <sphereGeometry args={[small ? 0.0045 : 0.0035, 12, 8]} />
        <meshStandardMaterial roughness={0.4} metalness={0} emissive="#1d2a3d" emissiveIntensity={0.4} />
      </instancedMesh>
      <mesh position={query}>
        <octahedronGeometry args={[0.007, 0]} />
        <meshBasicMaterial color="#f5b83d" toneMapped={false} />
      </mesh>
      <lineSegments ref={flowLine} geometry={flowGeo}>
        <lineDashedMaterial ref={flowMat} color={ACCENT} dashSize={0.012} gapSize={0.006} transparent opacity={0} depthWrite={false} toneMapped={false} />
      </lineSegments>

      {/* the model: a dark node with a turning accent ring */}
      <group position={MODEL}>
        <mesh castShadow>
          <sphereGeometry args={[0.034, 48, 32]} />
          <meshPhysicalMaterial color="#19212c" roughness={0.25} metalness={0.2} clearcoat={1} clearcoatRoughness={0.1} envMapIntensity={1.2} />
        </mesh>
        <mesh ref={ring} rotation-x={Math.PI / 2 - 0.35}>
          <torusGeometry args={[0.05, 0.0022, 12, 96, Math.PI * 1.6]} />
          <meshStandardMaterial ref={ringMat} color="#6f9bff" emissive="#6f9bff" emissiveIntensity={0.8} roughness={0.3} toneMapped={false} />
        </mesh>
      </group>
      <pointLight position={[MODEL.x, MODEL.y + 0.08, MODEL.z + 0.05]} color="#8fb0ff" intensity={0.05} distance={0.5} decay={2} />

      {/* the answer card */}
      <group ref={cardRef} position={CARD} rotation-y={-0.12} scale={0.0001}>
        <mesh castShadow>
          <planeGeometry args={[0.18, (0.18 * CARD_H) / CARD_W]} />
          <meshStandardMaterial map={card.tex} transparent roughness={0.8} side={THREE.DoubleSide} />
        </mesh>
      </group>
    </>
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
    // Fit. Wide screens: the composition sits right of centre (an off-axis lens shift), so the headline has the
    // dark left half. Narrow screens: the stage is its own block and the composition is centred.
    const aspect = state.size.width / Math.max(1, state.size.height);
    const tan = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const wide = aspect > 1.25;
    const span = 1.15; // metres of the story that must be in view
    const dist = wide ? Math.max(1.1, span / (0.54 * 2 * tan * aspect)) : Math.max(1.0, (span * 0.8) / (2 * tan * aspect));
    const cam = state.camera as THREE.PerspectiveCamera;
    const shift = wide ? -0.21 * 2 * tan * aspect * cam.filmGauge : 0;
    if (Math.abs(cam.filmOffset - shift) > 0.01) {
      cam.filmOffset = shift;
      cam.updateProjectionMatrix();
    }
    // On a narrow stage the camera comes round to the right, so the story recedes into depth and fits.
    const yaw = (wide ? 0.08 : 0.62) + cur.current.yaw + Math.sin(t * 0.21) * 0.03;
    const pitch = 0.5 + cur.current.pitch + Math.sin(t * 0.17) * 0.01;
    state.camera.position.set(LOOK.x + Math.sin(yaw) * Math.cos(pitch) * dist, LOOK.y + Math.sin(pitch) * dist, LOOK.z + Math.cos(yaw) * Math.cos(pitch) * dist);
    state.camera.lookAt(LOOK);
    // Fog starts just behind the story, whatever the distance, so the floor fades out but the pages stay white.
    const fog = state.scene.fog as THREE.Fog | null;
    if (fog) {
      fog.near = dist + 0.5;
      fog.far = dist + 2.6;
    }
  });
  return null;
}

/** A soft key light from the upper left, the studio HDRI for reflections, cool fill. */
function Lights() {
  const key = useRef<THREE.DirectionalLight>(null);
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    const l = key.current;
    if (!l) return;
    l.target.position.copy(LOOK);
    scene.add(l.target);
    return () => { scene.remove(l.target); };
  }, [scene]);
  return (
    <>
      <hemisphereLight args={['#dfe8f5', '#0b0f14', 0.7]} />
      <directionalLight
        ref={key}
        position={[-0.6, 1.4, 0.9]}
        color="#f4f7fb"
        intensity={2.8}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-left={-0.8}
        shadow-camera-right={1.3}
        shadow-camera-top={0.9}
        shadow-camera-bottom={-0.9}
        shadow-bias={-0.0005}
        shadow-radius={5}
      />
    </>
  );
}

export default function HeroScene({ facts, orbit, active, onReady }: { facts: SceneFacts; orbit: RefObject<Orbit>; active: boolean; onReady: () => void }) {
  return (
    <StageCanvas
      active={active}
      onReady={onReady}
      shadows="soft"
      camera={{ position: [0.3, 0.8, 1.5], fov: FOV, near: 0.02, far: 12 }}
      gl={{ toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.0 }}
      data-testid="hero-3d"
    >
      <fog attach="fog" args={[BG, 1.6, 3.6]} />
      <Environment url={HERO_ASSETS.env} intensity={0.6} rotation={0.6} />
      <Lights />
      <Rig orbit={orbit} />
      <Floor />
      <Story facts={facts} />
    </StageCanvas>
  );
}

'use client';

import { Edges } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import type { MotionValue } from 'motion/react';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';

const PAGES = 8;
const STRIPS = 6;
const PAPER = new THREE.Color('#eef2ea');
const DIM = new THREE.Color('#33444a');
const LEDGER = new THREE.Color('#22a87c');
// Where the view is centred at each step, so the scene follows the story from left to right.
const FOCUS = [-3.0, -0.9, -0.1, 0.8, 2.3, 2.6];
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const ease = (t: number) => t * t * (3 - 2 * t);
const DOC_X = -3.3;
const GRID_X = -0.9;
const MODEL = new THREE.Vector3(1.75, 0, 0);
const ANSWER_X = 3.55;

interface Chunk { doc: THREE.Vector3; grid: THREE.Vector3; selected: boolean; order: number }

function buildChunks(topK: number): Chunk[] {
  const picks = new Set([5, 11, 16, 22, 27, 33, 38, 44, 2, 30, 41, 19].slice(0, topK));
  const out: Chunk[] = [];
  let order = 0;
  for (let i = 0; i < PAGES; i++) {
    for (let j = 0; j < STRIPS; j++) {
      const idx = i * STRIPS + j;
      const selected = picks.has(idx);
      out.push({
        doc: new THREE.Vector3(DOC_X + i * 0.05, (STRIPS / 2 - 0.5 - j) * 0.36 + i * 0.05, -i * 0.12),
        grid: new THREE.Vector3(GRID_X + (i - (PAGES - 1) / 2) * 0.4, (STRIPS / 2 - 0.5 - j) * 0.42, 0),
        selected,
        order: selected ? order++ : 0,
      });
    }
  }
  return out;
}

function Scene({ progress, topK }: { progress: MotionValue<number>; topK: number }) {
  const chunks = useMemo(() => buildChunks(topK), [topK]);
  const meshes = useRef<(THREE.Mesh | null)[]>([]);
  const root = useRef<THREE.Group>(null);
  const model = useRef<THREE.Group>(null);
  const answer = useRef<THREE.Group>(null);
  const score = useRef<THREE.Group>(null);
  const scoreMat = useRef<THREE.MeshStandardMaterial>(null);
  const smooth = useRef(progress.get());
  const { invalidate, viewport } = useThree();
  const tmp = useMemo(() => new THREE.Vector3(), []);
  const col = useMemo(() => new THREE.Color(), []);

  useEffect(() => progress.on('change', () => invalidate()), [progress, invalidate]);

  useFrame((_, delta) => {
    const target = progress.get();
    const k = 1 - Math.exp(-delta * 7);
    smooth.current += (target - smooth.current) * k;
    if (Math.abs(target - smooth.current) > 0.0015) invalidate();
    else smooth.current = target;
    const p = smooth.current;

    const split = ease(clamp01(p)); // document -> chunks
    const pick = ease(clamp01(p - 1)); // retrieval lights the top-k
    const travel = clamp01(p - 2); // selected chunks go to the model
    const reply = ease(clamp01(p - 3)); // structured answer appears
    const check = ease(clamp01(p - 4)); // score

    if (root.current) {
      const scale = Math.min(1.2, viewport.width / 6.2);
      const i = Math.min(FOCUS.length - 2, Math.max(0, Math.floor(p)));
      const focus = THREE.MathUtils.lerp(FOCUS[i] ?? 0, FOCUS[i + 1] ?? 0, ease(clamp01(p - i)));
      root.current.scale.setScalar(scale);
      root.current.position.x = -focus * scale;
    }

    chunks.forEach((c, i) => {
      const m = meshes.current[i];
      if (!m) return;
      tmp.lerpVectors(c.doc, c.grid, split);
      let sx = THREE.MathUtils.lerp(1.5, 0.34, split);
      let sy = THREE.MathUtils.lerp(0.362, 0.2, split);
      const mat = m.material as THREE.MeshStandardMaterial;
      if (c.selected) {
        tmp.z += pick * 0.12;
        const t = ease(clamp01(travel * 1.6 - (c.order / Math.max(1, topK)) * 0.6));
        if (t > 0) {
          const y0 = tmp.y;
          tmp.lerp(MODEL, t);
          tmp.y = THREE.MathUtils.lerp(y0, MODEL.y, t) + Math.sin(t * Math.PI) * 0.55;
          sx *= 1 - t * 0.75;
          sy *= 1 - t * 0.75;
        }
        col.copy(PAPER).lerp(LEDGER, pick);
        mat.emissive.copy(LEDGER);
        mat.emissiveIntensity = pick * 0.12;
        mat.opacity = 1 - clamp01((t - 0.85) / 0.15);
      } else {
        col.copy(PAPER).lerp(DIM, pick * 0.92);
        mat.emissiveIntensity = 0;
        mat.opacity = 1;
      }
      mat.color.copy(col);
      m.position.copy(tmp);
      m.scale.set(sx, sy, 1);
      m.visible = mat.opacity > 0.02;
    });

    if (model.current) {
      model.current.rotation.y = p * 0.7;
      model.current.rotation.x = 0.35 + p * 0.12;
      const pulse = 1 + Math.sin(clamp01(travel) * Math.PI) * 0.12;
      model.current.scale.setScalar(pulse);
    }
    if (answer.current) {
      answer.current.scale.setScalar(Math.max(0.0001, reply));
      answer.current.position.x = THREE.MathUtils.lerp(MODEL.x, ANSWER_X, reply);
      answer.current.rotation.y = (1 - reply) * -1.2;
    }
    if (score.current) score.current.scale.setScalar(Math.max(0.0001, check));
    if (scoreMat.current) scoreMat.current.emissiveIntensity = check * 0.6;
  });

  return (
    <group ref={root}>
      <ambientLight intensity={0.75} />
      <directionalLight position={[2, 4, 6]} intensity={0.9} />
      {chunks.map((c, i) => (
        <mesh
          key={i}
          ref={(el) => {
            meshes.current[i] = el;
          }}
          position={c.doc}
        >
          <boxGeometry args={[1, 1, 0.04]} />
          <meshStandardMaterial color={PAPER} roughness={0.9} transparent />
        </mesh>
      ))}
      <group ref={model} position={MODEL}>
        <mesh>
          <icosahedronGeometry args={[0.72, 0]} />
          <meshStandardMaterial color="#111a1e" roughness={0.6} flatShading />
          <Edges color="#5fd0a8" lineWidth={1.5} />
        </mesh>
      </group>
      <group ref={answer} position={[ANSWER_X, 0, 0]} scale={0.0001}>
        <mesh>
          <boxGeometry args={[1.2, 1.5, 0.04]} />
          <meshStandardMaterial color={PAPER} roughness={0.9} />
        </mesh>
        {[0.42, 0.18, -0.06, -0.3].map((y, i) => (
          <mesh key={i} position={[-0.5 + [0.42, 0.3, 0.45, 0.24][i]! / 2 + 0.08, y, 0.03]}>
            <boxGeometry args={[[0.84, 0.6, 0.9, 0.48][i]!, 0.07, 0.01]} />
            <meshStandardMaterial color={i === 0 ? '#1c6e56' : '#8a9a93'} />
          </mesh>
        ))}
        <group ref={score} position={[0.6, 0.75, 0.08]} scale={0.0001}>
          <mesh>
            <circleGeometry args={[0.24, 32]} />
            <meshStandardMaterial ref={scoreMat} color="#5fd0a8" emissive="#5fd0a8" />
          </mesh>
          <mesh position={[-0.075, -0.04, 0.01]} rotation={[0, 0, Math.PI / 4]}>
            <boxGeometry args={[0.04, 0.13, 0.01]} />
            <meshBasicMaterial color="#0b1215" />
          </mesh>
          <mesh position={[0.035, 0.0, 0.01]} rotation={[0, 0, -Math.PI / 5]}>
            <boxGeometry args={[0.04, 0.24, 0.01]} />
            <meshBasicMaterial color="#0b1215" />
          </mesh>
        </group>
      </group>
    </group>
  );
}

export default function FilingScene({ progress, topK }: { progress: MotionValue<number>; topK: number }) {
  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 1.75]}
      camera={{ position: [0, 0.2, 9], fov: 34 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
      aria-hidden="true"
      data-testid="pipeline-3d"
    >
      <Scene progress={progress} topK={topK} />
    </Canvas>
  );
}

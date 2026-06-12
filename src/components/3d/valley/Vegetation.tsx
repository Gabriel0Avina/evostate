'use client';

import React, { useMemo, useRef, useLayoutEffect } from 'react';
import * as THREE from 'three';
import { terrainHeight, mulberry32 } from './terrain';

// ─── Types ───────────────────────────────────────────────────────────
export interface TreeInstance {
  x: number;
  z: number;
  scale: number;
  /** Color del follaje (hex) */
  color: string;
}

// ═══════════════════════════════════════════════════════════════════════
// INSTANCED TREES — Árboles low-poly: tronco + 2 blobs de follaje
// ═══════════════════════════════════════════════════════════════════════
export const InstancedTrees = React.memo(function InstancedTrees({
  trees,
}: {
  trees: TreeInstance[];
}) {
  const trunkRef = useRef<THREE.InstancedMesh>(null!);
  const foliageARef = useRef<THREE.InstancedMesh>(null!);
  const foliageBRef = useRef<THREE.InstancedMesh>(null!);
  const shadowRef = useRef<THREE.InstancedMesh>(null!);

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    trees.forEach((t, i) => {
      const y = terrainHeight(t.x, t.z);
      const s = t.scale;
      const rot = (i * 2.39996) % (Math.PI * 2); // golden angle: rotación variada

      // Sombra blob (ancla el árbol al suelo)
      dummy.position.set(t.x, y + 0.04, t.z);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.scale.setScalar(1.5 * s);
      dummy.updateMatrix();
      shadowRef.current.setMatrixAt(i, dummy.matrix);

      // Tronco
      dummy.position.set(t.x, y + 0.8 * s, t.z);
      dummy.rotation.set(0, rot, 0);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      trunkRef.current.setMatrixAt(i, dummy.matrix);

      // Follaje principal
      dummy.position.set(t.x, y + 2.1 * s, t.z);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      foliageARef.current.setMatrixAt(i, dummy.matrix);
      foliageARef.current.setColorAt(i, color.set(t.color));

      // Follaje secundario (asimetría orgánica)
      dummy.position.set(t.x + 0.45 * s, y + 2.75 * s, t.z + 0.2 * s);
      dummy.scale.setScalar(s * 0.62);
      dummy.updateMatrix();
      foliageBRef.current.setMatrixAt(i, dummy.matrix);
      foliageBRef.current.setColorAt(i, color.set(t.color).offsetHSL(0, 0, 0.05));
    });

    trunkRef.current.instanceMatrix.needsUpdate = true;
    foliageARef.current.instanceMatrix.needsUpdate = true;
    foliageBRef.current.instanceMatrix.needsUpdate = true;
    shadowRef.current.instanceMatrix.needsUpdate = true;
    if (foliageARef.current.instanceColor) foliageARef.current.instanceColor.needsUpdate = true;
    if (foliageBRef.current.instanceColor) foliageBRef.current.instanceColor.needsUpdate = true;
  }, [trees]);

  if (trees.length === 0) return null;

  return (
    <group>
      <instancedMesh ref={shadowRef} args={[undefined, undefined, trees.length]}>
        <circleGeometry args={[1, 16]} />
        <meshBasicMaterial color="#1a2410" transparent opacity={0.28} depthWrite={false} />
      </instancedMesh>
      <instancedMesh ref={trunkRef} args={[undefined, undefined, trees.length]}>
        <cylinderGeometry args={[0.16, 0.26, 1.7, 6]} />
        <meshStandardMaterial color="#6e4f35" roughness={0.9} />
      </instancedMesh>
      <instancedMesh ref={foliageARef} args={[undefined, undefined, trees.length]}>
        <icosahedronGeometry args={[1.05, 0]} />
        <meshStandardMaterial roughness={0.85} />
      </instancedMesh>
      <instancedMesh ref={foliageBRef} args={[undefined, undefined, trees.length]}>
        <icosahedronGeometry args={[0.8, 0]} />
        <meshStandardMaterial roughness={0.85} />
      </instancedMesh>
    </group>
  );
});

// ═══════════════════════════════════════════════════════════════════════
// AMBIENT GRASS — Matas de pasto dispersas por el valle
// ═══════════════════════════════════════════════════════════════════════
export const AmbientGrass = React.memo(function AmbientGrass({
  count = 380,
  seed = 7,
}: {
  count?: number;
  seed?: number;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null!);

  const items = useMemo(() => {
    const rng = mulberry32(seed);
    const list: { x: number; z: number; s: number; tint: number }[] = [];
    let guard = 0;
    while (list.length < count && guard < count * 10) {
      guard++;
      const a = rng() * Math.PI * 2;
      const r = Math.sqrt(rng()) * 58;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const h = terrainHeight(x, z);
      if (h < 0) continue; // ni en el río ni en la arena
      list.push({ x, z, s: 0.6 + rng() * 0.9, tint: rng() });
    }
    return list;
  }, [count, seed]);

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const base = new THREE.Color('#5d8b44');
    const light = new THREE.Color('#8fb45e');

    items.forEach((g, i) => {
      const y = terrainHeight(g.x, g.z);
      dummy.position.set(g.x, y + 0.18 * g.s, g.z);
      dummy.rotation.set(0, g.tint * Math.PI * 2, 0);
      dummy.scale.set(g.s, g.s, g.s);
      dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);
      meshRef.current.setColorAt(i, color.copy(base).lerp(light, g.tint));
    });
    meshRef.current.instanceMatrix.needsUpdate = true;
    if (meshRef.current.instanceColor) meshRef.current.instanceColor.needsUpdate = true;
  }, [items]);

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, items.length]}>
      <coneGeometry args={[0.22, 0.5, 4]} />
      <meshStandardMaterial roughness={1} />
    </instancedMesh>
  );
});

// ═══════════════════════════════════════════════════════════════════════
// AMBIENT TREES — Bosque disperso del valle (evita jardines, hogar y río)
// ═══════════════════════════════════════════════════════════════════════
export function useAmbientTrees(
  gardenCenters: [number, number][],
  gardenRadius: number,
  count = 52,
  seed = 31
): TreeInstance[] {
  return useMemo(() => {
    const rng = mulberry32(seed);
    const palette = ['#5d8b4c', '#7fae5f', '#6a9b50', '#c98e4a', '#a8b35c'];
    const list: TreeInstance[] = [];
    let guard = 0;
    while (list.length < count && guard < count * 20) {
      guard++;
      const a = rng() * Math.PI * 2;
      const r = 10 + Math.sqrt(rng()) * 55;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const h = terrainHeight(x, z);
      if (h < 0.2) continue; // fuera del río/arena
      if (Math.hypot(x, z) < 11) continue; // fuera del hogar
      const inGarden = gardenCenters.some(
        ([gx, gz]) => Math.hypot(x - gx, z - gz) < gardenRadius + 3
      );
      if (inGarden) continue;
      list.push({
        x,
        z,
        scale: 0.8 + rng() * 1.3,
        color: palette[Math.floor(rng() * palette.length)],
      });
    }
    return list;
  }, [gardenCenters, gardenRadius, count, seed]);
}

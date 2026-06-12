'use client';

import React, { useMemo, useRef, useLayoutEffect } from 'react';
import * as THREE from 'three';
import { terrainHeight, riverCenterZ, mulberry32, WATER_LEVEL } from './terrain';

// ═══════════════════════════════════════════════════════════════════════
// VALLEY DECOR — Detalle ambiental instanciado: flores silvestres,
// rocas y juncos en la orilla del río. 1 draw call por tipo.
// ═══════════════════════════════════════════════════════════════════════

const FLOWER_COLORS = ['#ffd166', '#f4a7c1', '#fef3c7', '#c4b5fd', '#fda4af'];

function useStaticInstances(
  items: { x: number; z: number; y: number; s: number; rot: number; color?: string }[]
) {
  const ref = useRef<THREE.InstancedMesh>(null!);
  useLayoutEffect(() => {
    if (!ref.current) return;
    const dummy = new THREE.Object3D();
    const c = new THREE.Color();
    items.forEach((it, i) => {
      dummy.position.set(it.x, it.y, it.z);
      dummy.rotation.set(0, it.rot, 0);
      dummy.scale.setScalar(it.s);
      dummy.updateMatrix();
      ref.current.setMatrixAt(i, dummy.matrix);
      if (it.color) ref.current.setColorAt(i, c.set(it.color));
    });
    ref.current.instanceMatrix.needsUpdate = true;
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
  }, [items]);
  return ref;
}

const ValleyDecor = React.memo(function ValleyDecor() {
  // ─── Flores silvestres dispersas ──────────────────────────────────
  const wildflowers = useMemo(() => {
    const rng = mulberry32(404);
    const list: { x: number; z: number; y: number; s: number; rot: number; color: string }[] = [];
    let guard = 0;
    while (list.length < 130 && guard < 1500) {
      guard++;
      const a = rng() * Math.PI * 2;
      const r = Math.sqrt(rng()) * 56;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const h = terrainHeight(x, z);
      if (h < 0.1) continue;
      list.push({
        x,
        z,
        y: h + 0.12,
        s: 0.5 + rng() * 0.6,
        rot: rng() * Math.PI,
        color: FLOWER_COLORS[Math.floor(rng() * FLOWER_COLORS.length)],
      });
    }
    return list;
  }, []);

  // ─── Rocas ─────────────────────────────────────────────────────────
  const rocks = useMemo(() => {
    const rng = mulberry32(505);
    const list: { x: number; z: number; y: number; s: number; rot: number }[] = [];
    let guard = 0;
    while (list.length < 34 && guard < 600) {
      guard++;
      const a = rng() * Math.PI * 2;
      const r = 8 + Math.sqrt(rng()) * 58;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const h = terrainHeight(x, z);
      if (h < 0) continue;
      list.push({ x, z, y: h + 0.08, s: 0.25 + rng() * 0.55, rot: rng() * Math.PI * 2 });
    }
    return list;
  }, []);

  // ─── Juncos en la orilla del río ───────────────────────────────────
  const reeds = useMemo(() => {
    const rng = mulberry32(606);
    const list: { x: number; z: number; y: number; s: number; rot: number }[] = [];
    for (let x = -70; x <= 70; x += 3.5) {
      for (const side of [-1, 1]) {
        if (rng() < 0.35) continue;
        const offset = 7.5 + rng() * 2.5;
        const z = riverCenterZ(x) + side * offset;
        const h = terrainHeight(x, z);
        if (h < WATER_LEVEL + 0.1) continue;
        if (Math.hypot(x, z) > 66) continue;
        list.push({
          x: x + (rng() - 0.5) * 2,
          z,
          y: h + 0.45,
          s: 0.7 + rng() * 0.7,
          rot: rng() * Math.PI,
        });
      }
    }
    return list;
  }, []);

  const flowerRef = useStaticInstances(wildflowers);
  const rockRef = useStaticInstances(rocks);
  const reedRef = useStaticInstances(reeds);

  return (
    <group>
      {/* Flores silvestres: pequeños puntos de color sobre el pasto */}
      <instancedMesh ref={flowerRef} args={[undefined, undefined, wildflowers.length]}>
        <coneGeometry args={[0.09, 0.28, 5]} />
        <meshStandardMaterial roughness={0.8} emissiveIntensity={0} />
      </instancedMesh>

      {/* Rocas */}
      <instancedMesh ref={rockRef} args={[undefined, undefined, rocks.length]}>
        <dodecahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#8b8b80" roughness={1} />
      </instancedMesh>

      {/* Juncos */}
      <instancedMesh ref={reedRef} args={[undefined, undefined, reeds.length]}>
        <cylinderGeometry args={[0.025, 0.05, 1.1, 4]} />
        <meshStandardMaterial color="#9aa45f" roughness={0.9} />
      </instancedMesh>
    </group>
  );
});

export default ValleyDecor;

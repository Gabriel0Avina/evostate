'use client';

import React, { useMemo, useRef, useLayoutEffect, useCallback } from 'react';
import { useFrame, ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import type { ThoughtData } from '../ThoughtCrystal';
import { flowerColor, flowerSpot, type FlowerSpot } from './flowers';
import { useSeedStore } from './SeedFlights';

const MAX_FLOWERS = 80;

interface ThoughtFlowersProps {
  center: [number, number]; // centro del jardín (x, z)
  thoughts: ThoughtData[];
  onSelectThought?: (thought: ThoughtData, worldPosition?: [number, number, number]) => void;
}

interface FlowerPlacement extends FlowerSpot {
  thought: ThoughtData;
  color: string;
  /** Multiplicador del tamaño de la cabeza según madurez */
  headMul: number;
}

// Madurez: brote (hoy) → flor (semana) → flor-árbol (mes).
// Los pensamientos viejos se vuelven parte del paisaje.
function maturityMultipliers(createdAt: string): { stemMul: number; headMul: number } {
  const ageDays = (Date.now() - new Date(createdAt).getTime()) / 86400000;
  if (ageDays < 1) return { stemMul: 0.55, headMul: 0.7 }; // brote tímido
  if (ageDays > 30) return { stemMul: 1.75, headMul: 1.45 }; // flor-árbol
  if (ageDays > 7) return { stemMul: 1.25, headMul: 1.15 }; // flor madura
  return { stemMul: 1, headMul: 1 }; // flor
}

// ═══════════════════════════════════════════════════════════════════════
// THOUGHT FLOWERS — Cada pensamiento brota como una flor en su jardín.
// Posición determinista (hash del id): la misma flor siempre crece en el
// mismo lugar. Tallos y cabezas instanciados (2 draw calls por jardín).
// Las flores cuya semilla aún está volando (SeedFlights) no se muestran.
// ═══════════════════════════════════════════════════════════════════════
const ThoughtFlowers = React.memo(function ThoughtFlowers({
  center,
  thoughts,
  onSelectThought,
}: ThoughtFlowersProps) {
  const stemRef = useRef<THREE.InstancedMesh>(null!);
  const headRef = useRef<THREE.InstancedMesh>(null!);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const inFlight = useSeedStore((s) => s.inFlight);

  const placements: FlowerPlacement[] = useMemo(() => {
    return thoughts
      .filter((t) => !inFlight.includes(t.id))
      .slice(0, MAX_FLOWERS)
      .map((thought) => {
        const spot = flowerSpot(thought.id, center);
        const { stemMul, headMul } = maturityMultipliers(thought.createdAt);
        return {
          thought,
          color: flowerColor(thought.sentimentScore),
          ...spot,
          height: spot.height * stemMul,
          headMul,
        };
      });
  }, [thoughts, center, inFlight]);

  // Tallos: estáticos, se colocan una vez
  useLayoutEffect(() => {
    if (!stemRef.current) return;
    placements.forEach((f, i) => {
      dummy.position.set(f.x, f.y + f.height / 2, f.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, f.height, 1);
      dummy.updateMatrix();
      stemRef.current.setMatrixAt(i, dummy.matrix);
    });
    stemRef.current.instanceMatrix.needsUpdate = true;
    stemRef.current.count = placements.length;
  }, [placements, dummy]);

  // Cabezas: oscilan suavemente con el viento
  useFrame(({ clock }) => {
    if (!headRef.current) return;
    const t = clock.getElapsedTime();
    const color = new THREE.Color();
    placements.forEach((f, i) => {
      const sway = Math.sin(t * 1.4 + f.phase * Math.PI * 2) * 0.08;
      const pulse = 1 + Math.sin(t * 2.2 + f.phase * 7) * 0.1;
      dummy.position.set(f.x + sway, f.y + f.height + 0.12, f.z);
      dummy.rotation.set(0, t * 0.3 + f.phase, 0);
      dummy.scale.setScalar(0.16 * pulse * f.headMul);
      dummy.updateMatrix();
      headRef.current.setMatrixAt(i, dummy.matrix);
      headRef.current.setColorAt(i, color.set(f.color));
    });
    headRef.current.instanceMatrix.needsUpdate = true;
    if (headRef.current.instanceColor) headRef.current.instanceColor.needsUpdate = true;
    headRef.current.count = placements.length;
  });

  const handleClick = useCallback(
    (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation();
      // Ignorar arrastres de cámara que terminan sobre una flor
      if (e.delta > 4) return;
      const id = e.instanceId;
      if (id === undefined || id >= placements.length) return;
      const f = placements[id];
      onSelectThought?.(f.thought, [f.x, f.y + f.height + 0.12, f.z]);
    },
    [placements, onSelectThought]
  );

  if (placements.length === 0) return null;

  return (
    <group>
      <instancedMesh ref={stemRef} args={[undefined, undefined, MAX_FLOWERS]}>
        <cylinderGeometry args={[0.025, 0.035, 1, 5]} />
        <meshStandardMaterial color="#4f7a3d" roughness={0.9} />
      </instancedMesh>
      <instancedMesh
        ref={headRef}
        args={[undefined, undefined, MAX_FLOWERS]}
        onClick={handleClick}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'default';
        }}
      >
        <icosahedronGeometry args={[1, 0]} />
        {/* Basic material = brillo bioluminiscente constante */}
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
    </group>
  );
});

export default ThoughtFlowers;

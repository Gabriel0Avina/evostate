'use client';

import React, { useMemo, useRef, useLayoutEffect, useCallback } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import TerrainMesh from './TerrainMesh';
import River from './River';
import Home from './Home';
import GardenZone from './GardenZone';
import SeedFlights from './SeedFlights';
import ValleyDecor from './ValleyDecor';
import { InstancedTrees, AmbientGrass, useAmbientTrees } from './Vegetation';
import { useThoughtDetailStore } from '@/stores/useThoughtDetailStore';
import { terrainHeight, gardenPositions, mulberry32, GARDEN_RADIUS } from './terrain';
import { useAreasStore, type AreaItem } from '@/stores/useAreasStore';
import { useThoughtsByArea } from '@/hooks/useThoughtsForArea';
import { useNavigationStore } from '@/stores/useNavigationStore';
import { DEMO_ISLANDS, DEMO_THOUGHTS } from '../IslandField';
import { useGardenJournalStore } from '@/stores/useGardenJournalStore';
import type { IslandArea } from '../IslandNode';
import type { ThoughtData } from '../ThoughtCrystal';

// ═══════════════════════════════════════════════════════════════════════
// STONE PATHS — Senderos de piedra del hogar a cada jardín
// ═══════════════════════════════════════════════════════════════════════
const StonePaths = React.memo(function StonePaths({
  gardens,
}: {
  gardens: [number, number][];
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null!);

  const stones = useMemo(() => {
    const rng = mulberry32(101);
    const list: { x: number; z: number; rot: number; s: number }[] = [];
    gardens.forEach(([gx, gz]) => {
      const dist = Math.hypot(gx, gz);
      const dirX = gx / dist;
      const dirZ = gz / dist;
      // Del borde del hogar al borde del jardín
      for (let r = 7; r < dist - GARDEN_RADIUS + 2; r += 2.3) {
        const lateral = (rng() - 0.5) * 1.1;
        list.push({
          x: dirX * r - dirZ * lateral,
          z: dirZ * r + dirX * lateral,
          rot: rng() * Math.PI,
          s: 0.75 + rng() * 0.5,
        });
      }
    });
    return list;
  }, [gardens]);

  useLayoutEffect(() => {
    if (!meshRef.current) return;
    const dummy = new THREE.Object3D();
    stones.forEach((st, i) => {
      dummy.position.set(st.x, terrainHeight(st.x, st.z) + 0.05, st.z);
      dummy.rotation.set(0, st.rot, 0);
      dummy.scale.set(st.s, 1, st.s * 0.85);
      dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);
    });
    meshRef.current.instanceMatrix.needsUpdate = true;
  }, [stones]);

  if (stones.length === 0) return null;

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, stones.length]}>
      <cylinderGeometry args={[0.55, 0.62, 0.12, 7]} />
      <meshStandardMaterial color="#b3ac96" roughness={1} />
    </instancedMesh>
  );
});

// ═══════════════════════════════════════════════════════════════════════
// FIREFLIES — Luciérnagas flotando alrededor del hogar y los jardines
// ═══════════════════════════════════════════════════════════════════════
const FIREFLY_COUNT = 28;

const Fireflies = React.memo(function Fireflies({
  anchors,
}: {
  anchors: [number, number][];
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null!);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const flies = useMemo(() => {
    const rng = mulberry32(202);
    return Array.from({ length: FIREFLY_COUNT }, (_, i) => {
      const [ax, az] = anchors[i % anchors.length];
      return {
        ax,
        az,
        ay: terrainHeight(ax, az) + 1.6,
        radius: 2 + rng() * 6,
        speed: 0.15 + rng() * 0.35,
        phase: rng() * Math.PI * 2,
        bobSpeed: 0.8 + rng() * 1.2,
      };
    });
  }, [anchors]);

  useFrame(({ clock }) => {
    if (!meshRef.current) return;
    const t = clock.getElapsedTime();
    flies.forEach((f, i) => {
      const a = f.phase + t * f.speed;
      const pulse = 0.55 + Math.sin(t * 3 + f.phase * 5) * 0.45;
      dummy.position.set(
        f.ax + Math.cos(a) * f.radius,
        f.ay + Math.sin(t * f.bobSpeed + f.phase) * 0.7,
        f.az + Math.sin(a) * f.radius
      );
      dummy.scale.setScalar(0.05 + pulse * 0.04);
      dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);
    });
    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, FIREFLY_COUNT]} frustumCulled={false}>
      <sphereGeometry args={[1, 6, 6]} />
      <meshBasicMaterial color="#ffe9a0" toneMapped={false} transparent opacity={0.9} />
    </instancedMesh>
  );
});

// ═══════════════════════════════════════════════════════════════════════
// VALLEY WORLD — Ensambla el valle completo a partir de las áreas reales
// ═══════════════════════════════════════════════════════════════════════
// Salud del área según qué tan reciente es su último pensamiento:
// escribir hoy = 100; cada día sin escribir resta ~11 puntos.
export function healthFromThoughts(thoughts: Pick<ThoughtData, 'createdAt'>[]): number {
  if (thoughts.length === 0) return 60; // jardín nuevo: neutral
  let newest = 0;
  for (const t of thoughts) {
    const time = new Date(t.createdAt).getTime();
    if (time > newest) newest = time;
  }
  const days = (Date.now() - newest) / 86400000;
  return Math.round(Math.max(18, Math.min(100, 100 - Math.max(0, days - 1) * 11)));
}

function toIslandArea(area: AreaItem, thoughts: ThoughtData[]): IslandArea {
  return {
    id: area.id,
    name: area.name,
    icon: area.icon,
    color: area.color,
    description: area.description,
    thoughtCount: thoughts.length,
    healthScore: healthFromThoughts(thoughts),
  };
}

const ValleyWorld = React.memo(function ValleyWorld() {
  const areas = useAreasStore((s) => s.areas);
  const selectArea = useAreasStore((s) => s.selectArea);
  const thoughtsByArea = useThoughtsByArea();
  const navigateToArea = useNavigationStore((s) => s.navigateToArea);
  const navigateToThought = useNavigationStore((s) => s.navigateToThought);
  const isTransitioning = useNavigationStore((s) => s.isTransitioning);
  const view = useNavigationStore((s) => s.view);
  const selectedAreaId = useNavigationStore((s) => s.selectedAreaId);

  const isDemo = areas.length === 0;

  const gardens: IslandArea[] = useMemo(() => {
    if (isDemo) return DEMO_ISLANDS;
    return areas
      .filter((a) => a.isActive)
      .map((a) => toIslandArea(a, thoughtsByArea[a.id] || []));
  }, [areas, isDemo, thoughtsByArea]);

  const centers = useMemo(() => gardenPositions(gardens.length), [gardens.length]);

  const getThoughts = useCallback(
    (gardenId: string): ThoughtData[] => {
      if (isDemo) return DEMO_THOUGHTS[gardenId] || [];
      return thoughtsByArea[gardenId] || [];
    },
    [isDemo, thoughtsByArea]
  );

  const handleEnter = useCallback(
    (garden: IslandArea, worldPosition: [number, number, number]) => {
      if (isTransitioning) return;
      // Ya estás dentro de este jardín: no re-volar la cámara (perderías
      // tu encuadre); solo reabrir el diario para escribir.
      if (view === 'area' && selectedAreaId === garden.id) {
        useGardenJournalStore.getState().open();
        return;
      }
      selectArea(garden.id);
      navigateToArea(garden.id, garden.name, worldPosition);
    },
    [selectArea, navigateToArea, isTransitioning, view, selectedAreaId]
  );

  const handleSelectThought = useCallback(
    (thought: ThoughtData, worldPosition: [number, number, number] | undefined, areaName: string) => {
      if (isTransitioning) return;
      const preview =
        thought.content.length > 30 ? thought.content.slice(0, 30) + '…' : thought.content;
      navigateToThought(thought.id, preview, worldPosition || [0, 2, 5]);
      // Abrir tarjeta de detalle del pensamiento
      useThoughtDetailStore.getState().openDetail(thought, areaName);
    },
    [navigateToThought, isTransitioning]
  );

  // Bosque ambiente (evita jardines, hogar y río)
  const ambientTrees = useAmbientTrees(centers, GARDEN_RADIUS);

  // Anclas de luciérnagas: hogar + jardines
  const fireflyAnchors = useMemo<[number, number][]>(
    () => [[0, 0], ...centers],
    [centers]
  );

  // Mapas areaId → centro/nombre para la animación de siembra
  const centersByAreaId = useMemo(() => {
    const map: Record<string, [number, number]> = {};
    gardens.forEach((g, i) => {
      map[g.id] = centers[i];
    });
    return map;
  }, [gardens, centers]);

  const namesByAreaId = useMemo(() => {
    const map: Record<string, string> = {};
    gardens.forEach((g) => {
      map[g.id] = g.name;
    });
    return map;
  }, [gardens]);

  return (
    <group>
      <TerrainMesh />
      <River />
      <Home />
      <StonePaths gardens={centers} />
      <InstancedTrees trees={ambientTrees} />
      <AmbientGrass />
      <ValleyDecor />
      <Fireflies anchors={fireflyAnchors} />
      <SeedFlights centersByAreaId={centersByAreaId} namesByAreaId={namesByAreaId} />

      {gardens.map((garden, i) => (
        <GardenZone
          key={garden.id}
          area={garden}
          center={centers[i]}
          thoughts={getThoughts(garden.id)}
          health={garden.healthScore}
          onEnter={handleEnter}
          onSelectThought={(t, pos) => handleSelectThought(t, pos, garden.name)}
        />
      ))}
    </group>
  );
});

export default ValleyWorld;

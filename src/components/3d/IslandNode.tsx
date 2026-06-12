'use client';

import React, { useRef, useMemo, useState, useCallback } from 'react';
import { useFrame, ThreeEvent } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import ThoughtCloud from './ThoughtCloud';
import type { ThoughtData } from './ThoughtCrystal';
import { useNavigationStore } from '@/stores/useNavigationStore';

// ─── Types ───────────────────────────────────────────────────────────
export interface IslandArea {
  id: string;
  name: string;
  icon: string;
  color: string;
  description?: string | null;
  thoughtCount?: number;
  healthScore?: number;
}

interface IslandNodeProps {
  area: IslandArea;
  index: number;
  totalIslands: number;
  orbitRadius?: number;
  onClick?: (area: IslandArea, worldPosition?: [number, number, number]) => void;
  /** Thoughts to render as crystals around this island */
  thoughts?: ThoughtData[];
  onSelectThought?: (thought: ThoughtData, worldPosition?: [number, number, number]) => void;
}

// ─── Island Type Detection ───────────────────────────────────────────
type IslandType = 'cloud' | 'platform' | 'organic' | 'pyramid';

function getIslandType(name: string, icon: string): IslandType {
  const lower = name.toLowerCase();
  if (lower.includes('idea') || icon === '💡' || icon === '💭') return 'cloud';
  if (lower.includes('proyecto') || icon === '🚀' || icon === '📋') return 'platform';
  if (lower.includes('relacion') || icon === '❤️' || icon === '💖') return 'organic';
  if (lower.includes('objetivo') || icon === '🎯' || icon === '⭐') return 'pyramid';
  // Fallback based on index modulo
  return (['cloud', 'platform', 'organic', 'pyramid'] as IslandType[])[
    Math.abs(name.charCodeAt(0)) % 4
  ];
}

// ─── Emissive Intensity from Health ──────────────────────────────────
function getEmissiveIntensity(health: number): number {
  if (health < 30) return 0.2;
  if (health <= 70) return 0.5;
  return 1.0;
}

// ─── Scale from Thought Count ────────────────────────────────────────
function getScale(thoughtCount: number): number {
  return Math.min(2.5, 1.0 + thoughtCount * 0.05);
}

// ═══════════════════════════════════════════════════════════════════════
// CLOUD ISLAND — Ideas (multiple spheres forming a cloud)
// ═══════════════════════════════════════════════════════════════════════
const CloudIsland = React.memo(function CloudIsland({
  color,
  emissiveIntensity,
}: {
  color: string;
  emissiveIntensity: number;
}) {
  const groupRef = useRef<THREE.Group>(null!);

  // Pre-compute sphere positions for cloud shape
  const spheres = useMemo(
    () => [
      { pos: [0, 0, 0] as [number, number, number], scale: 0.65 },
      { pos: [-0.5, 0.15, 0.2] as [number, number, number], scale: 0.5 },
      { pos: [0.55, 0.1, -0.15] as [number, number, number], scale: 0.55 },
      { pos: [-0.2, -0.3, 0.35] as [number, number, number], scale: 0.4 },
      { pos: [0.3, 0.35, 0.25] as [number, number, number], scale: 0.45 },
      { pos: [-0.4, 0.3, -0.3] as [number, number, number], scale: 0.38 },
      { pos: [0.15, -0.25, -0.4] as [number, number, number], scale: 0.42 },
    ],
    []
  );

  // Shared geometry & material
  const geometry = useMemo(() => new THREE.SphereGeometry(1, 24, 24), []);
  const material = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity,
        roughness: 0.6,
        metalness: 0.1,
        transparent: true,
        opacity: 0.85,
      }),
    [color, emissiveIntensity]
  );

  // Floating particles around cloud
  const particlePositions = useMemo(() => {
    const arr: [number, number, number][] = [];
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      const r = 1.2 + Math.random() * 0.5;
      arr.push([Math.cos(angle) * r, (Math.random() - 0.5) * 0.8, Math.sin(angle) * r]);
    }
    return arr;
  }, []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (groupRef.current) {
      groupRef.current.rotation.y = t * 0.08;
    }
  });

  return (
    <group ref={groupRef}>
      {spheres.map((s, i) => (
        <mesh key={i} geometry={geometry} material={material} position={s.pos} scale={s.scale} />
      ))}
      {/* Floating particles */}
      {particlePositions.map((pos, i) => (
        <mesh key={`p-${i}`} position={pos}>
          <sphereGeometry args={[0.04, 8, 8]} />
          <meshStandardMaterial
            color={color}
            emissive={color}
            emissiveIntensity={2}
            transparent
            opacity={0.6}
          />
        </mesh>
      ))}
    </group>
  );
});

// ─── GridLine helper (avoids JSX <line> SVG conflict) ────────────────
function GridLine({
  start,
  end,
  color,
}: {
  start: THREE.Vector3;
  end: THREE.Vector3;
  color: string;
}) {
  const ref = useRef<THREE.Line>(null!);
  const geometry = useMemo(() => new THREE.BufferGeometry().setFromPoints([start, end]), [start, end]);
  const material = useMemo(
    () => new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.35 }),
    [color]
  );

  return <primitive ref={ref} object={new THREE.Line(geometry, material)} />;
}

// ═══════════════════════════════════════════════════════════════════════
// PLATFORM ISLAND — Proyectos (solid cylinder with grid lines)
// ═══════════════════════════════════════════════════════════════════════
const PlatformIsland = React.memo(function PlatformIsland({
  color,
  emissiveIntensity,
}: {
  color: string;
  emissiveIntensity: number;
}) {
  const meshRef = useRef<THREE.Mesh>(null!);
  const gridRef = useRef<THREE.Group>(null!);

  const mainGeometry = useMemo(() => new THREE.CylinderGeometry(0.8, 0.9, 0.35, 32, 1), []);
  const topGeometry = useMemo(() => new THREE.CylinderGeometry(0.75, 0.8, 0.08, 32, 1), []);

  // Grid lines on top surface
  const gridLines = useMemo(() => {
    const lines: { start: THREE.Vector3; end: THREE.Vector3 }[] = [];
    const count = 5;
    const size = 0.65;
    for (let i = 0; i <= count; i++) {
      const t = (i / count) * 2 - 1;
      lines.push({
        start: new THREE.Vector3(t * size, 0.22, -size),
        end: new THREE.Vector3(t * size, 0.22, size),
      });
      lines.push({
        start: new THREE.Vector3(-size, 0.22, t * size),
        end: new THREE.Vector3(size, 0.22, t * size),
      });
    }
    return lines;
  }, []);

  return (
    <group>
      {/* Main cylinder body */}
      <mesh ref={meshRef} geometry={mainGeometry}>
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={emissiveIntensity}
          roughness={0.3}
          metalness={0.7}
        />
      </mesh>
      {/* Top accent plate */}
      <mesh geometry={topGeometry} position={[0, 0.2, 0]}>
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={emissiveIntensity * 1.3}
          roughness={0.2}
          metalness={0.8}
        />
      </mesh>
      {/* Grid lines */}
      <group ref={gridRef}>
        {gridLines.map((gl, i) => (
          <GridLine key={i} start={gl.start} end={gl.end} color={color} />
        ))}
      </group>
    </group>
  );
});

// ═══════════════════════════════════════════════════════════════════════
// ORGANIC ISLAND — Relaciones (deformed sphere with pulse)
// ═══════════════════════════════════════════════════════════════════════
const OrganicIsland = React.memo(function OrganicIsland({
  color,
  emissiveIntensity,
}: {
  color: string;
  emissiveIntensity: number;
}) {
  const meshRef = useRef<THREE.Mesh>(null!);

  // Create organically deformed sphere geometry
  const geometry = useMemo(() => {
    const geo = new THREE.SphereGeometry(0.7, 32, 32);
    const positions = geo.attributes.position;
    const vertex = new THREE.Vector3();
    for (let i = 0; i < positions.count; i++) {
      vertex.fromBufferAttribute(positions, i);
      const noise =
        Math.sin(vertex.x * 4.5) * 0.08 +
        Math.sin(vertex.y * 3.8 + 1.2) * 0.06 +
        Math.cos(vertex.z * 5.1 + 0.7) * 0.07;
      vertex.normalize().multiplyScalar(0.7 + noise);
      positions.setXYZ(i, vertex.x, vertex.y, vertex.z);
    }
    geo.computeVertexNormals();
    return geo;
  }, []);

  // Pulse animation (scale 1.0 → 1.05 → 1.0)
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (meshRef.current) {
      const pulse = 1.0 + Math.sin(t * 1.5) * 0.05;
      meshRef.current.scale.setScalar(pulse);
      meshRef.current.rotation.y = t * 0.12;
    }
  });

  return (
    <group>
      <mesh ref={meshRef} geometry={geometry}>
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={emissiveIntensity}
          roughness={0.5}
          metalness={0.2}
        />
      </mesh>
      {/* Inner glow core */}
      <mesh>
        <sphereGeometry args={[0.35, 16, 16]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={emissiveIntensity * 2}
          transparent
          opacity={0.3}
        />
      </mesh>
    </group>
  );
});

// ═══════════════════════════════════════════════════════════════════════
// PYRAMID ISLAND — Objetivos (square-base pyramid with rotation)
// ═══════════════════════════════════════════════════════════════════════
const PyramidIsland = React.memo(function PyramidIsland({
  color,
  emissiveIntensity,
}: {
  color: string;
  emissiveIntensity: number;
}) {
  const meshRef = useRef<THREE.Mesh>(null!);
  const ringRef = useRef<THREE.Mesh>(null!);

  // Custom pyramid geometry (square base)
  const geometry = useMemo(() => {
    const geo = new THREE.ConeGeometry(0.7, 1.0, 4, 1);
    geo.rotateY(Math.PI / 4); // Align edges with axes
    return geo;
  }, []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (meshRef.current) {
      meshRef.current.rotation.y = t * 0.25;
    }
    if (ringRef.current) {
      ringRef.current.rotation.y = -t * 0.4;
      ringRef.current.rotation.x = Math.sin(t * 0.5) * 0.1;
    }
  });

  return (
    <group>
      <mesh ref={meshRef} geometry={geometry}>
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={emissiveIntensity}
          roughness={0.25}
          metalness={0.6}
        />
      </mesh>
      {/* Orbiting ring */}
      <mesh ref={ringRef}>
        <torusGeometry args={[0.95, 0.025, 12, 48]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={emissiveIntensity * 1.5}
          transparent
          opacity={0.7}
        />
      </mesh>
    </group>
  );
});

// ═══════════════════════════════════════════════════════════════════════
// GLOW AURA — Shared glow effect around each island
// ═══════════════════════════════════════════════════════════════════════
const GlowAura = React.memo(function GlowAura({ color }: { color: string }) {
  const ref = useRef<THREE.Mesh>(null!);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (ref.current) {
      const mat = ref.current.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.08 + Math.sin(t * 1.2) * 0.04;
      ref.current.scale.setScalar(1.8 + Math.sin(t * 0.8) * 0.15);
    }
  });

  return (
    <mesh ref={ref}>
      <sphereGeometry args={[1, 16, 16]} />
      <meshBasicMaterial
        color={color}
        transparent
        opacity={0.1}
        side={THREE.BackSide}
        depthWrite={false}
      />
    </mesh>
  );
});

// ═══════════════════════════════════════════════════════════════════════
// HOVER LABEL — Shows area name on hover
// ═══════════════════════════════════════════════════════════════════════
function HoverLabel({ name, icon, visible }: { name: string; icon: string; visible: boolean }) {
  if (!visible) return null;
  return (
    <Html center distanceFactor={10} style={{ pointerEvents: 'none' }}>
      <div
        className="px-3 py-1.5 rounded-full backdrop-blur-md border select-none whitespace-nowrap"
        style={{
          background: 'rgba(10, 14, 26, 0.8)',
          borderColor: 'rgba(255,255,255,0.15)',
          color: 'rgba(255,255,255,0.9)',
          fontSize: '11px',
          fontWeight: 500,
          transform: 'translateY(-40px)',
        }}
      >
        <span style={{ marginRight: 4 }}>{icon}</span>
        {name}
      </div>
    </Html>
  );
}

// ═══════════════════════════════════════════════════════════════════════
// MAIN ISLAND NODE
// ═══════════════════════════════════════════════════════════════════════
export default function IslandNode({
  area,
  index,
  totalIslands,
  orbitRadius = 10,
  onClick,
  thoughts = [],
  onSelectThought,
}: IslandNodeProps) {
  const groupRef = useRef<THREE.Group>(null!);
  const [hovered, setHovered] = useState(false);

  // Las órbitas se pausan fuera del overview: si la isla siguiera
  // moviéndose, la cámara (que vuela a la posición capturada al hacer
  // click) llegaría a un punto vacío.
  const view = useNavigationStore((s) => s.view);
  const isTransitioning = useNavigationStore((s) => s.isTransitioning);
  const orbitPaused = isTransitioning || view !== 'overview';
  // Tiempo orbital acumulado (solo avanza cuando la órbita está activa)
  const orbitTime = useRef(0);

  const islandType = useMemo(() => getIslandType(area.name, area.icon), [area.name, area.icon]);
  const thoughtCount = area.thoughtCount ?? 0;
  const healthScore = area.healthScore ?? 50;
  const baseScale = useMemo(() => getScale(thoughtCount), [thoughtCount]);
  const emissiveIntensity = useMemo(() => getEmissiveIntensity(healthScore), [healthScore]);

  // Calculate base angle for circular distribution
  const baseAngle = useMemo(
    () => (index / Math.max(totalIslands, 1)) * Math.PI * 2,
    [index, totalIslands]
  );

  // Unique orbit speed per island
  const orbitSpeed = useMemo(() => 0.03 + index * 0.008, [index]);

  // Height variation for depth
  const heightOffset = useMemo(
    () => Math.sin(baseAngle * 2.3) * 1.5 + (index % 2 === 0 ? 0.5 : -0.5),
    [baseAngle, index]
  );

  // ─── Hover handlers ─────────────────────────────────────────────
  const handlePointerOver = useCallback((e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setHovered(true);
    document.body.style.cursor = 'pointer';
  }, []);

  const handlePointerOut = useCallback((e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setHovered(false);
    document.body.style.cursor = 'default';
  }, []);

  const handleClick = useCallback(
    (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation();
      // Get the world position of this island for camera navigation
      if (groupRef.current) {
        const worldPos = new THREE.Vector3();
        groupRef.current.getWorldPosition(worldPos);
        onClick?.(area, [worldPos.x, worldPos.y, worldPos.z]);
      } else {
        onClick?.(area);
      }
    },
    [onClick, area]
  );

  // ─── Public getter for world position (used by parent) ─────────
  /**
   * Exposes the group ref so parent can read world position
   */
  // We expose the ref through a callback to parent if needed

  // ─── Animation loop ─────────────────────────────────────────────
  useFrame((_, delta) => {
    if (!groupRef.current) return;

    // El tiempo orbital solo avanza en overview sin transición activa
    if (!orbitPaused) orbitTime.current += delta;
    const t = orbitTime.current;

    // Orbit around center
    const angle = baseAngle + t * orbitSpeed;
    const x = Math.cos(angle) * orbitRadius;
    const z = Math.sin(angle) * orbitRadius;

    // Subtle vertical float
    const floatY = heightOffset + Math.sin(t * 0.6 + index * 1.7) * 0.4;

    groupRef.current.position.set(x, floatY, z);

    // Hover scale animation
    const targetScale = hovered ? baseScale * 1.1 : baseScale;
    const currentScale = groupRef.current.scale.x;
    const lerpedScale = THREE.MathUtils.lerp(currentScale, targetScale, 0.08);
    groupRef.current.scale.setScalar(lerpedScale);
  });

  // ─── Render the right island type ─────────────────────────────
  const IslandGeometry = useMemo(() => {
    switch (islandType) {
      case 'cloud':
        return <CloudIsland color={area.color} emissiveIntensity={emissiveIntensity} />;
      case 'platform':
        return <PlatformIsland color={area.color} emissiveIntensity={emissiveIntensity} />;
      case 'organic':
        return <OrganicIsland color={area.color} emissiveIntensity={emissiveIntensity} />;
      case 'pyramid':
        return <PyramidIsland color={area.color} emissiveIntensity={emissiveIntensity} />;
    }
  }, [islandType, area.color, emissiveIntensity]);

  return (
    <group
      ref={groupRef}
      onPointerOver={handlePointerOver}
      onPointerOut={handlePointerOut}
      onClick={handleClick}
    >
      {IslandGeometry}
      <GlowAura color={area.color} />
      <HoverLabel name={area.name} icon={area.icon} visible={hovered} />

      {/* Thought crystals floating around this island */}
      {thoughts.length > 0 && (
        <ThoughtCloud
          areaId={area.id}
          thoughts={thoughts}
          onSelectThought={onSelectThought}
        />
      )}
    </group>
  );
}

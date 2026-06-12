'use client';

import React, { useRef, useMemo, useState, useCallback } from 'react';
import { useFrame, ThreeEvent } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { useNavigationStore } from '@/stores/useNavigationStore';

// ─── Types ───────────────────────────────────────────────────────────
export interface ThoughtData {
  id: string;
  content: string;
  sentiment?: string | null;
  sentimentScore?: number | null;
  createdAt: string;
}

interface ThoughtCrystalProps {
  thought: ThoughtData;
  index: number;
  total: number;
  orbitRadius?: number;
  /** Center of the parent island (world-space offset applied by parent) */
  onSelect?: (thought: ThoughtData, worldPosition?: [number, number, number]) => void;
}

// ─── Sentiment → Color mapping ───────────────────────────────────────
function getSentimentColor(score: number | null | undefined): string {
  const s = score ?? 0;
  if (s > 0.3) return '#34d399';   // Positive → green
  if (s < -0.3) return '#a78bfa';  // Reflective/Negative → purple
  return '#60a5fa';                 // Neutral → sky blue
}

// ─── Relative time helper ────────────────────────────────────────────
function relativeTime(dateStr: string): string {
  const now = Date.now();
  const then = new Date(dateStr).getTime();
  const diff = Math.max(0, now - then);
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'ahora mismo';
  if (minutes < 60) return `hace ${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `hace ${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `hace ${days}d`;
  return `hace ${Math.floor(days / 30)}mes`;
}

// ═══════════════════════════════════════════════════════════════════════
// SPARKLE PARTICLES — Small particles floating around a crystal
// ═══════════════════════════════════════════════════════════════════════
const SPARKLE_COUNT = 6;

const CrystalSparkles = React.memo(function CrystalSparkles({ color }: { color: string }) {
  const meshRef = useRef<THREE.InstancedMesh>(null!);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  // Pre-compute offsets
  const offsets = useMemo(() => {
    const arr: { angle: number; radius: number; speed: number; yOff: number; phase: number }[] = [];
    for (let i = 0; i < SPARKLE_COUNT; i++) {
      arr.push({
        angle: (i / SPARKLE_COUNT) * Math.PI * 2,
        radius: 0.2 + Math.random() * 0.25,
        speed: 0.8 + Math.random() * 0.6,
        yOff: (Math.random() - 0.5) * 0.3,
        phase: Math.random() * Math.PI * 2,
      });
    }
    return arr;
  }, []);

  useFrame(({ clock }) => {
    if (!meshRef.current) return;
    const t = clock.getElapsedTime();
    for (let i = 0; i < SPARKLE_COUNT; i++) {
      const o = offsets[i];
      const a = o.angle + t * o.speed;
      dummy.position.set(
        Math.cos(a) * o.radius,
        o.yOff + Math.sin(t * 1.5 + o.phase) * 0.1,
        Math.sin(a) * o.radius,
      );
      const s = 0.02 + Math.sin(t * 3 + o.phase) * 0.01;
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, SPARKLE_COUNT]}>
      <sphereGeometry args={[1, 6, 6]} />
      <meshBasicMaterial color={color} transparent opacity={0.8} depthWrite={false} />
    </instancedMesh>
  );
});

// ═══════════════════════════════════════════════════════════════════════
// TOOLTIP — Shows thought preview on hover
// ═══════════════════════════════════════════════════════════════════════
function CrystalTooltip({
  thought,
  visible,
}: {
  thought: ThoughtData;
  visible: boolean;
}) {
  if (!visible) return null;
  const preview =
    thought.content.length > 50
      ? thought.content.slice(0, 50) + '…'
      : thought.content;

  return (
    <Html center distanceFactor={8} style={{ pointerEvents: 'none' }}>
      <div
        className="px-3 py-2 rounded-lg backdrop-blur-md border select-none"
        style={{
          background: 'rgba(10, 14, 26, 0.85)',
          borderColor: 'rgba(255,255,255,0.12)',
          color: 'rgba(255,255,255,0.92)',
          fontSize: '10px',
          maxWidth: '180px',
          lineHeight: '1.35',
          transform: 'translateY(-30px)',
        }}
      >
        <p style={{ margin: 0, fontWeight: 500 }}>{preview}</p>
        <p
          style={{
            margin: '3px 0 0',
            fontSize: '9px',
            opacity: 0.6,
          }}
        >
          {relativeTime(thought.createdAt)}
        </p>
      </div>
    </Html>
  );
}

// ═══════════════════════════════════════════════════════════════════════
// THOUGHT CRYSTAL — Main crystal component
// ═══════════════════════════════════════════════════════════════════════
export default function ThoughtCrystal({
  thought,
  index,
  total,
  orbitRadius = 2.5,
  onSelect,
}: ThoughtCrystalProps) {
  const groupRef = useRef<THREE.Group>(null!);
  const crystalRef = useRef<THREE.Mesh>(null!);
  const [hovered, setHovered] = useState(false);

  // La órbita del cristal se pausa al verlo de cerca o durante el vuelo
  // de cámara, para que no se escape del encuadre.
  const view = useNavigationStore((s) => s.view);
  const isTransitioning = useNavigationStore((s) => s.isTransitioning);
  const orbitPaused = isTransitioning || view === 'thought';
  const orbitTime = useRef(0);

  // ─── Derived values ─────────────────────────────────────────────
  const color = useMemo(
    () => getSentimentColor(thought.sentimentScore),
    [thought.sentimentScore],
  );

  const threeColor = useMemo(() => new THREE.Color(color), [color]);

  // Unique timing offsets per crystal
  const phase = useMemo(() => index * 1.17 + (thought.id.charCodeAt(0) % 10) * 0.3, [index, thought.id]);
  const orbitSpeed = useMemo(() => 0.15 + index * 0.04, [index]);

  // Angle in orbit around parent island
  const baseAngle = useMemo(
    () => (index / Math.max(total, 1)) * Math.PI * 2,
    [index, total],
  );

  // Height variation
  const heightOffset = useMemo(
    () => Math.sin(baseAngle * 1.7) * 0.6 + (index % 2 === 0 ? 0.3 : -0.2),
    [baseAngle, index],
  );

  // ─── Interaction handlers ──────────────────────────────────────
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
      // Reportar la posición real del cristal en el mundo para que la
      // cámara vuele exactamente hasta él
      if (groupRef.current) {
        const worldPos = new THREE.Vector3();
        groupRef.current.getWorldPosition(worldPos);
        onSelect?.(thought, [worldPos.x, worldPos.y, worldPos.z]);
      } else {
        onSelect?.(thought);
      }
    },
    [onSelect, thought],
  );

  // ─── Animation loop ─────────────────────────────────────────────
  useFrame(({ clock }, delta) => {
    if (!groupRef.current || !crystalRef.current) return;

    // La posición usa tiempo acumulado (pausable); la rotación y el
    // pulso usan el reloj global (animan en sitio sin mover el cristal)
    if (!orbitPaused) orbitTime.current += delta;
    const t = orbitTime.current;
    const clockT = clock.getElapsedTime();

    // Orbit position around parent island center (0,0,0 in local space)
    const angle = baseAngle + t * orbitSpeed;
    const r = orbitRadius + Math.sin(t * 0.5 + phase) * 0.3;
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r;
    const y = heightOffset + Math.sin(t * 0.8 + phase) * 0.25;
    groupRef.current.position.set(x, y, z);

    // Crystal rotation (multi-axis)
    crystalRef.current.rotation.y = clockT * 0.4 + phase;
    crystalRef.current.rotation.x = Math.sin(clockT * 0.3 + phase) * 0.2;

    // Pulse scale
    const pulseBase = 1.0 + Math.sin(clockT * 1.5 + phase) * 0.05;
    const targetScale = hovered ? 1.3 : pulseBase;
    const current = crystalRef.current.scale.x;
    const lerped = THREE.MathUtils.lerp(current, targetScale, 0.1);
    crystalRef.current.scale.setScalar(lerped);

    // Emissive intensity on hover
    const mat = crystalRef.current.material as THREE.MeshStandardMaterial;
    const targetEmissive = hovered ? 1.0 : 0.5;
    mat.emissiveIntensity = THREE.MathUtils.lerp(
      mat.emissiveIntensity,
      targetEmissive,
      0.1,
    );
  });

  return (
    <group
      ref={groupRef}
      onPointerOver={handlePointerOver}
      onPointerOut={handlePointerOut}
      onClick={handleClick}
    >
      {/* Crystal body */}
      <mesh ref={crystalRef}>
        <octahedronGeometry args={[0.3, 0]} />
        <meshStandardMaterial
          color={color}
          emissive={threeColor}
          emissiveIntensity={0.5}
          metalness={0.8}
          roughness={0.2}
          transparent
          opacity={0.9}
        />
      </mesh>

      {/* Inner glow */}
      <mesh scale={0.5}>
        <sphereGeometry args={[0.3, 8, 8]} />
        <meshBasicMaterial
          color={color}
          transparent
          opacity={0.25}
          depthWrite={false}
        />
      </mesh>

      {/* Sparkle particles */}
      <CrystalSparkles color={color} />

      {/* Tooltip */}
      <CrystalTooltip thought={thought} visible={hovered} />
    </group>
  );
}

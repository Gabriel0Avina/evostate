'use client';

import React, { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

// ─── Configuration ───────────────────────────────────────────────────
const STAR_LAYERS = [
  { count: 2000, radius: 80, sizeMin: 0.02, sizeMax: 0.08, speed: 0.0002, color: '#ffffff' },
  { count: 1200, radius: 60, sizeMin: 0.04, sizeMax: 0.12, speed: 0.0004, color: '#d4e4ff' },
  { count: 500,  radius: 40, sizeMin: 0.06, sizeMax: 0.18, speed: 0.0006, color: '#ffe8c8' },
];

const NEBULA_COUNT = 5;

// ─── Star Layer (InstancedMesh for performance) ─────────────────────
interface StarLayerProps {
  count: number;
  radius: number;
  sizeMin: number;
  sizeMax: number;
  speed: number;
  color: string;
}

const StarLayer = React.memo(function StarLayer({
  count, radius, sizeMin, sizeMax, speed, color,
}: StarLayerProps) {
  const meshRef = useRef<THREE.InstancedMesh>(null!);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  // Pre-compute star positions, sizes, and twinkle phase offsets
  const starData = useMemo(() => {
    const positions: [number, number, number][] = [];
    const sizes: number[] = [];
    const twinklePhases: number[] = [];
    const twinkleSpeeds: number[] = [];

    for (let i = 0; i < count; i++) {
      // Distribute on a sphere
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const r = radius * (0.5 + Math.random() * 0.5);

      positions.push([
        r * Math.sin(phi) * Math.cos(theta),
        r * Math.sin(phi) * Math.sin(theta),
        r * Math.cos(phi),
      ]);
      sizes.push(sizeMin + Math.random() * (sizeMax - sizeMin));
      twinklePhases.push(Math.random() * Math.PI * 2);
      twinkleSpeeds.push(0.3 + Math.random() * 1.5);
    }
    return { positions, sizes, twinklePhases, twinkleSpeeds };
  }, [count, radius, sizeMin, sizeMax]);

  // Initialize instance matrices
  React.useEffect(() => {
    if (!meshRef.current) return;
    const { positions, sizes } = starData;
    for (let i = 0; i < count; i++) {
      dummy.position.set(...positions[i]);
      dummy.scale.setScalar(sizes[i]);
      dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
  }, [count, starData, dummy]);

  // Animate: twinkle + slow rotation
  useFrame(({ clock }) => {
    if (!meshRef.current) return;
    const t = clock.getElapsedTime();
    const { positions, sizes, twinklePhases, twinkleSpeeds } = starData;

    for (let i = 0; i < count; i++) {
      const twinkle = 0.5 + 0.5 * Math.sin(t * twinkleSpeeds[i] + twinklePhases[i]);
      const scale = sizes[i] * (0.6 + 0.4 * twinkle);

      dummy.position.set(...positions[i]);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);
    }
    meshRef.current.instanceMatrix.needsUpdate = true;

    // Slow global rotation for parallax feel
    meshRef.current.rotation.y += speed;
    meshRef.current.rotation.x += speed * 0.3;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]}>
      <sphereGeometry args={[1, 6, 6]} />
      <meshBasicMaterial color={color} transparent opacity={0.9} />
    </instancedMesh>
  );
});

// ─── Nebula (soft colored clouds) ───────────────────────────────────
const NEBULA_COLORS = ['#1a0533', '#0a1a3d', '#1d0a2e', '#0d2137', '#2a0a1a'];

const Nebulae = React.memo(function Nebulae() {
  const groupRef = useRef<THREE.Group>(null!);

  const nebulae = useMemo(() => {
    return Array.from({ length: NEBULA_COUNT }, (_, i) => {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const r = 35 + Math.random() * 25;
      return {
        position: [
          r * Math.sin(phi) * Math.cos(theta),
          r * Math.sin(phi) * Math.sin(theta),
          r * Math.cos(phi),
        ] as [number, number, number],
        scale: 8 + Math.random() * 15,
        rotation: Math.random() * Math.PI * 2,
        color: NEBULA_COLORS[i % NEBULA_COLORS.length],
        opacity: 0.08 + Math.random() * 0.1,
      };
    });
  }, []);

  useFrame(({ clock }) => {
    if (!groupRef.current) return;
    groupRef.current.rotation.y = clock.getElapsedTime() * 0.0001;
  });

  return (
    <group ref={groupRef}>
      {nebulae.map((n, i) => (
        <mesh key={i} position={n.position} rotation={[0, 0, n.rotation]}>
          <planeGeometry args={[n.scale, n.scale]} />
          <meshBasicMaterial
            color={n.color}
            transparent
            opacity={n.opacity}
            side={THREE.DoubleSide}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      ))}
    </group>
  );
});

// ─── Shooting Stars (occasional) ───────────────────────────────────
const ShootingStars = React.memo(function ShootingStars() {
  const lineRef = useRef<THREE.Group>(null!);
  const dataRef = useRef({
    active: false,
    timer: 3 + Math.random() * 8,
    progress: 0,
    start: new THREE.Vector3(),
    end: new THREE.Vector3(),
  });

  useFrame(({ clock }, delta) => {
    const d = dataRef.current;
    if (!d.active) {
      d.timer -= delta;
      if (d.timer <= 0) {
        // Spawn a new shooting star
        const angle = Math.random() * Math.PI * 2;
        const y = 5 + Math.random() * 15;
        d.start.set(Math.cos(angle) * 25, y, Math.sin(angle) * 25);
        d.end.set(
          d.start.x + (Math.random() - 0.5) * 20,
          d.start.y - 10 - Math.random() * 10,
          d.start.z + (Math.random() - 0.5) * 20
        );
        d.progress = 0;
        d.active = true;
      }
      return;
    }

    d.progress += delta * 1.5;
    if (d.progress >= 1) {
      d.active = false;
      d.timer = 4 + Math.random() * 10;
    }

    if (lineRef.current) {
      const p = d.progress;
      const pos = new THREE.Vector3().lerpVectors(d.start, d.end, p);
      lineRef.current.position.copy(pos);
      lineRef.current.visible = d.active;
      // Scale down as it fades
      const scale = Math.max(0, 1 - p);
      lineRef.current.scale.setScalar(scale);
    }
  });

  return (
    <group ref={lineRef} visible={false}>
      <mesh>
        <sphereGeometry args={[0.05, 4, 4]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.9} />
      </mesh>
      {/* Trail */}
      <mesh position={[-0.3, 0.1, 0]} rotation={[0, 0, Math.PI / 6]}>
        <planeGeometry args={[0.8, 0.02]} />
        <meshBasicMaterial
          color="#88aaff"
          transparent
          opacity={0.5}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
});

// ─── Main StarField Component ───────────────────────────────────────
export default React.memo(function StarField() {
  return (
    <group>
      {STAR_LAYERS.map((layer, i) => (
        <StarLayer key={i} {...layer} />
      ))}
      <Nebulae />
      <ShootingStars />
    </group>
  );
});

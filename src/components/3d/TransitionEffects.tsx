'use client';

import React, { useRef, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useNavigationStore } from '@/stores/useNavigationStore';

const TRAIL_COUNT = 60;
const SPEED_LINE_COUNT = 30;

// ═══════════════════════════════════════════════════════════════════════
// PARTICLE TRAIL — Particles following camera during transition
// ═══════════════════════════════════════════════════════════════════════
const ParticleTrail = React.memo(function ParticleTrail() {
  const meshRef = useRef<THREE.InstancedMesh>(null!);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const { camera } = useThree();
  const { isTransitioning, transitionProgress } = useNavigationStore();

  // Pre-compute random offsets
  const offsets = useMemo(() => {
    const arr: { offset: THREE.Vector3; speed: number; phase: number }[] = [];
    for (let i = 0; i < TRAIL_COUNT; i++) {
      arr.push({
        offset: new THREE.Vector3(
          (Math.random() - 0.5) * 6,
          (Math.random() - 0.5) * 4,
          (Math.random() - 0.5) * 6
        ),
        speed: 0.5 + Math.random() * 2,
        phase: Math.random() * Math.PI * 2,
      });
    }
    return arr;
  }, []);

  useFrame(({ clock }) => {
    if (!meshRef.current) return;
    const t = clock.getElapsedTime();
    const active = isTransitioning;

    for (let i = 0; i < TRAIL_COUNT; i++) {
      const o = offsets[i];
      if (active) {
        // Position particles around camera with trailing effect
        const trail = (i / TRAIL_COUNT) * 3;
        dummy.position.set(
          camera.position.x + o.offset.x + Math.sin(t * o.speed + o.phase) * 0.5,
          camera.position.y + o.offset.y + Math.cos(t * o.speed + o.phase) * 0.3,
          camera.position.z + o.offset.z - trail
        );
        // Scale based on transition progress - peak in middle
        const intensity = Math.sin(transitionProgress * Math.PI);
        const s = 0.02 + intensity * 0.06;
        dummy.scale.setScalar(s);
      } else {
        // Hide particles when not transitioning
        dummy.scale.setScalar(0);
        dummy.position.set(0, -1000, 0);
      }
      dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, TRAIL_COUNT]} frustumCulled={false}>
      <sphereGeometry args={[1, 6, 6]} />
      <meshBasicMaterial
        color="#c4b5fd"
        transparent
        opacity={0.7}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </instancedMesh>
  );
});

// ═══════════════════════════════════════════════════════════════════════
// SPEED LINES — Lines that rush past during transition
// ═══════════════════════════════════════════════════════════════════════
const SpeedLines = React.memo(function SpeedLines() {
  const groupRef = useRef<THREE.Group>(null!);
  const { camera } = useThree();
  const { isTransitioning, transitionProgress } = useNavigationStore();

  const lines = useMemo(() => {
    const arr: { offset: THREE.Vector3; length: number; speed: number }[] = [];
    for (let i = 0; i < SPEED_LINE_COUNT; i++) {
      arr.push({
        offset: new THREE.Vector3(
          (Math.random() - 0.5) * 12,
          (Math.random() - 0.5) * 8,
          -2 - Math.random() * 8
        ),
        length: 0.5 + Math.random() * 2,
        speed: 3 + Math.random() * 5,
      });
    }
    return arr;
  }, []);

  const lineRefs = useRef<(THREE.Mesh | null)[]>([]);

  useFrame(({ clock }) => {
    if (!groupRef.current) return;
    const t = clock.getElapsedTime();
    const active = isTransitioning;
    const intensity = active ? Math.sin(transitionProgress * Math.PI) : 0;

    // Follow camera
    groupRef.current.position.copy(camera.position);
    groupRef.current.quaternion.copy(camera.quaternion);

    lineRefs.current.forEach((mesh, i) => {
      if (!mesh) return;
      const l = lines[i];
      if (active && intensity > 0.1) {
        // Animate lines rushing backward
        const z = ((l.offset.z + t * l.speed) % 10) - 5;
        mesh.position.set(l.offset.x, l.offset.y, z);
        mesh.scale.set(0.01, 0.01, l.length * intensity);
        (mesh.material as THREE.MeshBasicMaterial).opacity = intensity * 0.5;
        mesh.visible = true;
      } else {
        mesh.visible = false;
      }
    });
  });

  return (
    <group ref={groupRef}>
      {lines.map((_, i) => (
        <mesh
          key={i}
          ref={(el) => { lineRefs.current[i] = el; }}
          visible={false}
        >
          <boxGeometry args={[1, 1, 1]} />
          <meshBasicMaterial
            color="#e0d5ff"
            transparent
            opacity={0}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      ))}
    </group>
  );
});

// ═══════════════════════════════════════════════════════════════════════
// TRANSITION OVERLAY — Full-screen transition effects container
// ═══════════════════════════════════════════════════════════════════════
export default function TransitionEffects() {
  return (
    <>
      <ParticleTrail />
      <SpeedLines />
    </>
  );
}

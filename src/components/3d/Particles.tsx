'use client';

import React, { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { AvatarState } from '@/lib/constants';

const PARTICLE_COUNT = 40;

interface ParticleConfig {
  color: string;
  gravity: number;    // negative = float up, positive = fall
  speed: number;
  spread: number;
  sizeMin: number;
  sizeMax: number;
  opacity: number;
}

const PARTICLE_CONFIGS: Record<AvatarState, ParticleConfig | null> = {
  excited: {
    color: '#fbbf24',
    gravity: -0.8,
    speed: 1.2,
    spread: 1.8,
    sizeMin: 0.025,
    sizeMax: 0.06,
    opacity: 0.9,
  },
  happy: {
    color: '#34d399',
    gravity: -0.3,
    speed: 0.6,
    spread: 1.5,
    sizeMin: 0.02,
    sizeMax: 0.045,
    opacity: 0.7,
  },
  sad: {
    color: '#60a5fa',
    gravity: 0.6,
    speed: 0.4,
    spread: 1.2,
    sizeMin: 0.015,
    sizeMax: 0.035,
    opacity: 0.5,
  },
  neutral: null, // no particles
};

interface ParticlesProps {
  state: AvatarState;
}

const Particles = React.memo(function Particles({ state }: ParticlesProps) {
  const meshRef = useRef<THREE.InstancedMesh>(null!);
  const config = PARTICLE_CONFIGS[state];

  // per-particle state (positions, velocities, life)
  const particleData = useMemo(() => {
    const data = {
      positions: new Float32Array(PARTICLE_COUNT * 3),
      velocities: new Float32Array(PARTICLE_COUNT * 3),
      life: new Float32Array(PARTICLE_COUNT),
      maxLife: new Float32Array(PARTICLE_COUNT),
      sizes: new Float32Array(PARTICLE_COUNT),
    };
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      data.life[i] = 0; // start dead, will respawn
      data.maxLife[i] = 2 + Math.random() * 3;
      data.sizes[i] = 0.03;
    }
    return data;
  }, []);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const color = useMemo(() => new THREE.Color(config?.color ?? '#ffffff'), [config?.color]);

  useFrame((_, delta) => {
    if (!config || !meshRef.current) return;
    const dt = Math.min(delta, 0.05);
    const d = particleData;

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const i3 = i * 3;

      if (d.life[i] <= 0) {
        // respawn
        d.positions[i3] = (Math.random() - 0.5) * config.spread;
        d.positions[i3 + 1] = (Math.random() - 0.5) * 0.5;
        d.positions[i3 + 2] = (Math.random() - 0.5) * config.spread;

        d.velocities[i3] = (Math.random() - 0.5) * 0.3;
        d.velocities[i3 + 1] = -config.gravity * (0.5 + Math.random() * 0.5);
        d.velocities[i3 + 2] = (Math.random() - 0.5) * 0.3;

        d.maxLife[i] = 2 + Math.random() * 3;
        d.life[i] = d.maxLife[i];
        d.sizes[i] = config.sizeMin + Math.random() * (config.sizeMax - config.sizeMin);
      }

      // update position
      d.positions[i3] += d.velocities[i3] * dt * config.speed;
      d.positions[i3 + 1] += d.velocities[i3 + 1] * dt * config.speed;
      d.positions[i3 + 2] += d.velocities[i3 + 2] * dt * config.speed;

      // apply gravity
      d.velocities[i3 + 1] -= config.gravity * dt * 0.3;

      d.life[i] -= dt;

      // fade based on life
      const lifeRatio = Math.max(0, d.life[i] / d.maxLife[i]);
      const scale = d.sizes[i] * lifeRatio;

      dummy.position.set(d.positions[i3], d.positions[i3 + 1], d.positions[i3 + 2]);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);
    }

    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  // don't render if neutral
  if (!config) return null;

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, PARTICLE_COUNT]}>
      <sphereGeometry args={[1, 8, 8]} />
      <meshBasicMaterial
        color={color}
        transparent
        opacity={config.opacity}
        depthWrite={false}
        toneMapped={false}
      />
    </instancedMesh>
  );
});

export default Particles;

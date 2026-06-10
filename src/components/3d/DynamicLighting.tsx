'use client';

import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { AvatarState } from '@/lib/constants';

// ─── Color themes per area/state ────────────────────────────────────
const STATE_LIGHT_COLORS: Record<AvatarState, { primary: string; accent: string; rim: string }> = {
  neutral: { primary: '#c8d8f0', accent: '#8090b0', rim: '#6070a0' },
  happy:   { primary: '#fffae0', accent: '#80c878', rim: '#60b860' },
  sad:     { primary: '#b0c0e8', accent: '#5070a8', rim: '#4060a0' },
  excited: { primary: '#fff0d0', accent: '#ffb040', rim: '#ff8830' },
};

interface DynamicLightingProps {
  state: AvatarState;
}

export default React.memo(function DynamicLighting({ state }: DynamicLightingProps) {
  const mainLightRef = useRef<THREE.DirectionalLight>(null!);
  const rimLightRef = useRef<THREE.DirectionalLight>(null!);
  const pointLightRef = useRef<THREE.PointLight>(null!);
  const accentLightRef = useRef<THREE.PointLight>(null!);
  const bottomFillRef = useRef<THREE.PointLight>(null!);

  const targetColors = useRef(STATE_LIGHT_COLORS.neutral);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const target = STATE_LIGHT_COLORS[state] || STATE_LIGHT_COLORS.neutral;
    targetColors.current = target;

    // Subtle intensity breathing
    const breathe = 0.85 + 0.15 * Math.sin(t * 0.5);

    // Main directional light
    if (mainLightRef.current) {
      mainLightRef.current.intensity = 0.7 * breathe;
      mainLightRef.current.color.lerp(new THREE.Color(target.primary), 0.02);
    }

    // Rim light
    if (rimLightRef.current) {
      rimLightRef.current.intensity = 0.35 * breathe;
      rimLightRef.current.color.lerp(new THREE.Color(target.rim), 0.02);
    }

    // Point light near avatar
    if (pointLightRef.current) {
      pointLightRef.current.intensity = 0.6 * breathe;
      pointLightRef.current.color.lerp(new THREE.Color('#ffeedd'), 0.02);
    }

    // Accent light
    if (accentLightRef.current) {
      accentLightRef.current.intensity = 0.3 * (0.7 + 0.3 * Math.sin(t * 0.8 + 1));
      accentLightRef.current.color.lerp(new THREE.Color(target.accent), 0.02);
      // Orbit slowly
      accentLightRef.current.position.x = Math.cos(t * 0.2) * 4;
      accentLightRef.current.position.z = Math.sin(t * 0.2) * 4;
    }

    // Bottom fill
    if (bottomFillRef.current) {
      bottomFillRef.current.intensity = 0.12 * breathe;
    }
  });

  return (
    <>
      {/* Soft ambient fill — always present */}
      <ambientLight intensity={0.25} color="#8899bb" />

      {/* Main directional (top-right) */}
      <directionalLight
        ref={mainLightRef}
        position={[3, 5, 4]}
        intensity={0.7}
        color="#c8d8f0"
        castShadow
        shadow-mapSize-width={512}
        shadow-mapSize-height={512}
        shadow-camera-near={0.5}
        shadow-camera-far={20}
      />

      {/* Rim / back light for depth */}
      <directionalLight
        ref={rimLightRef}
        position={[-3, 2, -4]}
        intensity={0.35}
        color="#6070a0"
      />

      {/* Point light near avatar (warm, close) */}
      <pointLight
        ref={pointLightRef}
        position={[0, 1, 2.5]}
        intensity={0.6}
        color="#ffeedd"
        distance={8}
        decay={2}
      />

      {/* Orbiting accent light */}
      <pointLight
        ref={accentLightRef}
        position={[4, 1, 0]}
        intensity={0.3}
        color="#8090b0"
        distance={10}
        decay={2}
      />

      {/* Subtle bottom fill */}
      <pointLight
        ref={bottomFillRef}
        position={[0, -3, 1]}
        intensity={0.12}
        color="#4060a0"
        distance={6}
        decay={2}
      />
    </>
  );
});

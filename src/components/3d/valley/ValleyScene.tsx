'use client';

import React from 'react';
import { OrbitControls } from '@react-three/drei';
import Avatar from '../Avatar';
import CameraController from '../CameraController';
import PilotControls from '../PilotControls';
import TransitionEffects from '../TransitionEffects';
import SkyDome from './SkyDome';
import ValleyWorld from './ValleyWorld';
import { useEmotionalWeather } from './useEmotionalWeather';
import * as THREE from 'three';
import { useAvatarStore } from '@/stores/useAvatarStore';
import { useNavigationStore } from '@/stores/useNavigationStore';
import { usePilotStore } from '@/stores/usePilotStore';
import { useAvatarBehavior } from '@/hooks/useAvatarBehavior';

// ─── Orbit Controls del valle (no atraviesa el suelo) ────────────────
function ValleyOrbitControls() {
  const isTransitioning = useNavigationStore((s) => s.isTransitioning);
  const isPiloting = usePilotStore((s) => s.isPiloting);

  return (
    <OrbitControls
      makeDefault
      enabled={!isTransitioning && !isPiloting}
      enablePan={false}
      enableZoom={true}
      enableDamping={true}
      dampingFactor={0.05}
      minDistance={4}
      maxDistance={70}
      minPolarAngle={Math.PI / 8}
      maxPolarAngle={Math.PI / 2.08}
      rotateSpeed={0.5}
      zoomSpeed={0.8}
    />
  );
}

// ─── Avatar Behavior Bridge (must be inside Canvas) ──────────────────
function AvatarBehaviorBridge() {
  useAvatarBehavior();
  return null;
}

// ═══════════════════════════════════════════════════════════════════════
// VALLEY SCENE — El Valle: atardecer cálido, niebla suave, mundo vivo
// ═══════════════════════════════════════════════════════════════════════
const ValleyScene = React.memo(function ValleyScene() {
  const { state, isUserTyping, justReceivedMessage } = useAvatarStore();

  // Clima emocional: tu sentimiento de los últimos 7 días tiñe el valle
  const mood = useEmotionalWeather();
  const fogColor = React.useMemo(
    () =>
      '#' +
      new THREE.Color('#8e96a4').lerp(new THREE.Color('#edb98e'), mood).getHexString(),
    [mood]
  );

  return (
    <>
      {/* ─── Cielo de atardecer (reacciona a tu ánimo) ─── */}
      <SkyDome mood={mood} />

      {/* ─── Niebla del valle (lejana: solo difumina montañas) ─── */}
      <fog attach="fog" args={[fogColor, 70, 200]} />

      {/* ─── Iluminación dorada con contraste ─── */}
      <ambientLight intensity={0.18 + 0.08 * mood} color="#ffe8cf" />
      <hemisphereLight args={['#ffd9a8', '#2e4a2c', 0.35 + 0.2 * mood]} />
      <directionalLight
        position={[33, 18, -47]}
        intensity={1.0 + 0.6 * mood}
        color="#ffbe78"
      />
      {/* Luz de relleno fría desde el lado opuesto al sol (cielo azul) */}
      <directionalLight position={[-25, 14, 35]} intensity={0.25} color="#7fa3cc" />

      {/* ─── Comportamiento contextual de Evo ─── */}
      <AvatarBehaviorBridge />

      {/* ─── Evo ─── */}
      <Avatar
        state={state}
        isUserTyping={isUserTyping}
        justReceivedMessage={justReceivedMessage}
      />

      {/* ─── El mundo ─── */}
      <ValleyWorld />

      {/* ─── Navegación ─── */}
      <CameraController />
      <PilotControls />
      <TransitionEffects />
      <ValleyOrbitControls />
    </>
  );
});

export default ValleyScene;

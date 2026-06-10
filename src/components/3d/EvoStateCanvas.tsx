'use client';

import React, { Suspense, useRef } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import Avatar from './Avatar';
import Particles from './Particles';
import StarField from './StarField';
import DynamicLighting from './DynamicLighting';
import IslandField from './IslandField';
import CameraController from './CameraController';
import TransitionEffects from './TransitionEffects';
import Loader from './Loader';
import { useAvatarStore } from '@/stores/useAvatarStore';
import { useNavigationStore } from '@/stores/useNavigationStore';
import { useAvatarBehavior } from '@/hooks/useAvatarBehavior';
import * as THREE from 'three';

// ─── Orbit Controls Wrapper (disabled during transitions) ───────────
function NavigableOrbitControls() {
  const controlsRef = useRef<any>(null);
  const isTransitioning = useNavigationStore((s) => s.isTransitioning);

  return (
    <OrbitControls
      ref={controlsRef}
      enabled={!isTransitioning}
      enablePan={false}
      enableZoom={true}
      enableDamping={true}
      dampingFactor={0.05}
      minDistance={2}
      maxDistance={50}
      minPolarAngle={Math.PI / 6}
      maxPolarAngle={Math.PI / 1.3}
      rotateSpeed={0.5}
      zoomSpeed={0.8}
      minAzimuthAngle={-Infinity}
      maxAzimuthAngle={Infinity}
    />
  );
}

// ─── Avatar Behavior Bridge (must be inside Canvas) ──────────────────
function AvatarBehaviorBridge() {
  useAvatarBehavior();
  return null;
}

// ─── Main 3D Scene ──────────────────────────────────────────────────
const Scene = React.memo(function Scene() {
  const { state, isUserTyping, justReceivedMessage } = useAvatarStore();

  return (
    <>
      {/* ─── Cosmic Background ─── */}
      <StarField />

      {/* ─── Dynamic Lighting System ─── */}
      <DynamicLighting state={state} />

      {/* ─── Spatial Fog for Depth ─── */}
      <fog attach="fog" args={['#050810', 30, 80]} />

      {/* ─── Avatar Behavior (context reactions) ─── */}
      <AvatarBehaviorBridge />

      {/* ─── Avatar ─── */}
      <Avatar
        state={state}
        isUserTyping={isUserTyping}
        justReceivedMessage={justReceivedMessage}
      />

      {/* ─── Particles ─── */}
      <Particles state={state} />

      {/* ─── Floating Islands ─── */}
      <IslandField />

      {/* ─── Camera Controller (cinematic transitions) ─── */}
      <CameraController />

      {/* ─── Transition Visual Effects ─── */}
      <TransitionEffects />

      {/* ─── Camera Controls (disabled during transitions) ─── */}
      <NavigableOrbitControls />
    </>
  );
});

// ─── Main Canvas ────────────────────────────────────────────────────
export default function EvoStateCanvas() {
  const [webGLSupported, setWebGLSupported] = React.useState(true);

  React.useEffect(() => {
    try {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
      if (!gl) setWebGLSupported(false);
    } catch {
      setWebGLSupported(false);
    }
  }, []);

  if (!webGLSupported) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-[#050810]">
        <div className="text-center text-muted">
          <span className="text-4xl block mb-2">🌌</span>
          <p className="text-sm">Tu universo mental está aquí</p>
          <StateLabel />
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-full relative">
      <Canvas
        camera={{ position: [0, 3, 15], fov: 55, near: 0.1, far: 200 }}
        dpr={[1, 1.5]}
        gl={{
          antialias: true,
          alpha: false,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.0,
        }}
        shadows={false}
        style={{ background: '#050810' }}
        onCreated={({ gl }) => {
          gl.setClearColor(new THREE.Color('#050810'), 1);
        }}
      >
        <Suspense fallback={null}>
          <Scene />
        </Suspense>
      </Canvas>

      {/* Fallback loader overlay */}
      <Loader />

      {/* Cosmic vignette overlay */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: 'radial-gradient(ellipse at center, transparent 50%, rgba(5,8,16,0.6) 100%)',
        }}
      />

      {/* Motion blur overlay during transitions */}
      <TransitionOverlay />

      {/* State label */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10">
        <StateLabel />
      </div>

      {/* Navigation hint */}
      <NavigationHint />
    </div>
  );
}

// ─── Transition Overlay (CSS motion blur effect) ────────────────────
function TransitionOverlay() {
  const isTransitioning = useNavigationStore((s) => s.isTransitioning);
  const progress = useNavigationStore((s) => s.transitionProgress);

  if (!isTransitioning) return null;

  // Peak opacity at middle of transition
  const intensity = Math.sin(progress * Math.PI) * 0.15;

  return (
    <div
      className="absolute inset-0 pointer-events-none z-10"
      style={{
        background: `radial-gradient(ellipse at center, transparent 30%, rgba(139, 92, 246, ${intensity}) 100%)`,
        backdropFilter: isTransitioning ? `blur(${intensity * 8}px)` : 'none',
        transition: 'backdrop-filter 0.3s ease',
      }}
    />
  );
}

// ─── Navigation Hint (context-aware) ─────────────────────────────────
function NavigationHint() {
  const view = useNavigationStore((s) => s.view);
  const isTransitioning = useNavigationStore((s) => s.isTransitioning);

  if (isTransitioning) return null;

  const hints: Record<string, string> = {
    overview: '🖱️ Arrastra para explorar · Click en isla para acercarte · Scroll para zoom',
    area: '🖱️ Click en cristal para ver detalle · ESC para volver · Scroll para zoom',
    thought: '🖱️ ESC para volver al área · Scroll para zoom',
  };

  return (
    <div className="absolute top-3 right-3 z-10 opacity-40 hover:opacity-80 transition-opacity">
      <div className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-white/5 backdrop-blur-sm border border-white/10 text-[10px] text-white/50 select-none">
        <span>{hints[view]}</span>
      </div>
    </div>
  );
}

// ─── State Label ────────────────────────────────────────────────────
function StateLabel() {
  const state = useAvatarStore((s) => s.state);

  const labels: Record<string, { emoji: string; text: string }> = {
    neutral: { emoji: '😌', text: 'Tranquilo' },
    happy: { emoji: '😊', text: 'Contento' },
    sad: { emoji: '😢', text: 'Reflexivo' },
    excited: { emoji: '🤩', text: 'Emocionado' },
  };

  const label = labels[state] ?? labels.neutral;

  return (
    <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/40 backdrop-blur-md border border-white/10 text-xs text-white/70 select-none">
      <span>{label.emoji}</span>
      <span>{label.text}</span>
    </div>
  );
}

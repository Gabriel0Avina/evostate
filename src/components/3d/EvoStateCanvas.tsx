'use client';

import React, { Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import Avatar from './Avatar';
import Particles from './Particles';
import StarField from './StarField';
import DynamicLighting from './DynamicLighting';
import IslandField from './IslandField';
import CameraController from './CameraController';
import TransitionEffects from './TransitionEffects';
import PilotControls from './PilotControls';
import Loader from './Loader';
import { useAvatarStore } from '@/stores/useAvatarStore';
import { useNavigationStore } from '@/stores/useNavigationStore';
import { usePilotStore } from '@/stores/usePilotStore';
import { useThoughtDetailStore } from '@/stores/useThoughtDetailStore';
import { useAvatarBehavior } from '@/hooks/useAvatarBehavior';
import { VALLEY_ENABLED } from './valley/terrain';
import ValleyScene from './valley/ValleyScene';
import * as THREE from 'three';

// ─── Orbit Controls Wrapper (disabled during transitions/pilot) ─────
function NavigableOrbitControls() {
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

      {/* ─── Pilot Mode (dirigir al avatar con WASD) ─── */}
      <PilotControls />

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
        camera={{
          position: VALLEY_ENABLED ? [0, 9, 30] : [0, 3, 15],
          fov: 55,
          near: 0.1,
          far: 220,
        }}
        dpr={[1, 1.5]}
        gl={{
          antialias: true,
          alpha: false,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.0,
        }}
        shadows={false}
        style={{ background: VALLEY_ENABLED ? '#e8b288' : '#050810' }}
        onCreated={({ gl }) => {
          gl.setClearColor(new THREE.Color(VALLEY_ENABLED ? '#e8b288' : '#050810'), 1);
        }}
      >
        <Suspense fallback={null}>
          {VALLEY_ENABLED ? <ValleyScene /> : <Scene />}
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

      {/* Pilot mode HUD */}
      <PilotHUD />

      {/* Tarjeta de detalle de pensamiento (click en flor) */}
      <ThoughtDetailCard />
    </div>
  );
}

// ─── Thought Detail Card (panel al hacer click en una flor) ──────────
function ThoughtDetailCard() {
  const thought = useThoughtDetailStore((s) => s.thought);
  const areaName = useThoughtDetailStore((s) => s.areaName);
  const closeDetail = useThoughtDetailStore((s) => s.closeDetail);
  const view = useNavigationStore((s) => s.view);

  // Si el usuario navega fuera de la vista de pensamiento, cerrar
  React.useEffect(() => {
    if (view !== 'thought' && thought) closeDetail();
  }, [view, thought, closeDetail]);

  if (!thought) return null;

  const score = thought.sentimentScore ?? 0;
  const sentiment =
    score > 0.3
      ? { label: 'Positivo', color: '#ffd166', emoji: '☀️' }
      : score < -0.3
        ? { label: 'Reflexivo', color: '#b395f5', emoji: '🌙' }
        : { label: 'Neutral', color: '#7fc8f0', emoji: '☁️' };

  const date = new Date(thought.createdAt).toLocaleDateString('es-MX', {
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  });

  const discussWithEvo = () => {
    // Abrir el chat y precargar el pensamiento como tema de conversación
    window.dispatchEvent(new CustomEvent('evo-avatar-click'));
    setTimeout(() => {
      window.dispatchEvent(
        new CustomEvent('evo-discuss-thought', { detail: thought.content })
      );
    }, 350);
  };

  return (
    <div className="absolute right-4 top-1/2 -translate-y-1/2 z-20 w-[320px] max-w-[calc(100vw-2rem)]">
      <div className="rounded-2xl bg-[#0b1020]/70 backdrop-blur-xl border border-white/10 shadow-2xl shadow-black/40 overflow-hidden">
        {/* Header con color del sentimiento */}
        <div
          className="flex items-center justify-between px-4 py-2.5 border-b border-white/[0.07]"
          style={{ background: `linear-gradient(90deg, ${sentiment.color}22, transparent)` }}
        >
          <div className="flex items-center gap-2">
            <span className="text-base">{sentiment.emoji}</span>
            <div>
              <p className="text-xs font-semibold text-white/90 leading-tight">
                {sentiment.label}
              </p>
              {areaName && (
                <p className="text-[10px] text-white/50 leading-tight">en {areaName}</p>
              )}
            </div>
          </div>
          <button
            onClick={closeDetail}
            className="flex items-center justify-center h-6 w-6 rounded-lg text-white/50 hover:text-white hover:bg-white/10 transition-colors text-sm"
            aria-label="Cerrar detalle"
          >
            ✕
          </button>
        </div>

        {/* Contenido del pensamiento */}
        <div className="px-4 py-3">
          <p className="text-sm text-white/90 leading-relaxed whitespace-pre-wrap break-words">
            {thought.content}
          </p>
          <p className="mt-2 text-[10px] text-white/40 select-none">{date}</p>
        </div>

        {/* Acciones */}
        <div className="px-3 pb-3">
          <button
            onClick={discussWithEvo}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-violet-500/25 hover:bg-violet-500/40 border border-violet-400/30 text-xs font-medium text-white/90 transition-colors"
          >
            💬 Reflexionar sobre esto con Evo
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Pilot HUD (botón de entrada + guía de controles) ───────────────
function PilotHUD() {
  const isPiloting = usePilotStore((s) => s.isPiloting);
  const togglePilot = usePilotStore((s) => s.togglePilot);
  const mode = usePilotStore((s) => s.mode);
  const isTransitioning = useNavigationStore((s) => s.isTransitioning);

  if (isTransitioning) return null;

  if (!isPiloting) {
    return (
      <button
        onClick={togglePilot}
        className="absolute bottom-3 right-3 z-10 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-violet-500/20 hover:bg-violet-500/40 backdrop-blur-md border border-violet-400/30 text-xs text-white/80 transition-colors select-none"
      >
        <span>🕹️</span>
        <span>Volar con Evo</span>
        <kbd className="ml-1 px-1 py-0.5 rounded bg-white/10 text-[9px]">V</kbd>
      </button>
    );
  }

  return (
    <div className="absolute bottom-3 right-3 z-10 flex flex-col items-end gap-1.5">
      <div className="px-3 py-2 rounded-lg bg-black/50 backdrop-blur-md border border-violet-400/30 text-[10px] text-white/70 select-none leading-relaxed">
        <p className="text-violet-300 font-semibold mb-1">
          🕹️ Modo piloto · {mode === 'walk' ? '🚶 caminando' : '🪽 volando'}
        </p>
        <p><kbd className="px-1 rounded bg-white/10">WASD</kbd> / flechas — moverte</p>
        {mode === 'walk' ? (
          <p><kbd className="px-1 rounded bg-white/10">Espacio</kbd> — saltar</p>
        ) : (
          <p><kbd className="px-1 rounded bg-white/10">Espacio</kbd> subir · <kbd className="px-1 rounded bg-white/10">Shift</kbd> bajar</p>
        )}
        <p><kbd className="px-1 rounded bg-white/10">C</kbd> — {mode === 'walk' ? 'volar' : 'caminar'}</p>
        <p>🖱️ Arrastra — girar la cámara</p>
        <p><kbd className="px-1 rounded bg-white/10">V</kbd> o <kbd className="px-1 rounded bg-white/10">ESC</kbd> — soltar a Evo</p>
      </div>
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
  const isPiloting = usePilotStore((s) => s.isPiloting);

  if (isTransitioning || isPiloting) return null;

  const hints: Record<string, string> = VALLEY_ENABLED
    ? {
        overview: '🖱️ Arrastra para mirar · Click en un jardín para entrar · V para volar con Evo',
        area: '🖱️ Click en una flor para ver el pensamiento · ESC para volver',
        thought: '🖱️ ESC para volver al jardín',
      }
    : {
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

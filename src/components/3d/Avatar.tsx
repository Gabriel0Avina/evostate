'use client';

import React, { useRef, useMemo, useCallback } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import type { AvatarState } from '@/lib/constants';
import { AVATAR_STATES } from '@/lib/constants';
import { useAvatarStore, type AvatarExpression } from '@/stores/useAvatarStore';
import { usePilotStore, pilotRuntime } from '@/stores/usePilotStore';
import { VALLEY_ENABLED, terrainHeight } from './valley/terrain';
import AvatarSpeechBubble from './AvatarSpeechBubble';

// ─── helpers ────────────────────────────────────────────────────────
function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}
function lerpColor(colorObj: THREE.Color, target: string, t: number) {
  const tgt = new THREE.Color(target);
  colorObj.r = lerp(colorObj.r, tgt.r, t);
  colorObj.g = lerp(colorObj.g, tgt.g, t);
  colorObj.b = lerp(colorObj.b, tgt.b, t);
}
function easeInOut(t: number) {
  return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
}

// ─── types ──────────────────────────────────────────────────────────
interface AvatarProps {
  state: AvatarState;
  isUserTyping?: boolean;
  justReceivedMessage?: boolean;
}

// ─── facial config per expression ───────────────────────────────────
const FACE_CONFIG: Record<AvatarExpression, {
  eyeScaleY: number;
  mouthScaleX: number;
  mouthScaleY: number;
  mouthPosY: number;
  browRotation: number;
  browPosY: number;
}> = {
  neutral:      { eyeScaleY: 1,    mouthScaleX: 0.35, mouthScaleY: 0.06, mouthPosY: -0.28, browRotation: 0,     browPosY: 0.22 },
  happy:        { eyeScaleY: 0.7,  mouthScaleX: 0.45, mouthScaleY: 0.15, mouthPosY: -0.32, browRotation: -0.15, browPosY: 0.26 },
  sad:          { eyeScaleY: 0.85, mouthScaleX: 0.3,  mouthScaleY: 0.08, mouthPosY: -0.22, browRotation: 0.25,  browPosY: 0.18 },
  excited:      { eyeScaleY: 1.25, mouthScaleX: 0.5,  mouthScaleY: 0.22, mouthPosY: -0.3,  browRotation: -0.2,  browPosY: 0.3  },
  curious:      { eyeScaleY: 1.3,  mouthScaleX: 0.25, mouthScaleY: 0.1,  mouthPosY: -0.25, browRotation: -0.25, browPosY: 0.3  },
  proud:        { eyeScaleY: 0.6,  mouthScaleX: 0.5,  mouthScaleY: 0.18, mouthPosY: -0.32, browRotation: -0.1,  browPosY: 0.24 },
  thoughtful:   { eyeScaleY: 0.9,  mouthScaleX: 0.2,  mouthScaleY: 0.05, mouthPosY: -0.26, browRotation: 0.15,  browPosY: 0.25 },
  encouraging:  { eyeScaleY: 1.1,  mouthScaleX: 0.45, mouthScaleY: 0.14, mouthPosY: -0.3,  browRotation: -0.12, browPosY: 0.27 },
  greeting:     { eyeScaleY: 1.2,  mouthScaleX: 0.5,  mouthScaleY: 0.2,  mouthPosY: -0.32, browRotation: -0.2,  browPosY: 0.3  },
};

// Also map legacy AvatarState to expression for backward compatibility
const STATE_TO_EXPRESSION: Record<AvatarState, AvatarExpression> = {
  neutral: 'neutral',
  happy: 'happy',
  sad: 'sad',
  excited: 'excited',
};

// ─── Position offsets per context ─────────────────────────────────────
const CONTEXT_OFFSETS: Record<string, [number, number, number]> = {
  overview:         [-3, -1, -5],
  navigating:       [-2, 0, -4],
  area_ideas:       [-2.5, -0.5, -4],
  area_proyectos:   [-2.5, -0.5, -4],
  area_relaciones:  [-2.5, -0.5, -4],
  area_objetivos:   [-2.5, -0.5, -4],
  area_generic:     [-2.5, -0.5, -4],
  viewing_thought:  [-1.5, 0, -3],
  idle:             [-3, -1, -5],
};

// ─── Aura colors per context ──────────────────────────────────────────
const CONTEXT_AURA_COLORS: Record<string, string> = {
  overview:         '#60a5fa',
  navigating:       '#f59e0b',
  area_ideas:       '#a78bfa',
  area_proyectos:   '#34d399',
  area_relaciones:  '#fb7185',
  area_objetivos:   '#fbbf24',
  area_generic:     '#60a5fa',
  viewing_thought:  '#c084fc',
  idle:             '#94a3b8',
};

// ─── Trail Particle System ────────────────────────────────────────────
const TRAIL_COUNT = 20;

const AvatarTrail = React.memo(function AvatarTrail({ isFlying, color }: { isFlying: boolean; color: string }) {
  const meshRef = useRef<THREE.InstancedMesh>(null!);
  const trailData = useRef<{ positions: Float32Array; opacities: Float32Array; ages: Float32Array }>({
    positions: new Float32Array(TRAIL_COUNT * 3),
    opacities: new Float32Array(TRAIL_COUNT),
    ages: new Float32Array(TRAIL_COUNT),
  });
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const colorObj = useMemo(() => new THREE.Color(color), [color]);

  useFrame((_, delta) => {
    if (!meshRef.current) return;
    const d = trailData.current;

    for (let i = 0; i < TRAIL_COUNT; i++) {
      d.ages[i] += delta * 2;
      d.opacities[i] = isFlying ? Math.max(0, 1 - d.ages[i] / 1.5) * 0.6 : Math.max(0, d.opacities[i] - delta * 3);

      const scale = d.opacities[i] * 0.15;
      dummy.position.set(d.positions[i * 3], d.positions[i * 3 + 1], d.positions[i * 3 + 2]);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);
    }

    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, TRAIL_COUNT]} frustumCulled={false}>
      <sphereGeometry args={[1, 8, 8]} />
      <meshBasicMaterial color={colorObj} transparent opacity={0.5} depthWrite={false} />
    </instancedMesh>
  );
});

// ─── Context Sparkles (area-specific particles) ──────────────────────
const SPARKLE_COUNT = 12;

const ContextSparkles = React.memo(function ContextSparkles({ context }: { context: string }) {
  const meshRef = useRef<THREE.InstancedMesh>(null!);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const particleData = useMemo(() => {
    const data = [];
    for (let i = 0; i < SPARKLE_COUNT; i++) {
      data.push({
        angle: (i / SPARKLE_COUNT) * Math.PI * 2,
        radius: 0.9 + Math.random() * 0.5,
        speed: 0.5 + Math.random() * 0.8,
        yOffset: (Math.random() - 0.5) * 0.8,
        phase: Math.random() * Math.PI * 2,
        size: 0.03 + Math.random() * 0.04,
      });
    }
    return data;
  }, []);

  const color = useMemo(() => new THREE.Color(CONTEXT_AURA_COLORS[context] || '#60a5fa'), [context]);

  useFrame(({ clock }) => {
    if (!meshRef.current) return;
    const t = clock.elapsedTime;

    particleData.forEach((p, i) => {
      const angle = p.angle + t * p.speed;
      const pulse = 1 + Math.sin(t * 3 + p.phase) * 0.3;
      dummy.position.set(
        Math.cos(angle) * p.radius,
        p.yOffset + Math.sin(t * 2 + p.phase) * 0.15,
        Math.sin(angle) * p.radius
      );
      dummy.scale.setScalar(p.size * pulse);
      dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);
    });

    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, SPARKLE_COUNT]} frustumCulled={false}>
      <sphereGeometry args={[1, 6, 6]} />
      <meshBasicMaterial color={color} transparent opacity={0.7} depthWrite={false} />
    </instancedMesh>
  );
});

// ─── Hover Tooltip ───────────────────────────────────────────────────
function AvatarTooltip({ visible }: { visible: boolean }) {
  if (!visible) return null;
  return (
    <Html center position={[0, -1.1, 0]} style={{ pointerEvents: 'none' }}>
      <div
        style={{
          background: 'rgba(15, 20, 40, 0.8)',
          backdropFilter: 'blur(8px)',
          border: '1px solid rgba(139, 92, 246, 0.3)',
          borderRadius: '8px',
          padding: '4px 10px',
          color: 'rgba(255, 255, 255, 0.8)',
          fontSize: '10px',
          fontFamily: 'system-ui, sans-serif',
          whiteSpace: 'nowrap',
          transition: 'opacity 0.3s ease',
          opacity: visible ? 1 : 0,
        }}
      >
        💬 Habla con Evo
      </div>
    </Html>
  );
}

// ─── Avatar Component ───────────────────────────────────────────────
const Avatar = React.memo(function Avatar({ state, isUserTyping = false, justReceivedMessage = false }: AvatarProps) {
  const { camera } = useThree();

  // Store state
  const expression = useAvatarStore((s) => s.expression);
  const avatarContext = useAvatarStore((s) => s.context);
  const isFlyingStore = useAvatarStore((s) => s.isFlying);
  const isPiloting = usePilotStore((s) => s.isPiloting);
  const pilotMode = usePilotStore((s) => s.mode);
  // Pilotar volando activa estela, brillo y nado; caminando no
  const isFlying = isFlyingStore || (isPiloting && pilotMode === 'fly');
  const isHovered = useAvatarStore((s) => s.isHovered);
  const setHovered = useAvatarStore((s) => s.setHovered);
  const recordInteraction = useAvatarStore((s) => s.recordInteraction);

  // refs for all meshes
  const groupRef = useRef<THREE.Group>(null!);
  const bodyRef = useRef<THREE.Mesh>(null!);
  const headRef = useRef<THREE.Group>(null!);
  const leftEyeRef = useRef<THREE.Mesh>(null!);
  const rightEyeRef = useRef<THREE.Mesh>(null!);
  const leftPupilRef = useRef<THREE.Mesh>(null!);
  const rightPupilRef = useRef<THREE.Mesh>(null!);
  const mouthRef = useRef<THREE.Mesh>(null!);
  const leftBrowRef = useRef<THREE.Mesh>(null!);
  const rightBrowRef = useRef<THREE.Mesh>(null!);
  const bodyMatRef = useRef<THREE.MeshStandardMaterial>(null!);
  const glowRef = useRef<THREE.Mesh>(null!);

  // Right arm ref for gestures
  const rightArmRef = useRef<THREE.Group>(null!);
  const leftArmRef = useRef<THREE.Group>(null!);

  // Target world position (camera-relative)
  const targetWorldPos = useRef(new THREE.Vector3());
  const currentWorldPos = useRef(new THREE.Vector3());
  const initialized = useRef(false);

  // Blob shadow (solo en el valle)
  const shadowRef = useRef<THREE.Mesh>(null!);

  // Use expression for face config (fallback to state-based)
  const activeExpression: AvatarExpression = expression || STATE_TO_EXPRESSION[state] || 'neutral';

  // animation state refs
  const animState = useRef({
    blinkTimer: Math.random() * 3 + 2,
    isBlinking: false,
    blinkProgress: 0,
    breathPhase: 0,
    headTimer: Math.random() * 8 + 5,
    headTargetY: 0,
    headCurrentY: 0,
    headTargetX: 0,
    headCurrentX: 0,
    bounceTime: 0,
    isBouncing: false,
    // face lerp targets
    targetEyeScaleY: 1,
    currentEyeScaleY: 1,
    targetMouthScaleX: 0.35,
    currentMouthScaleX: 0.35,
    targetMouthScaleY: 0.06,
    currentMouthScaleY: 0.06,
    targetMouthPosY: -0.28,
    currentMouthPosY: -0.28,
    targetBrowRot: 0,
    currentBrowRot: 0,
    targetBrowPosY: 0.22,
    currentBrowPosY: 0.22,
    // cursor
    mouseX: 0,
    mouseY: 0,
    // color
    currentColor: new THREE.Color(AVATAR_STATES.neutral),
    currentAuraColor: new THREE.Color('#60a5fa'),
    // arm gestures
    rightArmTarget: 0,
    rightArmCurrent: 0,
    leftArmTarget: 0,
    leftArmCurrent: 0,
    // swimming motion (during navigation)
    swimPhase: 0,
    // micro-expression timer
    microTimer: 5 + Math.random() * 5,
    microActive: false,
    microDuration: 0,
    // greeting wave
    wavePhase: 0,
    isWaving: false,
    // hover scale
    hoverScale: 1,
    // bamboleo al caminar (modo piloto en tierra)
    walkBobPhase: 0,
  });

  // mouse tracking
  const onPointerMove = useCallback((e: { clientX: number; clientY: number }) => {
    if (typeof window === 'undefined') return;
    animState.current.mouseX = ((e.clientX / window.innerWidth) - 0.5) * 2;
    animState.current.mouseY = -((e.clientY / window.innerHeight) - 0.5) * 2;
  }, []);

  React.useEffect(() => {
    window.addEventListener('mousemove', onPointerMove);
    return () => window.removeEventListener('mousemove', onPointerMove);
  }, [onPointerMove]);

  // trigger bounce on message
  React.useEffect(() => {
    if (justReceivedMessage) {
      animState.current.isBouncing = true;
      animState.current.bounceTime = 0;
    }
  }, [justReceivedMessage]);

  // update face targets when expression changes
  React.useEffect(() => {
    const cfg = FACE_CONFIG[activeExpression] || FACE_CONFIG.neutral;
    const a = animState.current;
    a.targetEyeScaleY = cfg.eyeScaleY;
    a.targetMouthScaleX = cfg.mouthScaleX;
    a.targetMouthScaleY = cfg.mouthScaleY;
    a.targetMouthPosY = cfg.mouthPosY;
    a.targetBrowRot = cfg.browRotation;
    a.targetBrowPosY = cfg.browPosY;
  }, [activeExpression]);

  // Arm gestures per context
  React.useEffect(() => {
    const a = animState.current;
    switch (avatarContext) {
      case 'area_ideas':
      case 'area_generic':
        a.rightArmTarget = -0.8; // presentation gesture
        a.leftArmTarget = 0;
        break;
      case 'area_proyectos':
        a.rightArmTarget = -1.2; // fist up
        a.leftArmTarget = 0;
        break;
      case 'area_relaciones':
        a.rightArmTarget = -0.5;
        a.leftArmTarget = -0.5; // open arms
        break;
      case 'area_objetivos':
        a.rightArmTarget = -1.5; // fist raised high
        a.leftArmTarget = 0;
        break;
      case 'viewing_thought':
        a.rightArmTarget = -0.3; // chin gesture
        a.leftArmTarget = 0.2;
        break;
      default:
        a.rightArmTarget = 0;
        a.leftArmTarget = 0;
        break;
    }
  }, [avatarContext]);

  // Trigger wave on hover
  React.useEffect(() => {
    if (isHovered && !animState.current.isWaving) {
      animState.current.isWaving = true;
      animState.current.wavePhase = 0;
    }
  }, [isHovered]);

  // Click handler - open chat
  const handleClick = useCallback(() => {
    recordInteraction();
    // Dispatch custom event to open chat
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('evo-avatar-click'));
    }
  }, [recordInteraction]);

  const handlePointerEnter = useCallback(() => {
    setHovered(true);
    document.body.style.cursor = 'pointer';
  }, [setHovered]);

  const handlePointerLeave = useCallback(() => {
    setHovered(false);
    document.body.style.cursor = 'auto';
  }, [setHovered]);

  // ─── ANIMATION LOOP ──────────────────────────────────────────────
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const a = animState.current;
    const lerpSpeed = 4 * dt;

    // ═══ POSITION ═══
    if (isPiloting && pilotRuntime.initialized) {
      // ─── MODO PILOTO: el usuario dirige al avatar ───
      currentWorldPos.current.copy(pilotRuntime.position);
      initialized.current = true;

      if (groupRef.current) {
        groupRef.current.position.copy(currentWorldPos.current);

        // Bamboleo de pasos al caminar
        if (pilotMode === 'walk') {
          const hSpeed = Math.hypot(pilotRuntime.velocity.x, pilotRuntime.velocity.z);
          a.walkBobPhase += dt * (4 + hSpeed * 2.2);
          groupRef.current.position.y +=
            Math.abs(Math.sin(a.walkBobPhase)) * Math.min(0.09, hSpeed * 0.03);
        }

        // Mirar hacia la dirección de movimiento
        const fwd = new THREE.Vector3(
          Math.sin(pilotRuntime.heading),
          0,
          Math.cos(pilotRuntime.heading)
        );
        const lookTarget = new THREE.Vector3().copy(currentWorldPos.current).add(fwd);
        groupRef.current.lookAt(lookTarget);
        // Inclinación lateral al girar (banking)
        groupRef.current.rotation.z += pilotRuntime.bank;
      }
    } else {
      // ─── MODO COMPAÑERO: sigue a la cámara ───
      const offset = CONTEXT_OFFSETS[avatarContext] || CONTEXT_OFFSETS.overview;
      // Calculate target position relative to camera
      const camDir = new THREE.Vector3();
      camera.getWorldDirection(camDir);
      const camRight = new THREE.Vector3();
      camRight.crossVectors(camDir, camera.up).normalize();
      const camUp = new THREE.Vector3().copy(camera.up);

      targetWorldPos.current.copy(camera.position)
        .add(camDir.multiplyScalar(offset[2]))
        .add(camRight.multiplyScalar(offset[0]))
        .add(camUp.multiplyScalar(offset[1]));

      // Initialize position on first frame
      if (!initialized.current) {
        currentWorldPos.current.copy(targetWorldPos.current);
        initialized.current = true;
      }

      // Smooth interpolation to target (faster when flying)
      const posLerp = isFlying ? 3 * dt : 1.8 * dt;
      currentWorldPos.current.lerp(targetWorldPos.current, posLerp);

      // En el valle, Evo no se hunde en el terreno
      if (VALLEY_ENABLED) {
        const minY =
          terrainHeight(currentWorldPos.current.x, currentWorldPos.current.z) + 0.75;
        if (currentWorldPos.current.y < minY) currentWorldPos.current.y = minY;
      }

      if (groupRef.current) {
        groupRef.current.position.copy(currentWorldPos.current);
        // Face toward camera direction
        const lookTarget = new THREE.Vector3().copy(currentWorldPos.current).add(
          new THREE.Vector3().copy(camera.position).sub(currentWorldPos.current).normalize()
        );
        groupRef.current.lookAt(lookTarget);
      }
    }

    // ═══ BREATHING ═══
    a.breathPhase += dt * 2.1;
    const breathScale = 1 + Math.sin(a.breathPhase) * 0.018;
    if (bodyRef.current) {
      const hs = lerp(a.hoverScale, isHovered ? 1.12 : 1, 5 * dt);
      a.hoverScale = hs;
      bodyRef.current.scale.set(breathScale * hs, breathScale * hs, breathScale * hs);
    }

    // ═══ BLINKING ═══
    a.blinkTimer -= dt;
    if (a.blinkTimer <= 0 && !a.isBlinking) {
      a.isBlinking = true;
      a.blinkProgress = 0;
    }
    if (a.isBlinking) {
      a.blinkProgress += dt * 8;
      let blinkY: number;
      if (a.blinkProgress < 0.5) {
        blinkY = lerp(a.targetEyeScaleY, 0.05, easeInOut(a.blinkProgress * 2));
      } else if (a.blinkProgress < 1) {
        blinkY = lerp(0.05, a.targetEyeScaleY, easeInOut((a.blinkProgress - 0.5) * 2));
      } else {
        blinkY = a.targetEyeScaleY;
        a.isBlinking = false;
        a.blinkTimer = 2.5 + Math.random() * 3;
      }
      if (leftEyeRef.current) leftEyeRef.current.scale.y = blinkY;
      if (rightEyeRef.current) rightEyeRef.current.scale.y = blinkY;
    } else {
      a.currentEyeScaleY = lerp(a.currentEyeScaleY, a.targetEyeScaleY, lerpSpeed);
      if (leftEyeRef.current) leftEyeRef.current.scale.y = a.currentEyeScaleY;
      if (rightEyeRef.current) rightEyeRef.current.scale.y = a.currentEyeScaleY;
    }

    // ═══ HEAD IDLE ROTATION ═══
    a.headTimer -= dt;
    if (a.headTimer <= 0) {
      a.headTargetY = (Math.random() - 0.5) * 0.15;
      a.headTimer = 6 + Math.random() * 5;
    }
    a.headCurrentY = lerp(a.headCurrentY, a.headTargetY, 1.5 * dt);

    // ═══ LOOK DOWN WHEN USER TYPING ═══
    a.headTargetX = isUserTyping ? 0.2 : 0;
    a.headCurrentX = lerp(a.headCurrentX, a.headTargetX, 3 * dt);

    if (headRef.current) {
      headRef.current.rotation.y = a.headCurrentY;
      headRef.current.rotation.x = a.headCurrentX;
    }

    // ═══ BOUNCE ON MESSAGE ═══
    if (a.isBouncing) {
      a.bounceTime += dt * 6;
      const bounceY = Math.sin(a.bounceTime * Math.PI) * 0.15 * Math.exp(-a.bounceTime * 1.5);
      if (groupRef.current) {
        groupRef.current.position.y += bounceY;
      }
      if (a.bounceTime > 2) {
        a.isBouncing = false;
      }
    }

    // ═══ SWIMMING MOTION (during navigation) ═══
    if (isFlying) {
      a.swimPhase += dt * 4;
      const swimX = Math.sin(a.swimPhase) * 0.1;
      const swimY = Math.cos(a.swimPhase * 0.7) * 0.05;
      if (groupRef.current) {
        groupRef.current.position.x += swimX * dt;
        groupRef.current.position.y += swimY * dt;
        // Slight tilt during flight (+ banking del modo piloto)
        groupRef.current.rotation.z =
          Math.sin(a.swimPhase * 0.5) * 0.1 + (isPiloting ? pilotRuntime.bank : 0);
      }
    }

    // ═══ MOUTH LERP ═══
    a.currentMouthScaleX = lerp(a.currentMouthScaleX, a.targetMouthScaleX, lerpSpeed);
    a.currentMouthScaleY = lerp(a.currentMouthScaleY, a.targetMouthScaleY, lerpSpeed);
    a.currentMouthPosY = lerp(a.currentMouthPosY, a.targetMouthPosY, lerpSpeed);
    if (mouthRef.current) {
      mouthRef.current.scale.set(a.currentMouthScaleX, a.currentMouthScaleY, 1);
      mouthRef.current.position.y = a.currentMouthPosY;
    }

    // ═══ BROWS LERP ═══
    a.currentBrowRot = lerp(a.currentBrowRot, a.targetBrowRot, lerpSpeed);
    a.currentBrowPosY = lerp(a.currentBrowPosY, a.targetBrowPosY, lerpSpeed);
    if (leftBrowRef.current) {
      leftBrowRef.current.rotation.z = a.currentBrowRot;
      leftBrowRef.current.position.y = a.currentBrowPosY;
    }
    if (rightBrowRef.current) {
      rightBrowRef.current.rotation.z = -a.currentBrowRot;
      rightBrowRef.current.position.y = a.currentBrowPosY;
    }

    // ═══ PUPIL FOLLOW CURSOR ═══
    const pupilOffsetX = a.mouseX * 0.03;
    const pupilOffsetY = a.mouseY * 0.02;
    if (leftPupilRef.current) {
      leftPupilRef.current.position.x = -0.18 + pupilOffsetX;
      leftPupilRef.current.position.y = 0.08 + pupilOffsetY;
    }
    if (rightPupilRef.current) {
      rightPupilRef.current.position.x = 0.18 + pupilOffsetX;
      rightPupilRef.current.position.y = 0.08 + pupilOffsetY;
    }

    // ═══ COLOR TRANSITION (body) ═══
    const targetColor = AVATAR_STATES[state];
    lerpColor(a.currentColor, targetColor, lerpSpeed);
    if (bodyMatRef.current) {
      bodyMatRef.current.color.copy(a.currentColor);
      bodyMatRef.current.emissive.copy(a.currentColor).multiplyScalar(0.15);
    }

    // ═══ AURA COLOR (context-based) ═══
    const auraTarget = CONTEXT_AURA_COLORS[avatarContext] || '#60a5fa';
    lerpColor(a.currentAuraColor, auraTarget, lerpSpeed * 0.5);

    // ═══ GLOW PULSE ═══
    if (glowRef.current) {
      const glowMat = glowRef.current.material as THREE.MeshBasicMaterial;
      const glowPulse = 0.12 + Math.sin(a.breathPhase * 1.3) * 0.06;
      glowMat.opacity = isFlying ? glowPulse * 1.5 : glowPulse;
      glowMat.color.copy(a.currentAuraColor);
    }

    // ═══ ARM GESTURES ═══
    a.rightArmCurrent = lerp(a.rightArmCurrent, a.rightArmTarget, 2 * dt);
    a.leftArmCurrent = lerp(a.leftArmCurrent, a.leftArmTarget, 2 * dt);

    // Wave animation
    if (a.isWaving) {
      a.wavePhase += dt * 8;
      const waveAngle = Math.sin(a.wavePhase) * 0.3 - 1.2;
      if (rightArmRef.current) rightArmRef.current.rotation.z = waveAngle;
      if (a.wavePhase > Math.PI * 4) {
        a.isWaving = false;
      }
    } else {
      // Swimming arms during flight
      if (isFlying) {
        const swimArm = Math.sin(a.swimPhase) * 0.4;
        if (rightArmRef.current) rightArmRef.current.rotation.z = -0.5 + swimArm;
        if (leftArmRef.current) leftArmRef.current.rotation.z = 0.5 - swimArm;
      } else {
        if (rightArmRef.current) rightArmRef.current.rotation.z = a.rightArmCurrent;
        if (leftArmRef.current) leftArmRef.current.rotation.z = a.leftArmCurrent;
      }
    }

    // ═══ BLOB SHADOW (valle) ═══
    if (VALLEY_ENABLED && shadowRef.current && groupRef.current) {
      const gx = groupRef.current.position.x;
      const gz = groupRef.current.position.z;
      const groundY = terrainHeight(gx, gz);
      const heightAbove = Math.max(0, groupRef.current.position.y - groundY);
      shadowRef.current.position.set(gx, groundY + 0.06, gz);
      const shadowMat = shadowRef.current.material as THREE.MeshBasicMaterial;
      shadowMat.opacity = Math.max(0.04, 0.3 - heightAbove * 0.022);
      shadowRef.current.scale.setScalar(1 + heightAbove * 0.05);
    }

    // ═══ MICRO-EXPRESSIONS ═══
    a.microTimer -= dt;
    if (a.microTimer <= 0 && !a.microActive) {
      a.microActive = true;
      a.microDuration = 0;
      // Small random twitch
      const micro = (Math.random() - 0.5) * 0.15;
      a.targetBrowRot += micro;
    }
    if (a.microActive) {
      a.microDuration += dt;
      if (a.microDuration > 0.3) {
        a.microActive = false;
        a.microTimer = 5 + Math.random() * 5;
        // Reset to expression default
        const cfg = FACE_CONFIG[activeExpression] || FACE_CONFIG.neutral;
        a.targetBrowRot = cfg.browRotation;
      }
    }
  });

  // ─── geometries (memoized) ────────────────────────────────────────
  const eyeGeo = useMemo(() => new THREE.SphereGeometry(0.09, 16, 16), []);
  const pupilGeo = useMemo(() => new THREE.SphereGeometry(0.045, 12, 12), []);
  const browGeo = useMemo(() => new THREE.BoxGeometry(0.14, 0.025, 0.02), []);
  const armGeo = useMemo(() => new THREE.CapsuleGeometry(0.06, 0.25, 4, 8), []);

  return (
    <>
      {VALLEY_ENABLED && (
        <mesh ref={shadowRef} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.8, 20]} />
          <meshBasicMaterial color="#1a2410" transparent opacity={0.25} depthWrite={false} />
        </mesh>
      )}
    <group ref={groupRef}>
      {/* ─── Interactive hitbox ─── */}
      <mesh
        visible={false}
        onClick={handleClick}
        onPointerEnter={handlePointerEnter}
        onPointerLeave={handlePointerLeave}
      >
        <sphereGeometry args={[1.2, 8, 8]} />
        <meshBasicMaterial transparent opacity={0} />
      </mesh>

      {/* ─── BODY (sphere) ─── */}
      <mesh ref={bodyRef} castShadow>
        <sphereGeometry args={[0.7, 64, 64]} />
        <meshStandardMaterial
          ref={bodyMatRef}
          color={AVATAR_STATES[state]}
          emissive={AVATAR_STATES[state]}
          emissiveIntensity={0.15}
          roughness={0.3}
          metalness={0.1}
        />
      </mesh>

      {/* ─── GLOW aura (context-colored) ─── */}
      <mesh ref={glowRef} scale={1.15}>
        <sphereGeometry args={[0.7, 32, 32]} />
        <meshBasicMaterial
          color={CONTEXT_AURA_COLORS[avatarContext] || '#60a5fa'}
          transparent
          opacity={0.12}
          depthWrite={false}
        />
      </mesh>

      {/* ─── RIGHT ARM ─── */}
      <group ref={rightArmRef} position={[-0.65, -0.15, 0]}>
        <mesh position={[0, -0.15, 0]}>
          <primitive object={armGeo} />
          <meshStandardMaterial
            color={AVATAR_STATES[state]}
            emissive={AVATAR_STATES[state]}
            emissiveIntensity={0.1}
            roughness={0.3}
          />
        </mesh>
      </group>

      {/* ─── LEFT ARM ─── */}
      <group ref={leftArmRef} position={[0.65, -0.15, 0]}>
        <mesh position={[0, -0.15, 0]}>
          <primitive object={armGeo} />
          <meshStandardMaterial
            color={AVATAR_STATES[state]}
            emissive={AVATAR_STATES[state]}
            emissiveIntensity={0.1}
            roughness={0.3}
          />
        </mesh>
      </group>

      {/* ─── HEAD GROUP (for rotation) ─── */}
      <group ref={headRef}>
        {/* Left eye */}
        <mesh ref={leftEyeRef} position={[-0.18, 0.08, 0.62]}>
          <primitive object={eyeGeo} />
          <meshStandardMaterial color="#ffffff" roughness={0.2} />
        </mesh>
        <mesh ref={leftPupilRef} position={[-0.18, 0.08, 0.7]}>
          <primitive object={pupilGeo} />
          <meshStandardMaterial color="#1a1a2e" roughness={0.1} />
        </mesh>

        {/* Right eye */}
        <mesh ref={rightEyeRef} position={[0.18, 0.08, 0.62]}>
          <primitive object={eyeGeo} />
          <meshStandardMaterial color="#ffffff" roughness={0.2} />
        </mesh>
        <mesh ref={rightPupilRef} position={[0.18, 0.08, 0.7]}>
          <primitive object={pupilGeo} />
          <meshStandardMaterial color="#1a1a2e" roughness={0.1} />
        </mesh>

        {/* Left brow */}
        <mesh ref={leftBrowRef} position={[-0.18, 0.22, 0.63]}>
          <primitive object={browGeo} />
          <meshStandardMaterial color="#2a2a4a" roughness={0.5} />
        </mesh>
        {/* Right brow */}
        <mesh ref={rightBrowRef} position={[0.18, 0.22, 0.63]}>
          <primitive object={browGeo} />
          <meshStandardMaterial color="#2a2a4a" roughness={0.5} />
        </mesh>

        {/* Mouth */}
        <mesh ref={mouthRef} position={[0, -0.28, 0.65]}>
          <planeGeometry args={[1, 1]} />
          <meshStandardMaterial
            color="#2a2a4a"
            roughness={0.4}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>

      {/* ─── Context Sparkles ─── */}
      <ContextSparkles context={avatarContext} />

      {/* ─── Speech Bubble ─── */}
      <AvatarSpeechBubble />

      {/* ─── Hover Tooltip ─── */}
      <AvatarTooltip visible={isHovered} />

      {/* ─── Trail particles (rendered at world level) ─── */}
      <AvatarTrail isFlying={isFlying} color={CONTEXT_AURA_COLORS[avatarContext] || '#60a5fa'} />
    </group>
    </>
  );
});

export default Avatar;

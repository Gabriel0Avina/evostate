'use client';

import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { usePilotStore, pilotRuntime } from '@/stores/usePilotStore';
import { useNavigationStore } from '@/stores/useNavigationStore';
import { VALLEY_ENABLED, terrainHeight, VALLEY_RADIUS } from './valley/terrain';

// ─── Tuning ──────────────────────────────────────────────────────────
const MAX_SPEED = 9;
const WALK_MAX_SPEED = 5.5;
const ACCEL = 24;
const DAMPING_IDLE = 4.0; // frena rápido al soltar teclas
const DAMPING_MOVING = 1.2;
const GRAVITY = 22;
const JUMP_VELOCITY = 7.5;
const WORLD_RADIUS = VALLEY_ENABLED ? VALLEY_RADIUS - 4 : 35;
const MIN_Y = -8;
const MAX_Y = VALLEY_ENABLED ? 28 : 18;

/** Altura mínima permitida en un punto (en el valle: el suelo) */
function floorAt(x: number, z: number): number {
  return VALLEY_ENABLED ? terrainHeight(x, z) + 0.85 : MIN_Y;
}
const CAM_DISTANCE = 7;
const CAM_PITCH_DEFAULT = 0.42; // radianes sobre el horizonte
const CAM_PITCH_MIN = 0.06;
const CAM_PITCH_MAX = 1.15;
const DRAG_SENSITIVITY_X = 0.006;
const DRAG_SENSITIVITY_Y = 0.004;

type ControlsLike = { target: THREE.Vector3; update: () => void } | null;

function isTypingTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el) return false;
  return el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable;
}

export default function PilotControls() {
  const { camera } = useThree();
  const controls = useThree((s) => s.controls) as unknown as ControlsLike;
  const isPiloting = usePilotStore((s) => s.isPiloting);

  const keys = useRef<Record<string, boolean>>({});

  // Cámara orbitable: yaw/pitch propios, modificados con click + arrastre
  const camYaw = useRef(0);
  const camPitch = useRef(CAM_PITCH_DEFAULT);
  const drag = useRef({ active: false, x: 0, y: 0 });

  // Scratch vectors (evitan allocs por frame)
  const scratch = useRef({
    fwd: new THREE.Vector3(),
    right: new THREE.Vector3(),
    input: new THREE.Vector3(),
    camPos: new THREE.Vector3(),
    lookTarget: new THREE.Vector3(),
    headingDir: new THREE.Vector3(),
  });

  // ─── Teclado ──────────────────────────────────────────────────────
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;
      keys.current[e.code] = true;
      if (e.code === 'KeyV' && !useNavigationStore.getState().isTransitioning) {
        usePilotStore.getState().togglePilot();
      }
      // C: alternar volar ↔ caminar mientras pilotas a Evo
      if (e.code === 'KeyC' && usePilotStore.getState().isPiloting) {
        usePilotStore.getState().toggleMode();
      }
    };
    const up = (e: KeyboardEvent) => {
      keys.current[e.code] = false;
    };
    const clear = () => {
      keys.current = {};
    };
    // ─── Arrastre del mouse: orbitar la cámara alrededor de Evo ─────
    const pointerDown = (e: PointerEvent) => {
      if (!usePilotStore.getState().isPiloting) return;
      if (e.button !== 0) return;
      // Solo arrastres que empiezan sobre el canvas 3D (no sobre la UI)
      if ((e.target as HTMLElement)?.tagName !== 'CANVAS') return;
      drag.current = { active: true, x: e.clientX, y: e.clientY };
      document.body.style.cursor = 'grabbing';
    };
    const pointerMove = (e: PointerEvent) => {
      if (!drag.current.active) return;
      const dx = e.clientX - drag.current.x;
      const dy = e.clientY - drag.current.y;
      drag.current.x = e.clientX;
      drag.current.y = e.clientY;
      camYaw.current -= dx * DRAG_SENSITIVITY_X;
      camPitch.current = THREE.MathUtils.clamp(
        camPitch.current + dy * DRAG_SENSITIVITY_Y,
        CAM_PITCH_MIN,
        CAM_PITCH_MAX
      );
    };
    const pointerUp = () => {
      if (drag.current.active) {
        drag.current.active = false;
        document.body.style.cursor = 'default';
      }
    };

    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', clear);
    window.addEventListener('pointerdown', pointerDown);
    window.addEventListener('pointermove', pointerMove);
    window.addEventListener('pointerup', pointerUp);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', clear);
      window.removeEventListener('pointerdown', pointerDown);
      window.removeEventListener('pointermove', pointerMove);
      window.removeEventListener('pointerup', pointerUp);
    };
  }, []);

  // ─── Entrar/salir del modo piloto ─────────────────────────────────
  useEffect(() => {
    if (isPiloting) {
      // Spawn del avatar frente a la cámara actual
      const dir = new THREE.Vector3();
      camera.getWorldDirection(dir);
      pilotRuntime.position.copy(camera.position).addScaledVector(dir, 6);
      pilotRuntime.position.y = THREE.MathUtils.clamp(
        pilotRuntime.position.y,
        floorAt(pilotRuntime.position.x, pilotRuntime.position.z),
        MAX_Y
      );
      pilotRuntime.velocity.set(0, 0, 0);
      pilotRuntime.heading = Math.atan2(dir.x, dir.z);
      pilotRuntime.bank = 0;
      pilotRuntime.initialized = true;
      // Cámara arranca detrás del avatar
      camYaw.current = pilotRuntime.heading;
      camPitch.current = CAM_PITCH_DEFAULT;
    } else if (pilotRuntime.initialized && controls) {
      // Al salir: OrbitControls orbita alrededor de donde quedó el avatar
      controls.target.copy(pilotRuntime.position);
      controls.update();
    }
  }, [isPiloting, camera, controls]);

  // ─── Loop de vuelo ────────────────────────────────────────────────
  useFrame((_, delta) => {
    if (!isPiloting) return;

    // Si arranca una transición de cámara (click en isla), soltamos el control
    if (useNavigationStore.getState().isTransitioning) {
      usePilotStore.getState().exitPilot();
      return;
    }

    const dt = Math.min(delta, 0.05);
    const k = keys.current;
    const s = scratch.current;

    // Dirección de input relativa al yaw de la cámara
    camera.getWorldDirection(s.fwd);
    s.fwd.y = 0;
    if (s.fwd.lengthSq() < 1e-6) s.fwd.set(0, 0, -1);
    s.fwd.normalize();
    s.right.crossVectors(s.fwd, camera.up).normalize();

    const walking = usePilotStore.getState().mode === 'walk';

    s.input.set(0, 0, 0);
    if (k['KeyW'] || k['ArrowUp']) s.input.add(s.fwd);
    if (k['KeyS'] || k['ArrowDown']) s.input.sub(s.fwd);
    if (k['KeyD'] || k['ArrowRight']) s.input.add(s.right);
    if (k['KeyA'] || k['ArrowLeft']) s.input.sub(s.right);
    if (!walking) {
      // Vertical solo al volar (caminando, Espacio = saltar)
      if (k['Space']) s.input.y += 1;
      if (k['ShiftLeft'] || k['ShiftRight']) s.input.y -= 1;
    }
    const hasInput = s.input.lengthSq() > 0;
    if (hasInput) s.input.normalize();

    // Integración de velocidad con aceleración + damping
    const v = pilotRuntime.velocity;
    v.addScaledVector(s.input, ACCEL * dt);
    const damping = hasInput ? DAMPING_MOVING : DAMPING_IDLE;
    if (walking) {
      // Caminando: damping solo horizontal; la vertical es gravedad pura
      const f = Math.max(0, 1 - damping * dt);
      v.x *= f;
      v.z *= f;
      v.y -= GRAVITY * dt;
      const hSpeed = Math.hypot(v.x, v.z);
      if (hSpeed > WALK_MAX_SPEED) {
        const kk = WALK_MAX_SPEED / hSpeed;
        v.x *= kk;
        v.z *= kk;
      }
    } else {
      v.multiplyScalar(Math.max(0, 1 - damping * dt));
      if (v.length() > MAX_SPEED) v.setLength(MAX_SPEED);
    }

    const p = pilotRuntime.position;
    p.addScaledVector(v, dt);

    // Límites del mundo
    const horiz = Math.hypot(p.x, p.z);
    if (horiz > WORLD_RADIUS) {
      const scale = WORLD_RADIUS / horiz;
      p.x *= scale;
      p.z *= scale;
    }
    // Piso (en el valle: caminar sobre el terreno) y techo
    const floorY = floorAt(p.x, p.z);
    if (p.y < floorY) {
      p.y = floorY;
      if (v.y < 0) v.y = 0;
    } else if (p.y > MAX_Y) {
      p.y = MAX_Y;
      if (v.y > 0) v.y = 0;
    }

    // Saltar (solo caminando y con los pies en el suelo)
    if (walking && k['Space'] && p.y <= floorY + 0.02) {
      v.y = JUMP_VELOCITY;
    }

    // Heading hacia la dirección de movimiento horizontal
    const hSpeedSq = v.x * v.x + v.z * v.z;
    if (hSpeedSq > 0.05) {
      const targetHeading = Math.atan2(v.x, v.z);
      let dh = targetHeading - pilotRuntime.heading;
      dh = Math.atan2(Math.sin(dh), Math.cos(dh));
      pilotRuntime.heading += dh * Math.min(1, 8 * dt);
      // Caminando apenas se inclina; volando hace banking completo
      const bankScale = walking ? 0.25 : 1;
      pilotRuntime.bank = THREE.MathUtils.lerp(
        pilotRuntime.bank,
        THREE.MathUtils.clamp(-dh * 1.6, -0.45, 0.45) * bankScale,
        6 * dt
      );
    } else {
      pilotRuntime.bank = THREE.MathUtils.lerp(pilotRuntime.bank, 0, 4 * dt);
    }

    // ─── Cámara en tercera persona orbitable ───
    // Al moverte sin arrastrar, la cámara se recentra suave detrás de Evo
    if (hasInput && !drag.current.active) {
      let dyaw = pilotRuntime.heading - camYaw.current;
      dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
      camYaw.current += dyaw * Math.min(1, 1.6 * dt);
    }

    const pitch = camPitch.current;
    const hDist = CAM_DISTANCE * Math.cos(pitch);
    s.camPos.set(
      p.x - Math.sin(camYaw.current) * hDist,
      p.y + CAM_DISTANCE * Math.sin(pitch),
      p.z - Math.cos(camYaw.current) * hDist
    );
    // Mientras arrastras, la cámara responde casi al instante
    const camLerp = drag.current.active ? 12 * dt : 3.5 * dt;
    camera.position.lerp(s.camPos, Math.min(1, camLerp));
    // La cámara tampoco atraviesa el terreno
    if (VALLEY_ENABLED) {
      const camFloor = terrainHeight(camera.position.x, camera.position.z) + 1.2;
      if (camera.position.y < camFloor) camera.position.y = camFloor;
    }

    s.lookTarget.copy(p);
    s.lookTarget.y += 0.6;
    camera.lookAt(s.lookTarget);
  });

  return null;
}

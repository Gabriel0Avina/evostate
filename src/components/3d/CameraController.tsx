'use client';

import { useRef, useEffect } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useNavigationStore } from '@/stores/useNavigationStore';

// ─── Easing function (ease-in-out cubic) ─────────────────────────────
function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

const TRANSITION_DURATION = 2.0; // seconds

type ControlsLike = { target: THREE.Vector3; update: () => void } | null;

export default function CameraController() {
  const { camera } = useThree();
  const controls = useThree((s) => s.controls) as unknown as ControlsLike;
  const { cameraTarget, isTransitioning, setTransitioning, setTransitionProgress } =
    useNavigationStore();

  // Refs for animation
  const startPosition = useRef(new THREE.Vector3());
  const startLookAt = useRef(new THREE.Vector3());
  const targetPosition = useRef(new THREE.Vector3());
  const targetLookAt = useRef(new THREE.Vector3());
  const currentLookAt = useRef(new THREE.Vector3(0, 0, 0));
  const elapsed = useRef(0);
  const isAnimating = useRef(false);

  // Keep a stable ref to controls for use inside effects/frames
  const controlsRef = useRef<ControlsLike>(null);
  controlsRef.current = controls;

  // Sync OrbitControls to look at a point and finish animation
  const finishAt = (lookAt: THREE.Vector3) => {
    currentLookAt.current.copy(lookAt);
    const c = controlsRef.current;
    if (c) {
      c.target.copy(lookAt);
      c.update();
    }
    isAnimating.current = false;
  };

  // When cameraTarget changes and we're transitioning, start animation
  useEffect(() => {
    if (isTransitioning) {
      // Capture start position
      startPosition.current.copy(camera.position);
      // Start looking from where OrbitControls actually points (the user
      // may have rotated the camera since the last transition)
      const c = controlsRef.current;
      if (c) {
        currentLookAt.current.copy(c.target);
      }
      startLookAt.current.copy(currentLookAt.current);

      // Set target
      targetPosition.current.set(...cameraTarget.position);
      targetLookAt.current.set(...cameraTarget.lookAt);

      elapsed.current = 0;
      isAnimating.current = true;
    } else if (isAnimating.current) {
      // Transition was cancelled mid-flight (e.g. ESC): snap to destination
      camera.position.copy(targetPosition.current);
      camera.lookAt(targetLookAt.current);
      finishAt(targetLookAt.current);
      setTransitionProgress(1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isTransitioning, cameraTarget, camera]);

  // Watchdog: si el estado quedara "transicionando" sin animación activa
  // (carrera entre eventos), se liberaría solo — un isTransitioning
  // atascado bloquea clicks y OrbitControls en todo el mundo.
  const stuckFrames = useRef(0);

  useFrame((_, delta) => {
    if (!isAnimating.current) {
      if (useNavigationStore.getState().isTransitioning) {
        stuckFrames.current += 1;
        if (stuckFrames.current > 45) {
          stuckFrames.current = 0;
          setTransitioning(false);
        }
      } else {
        stuckFrames.current = 0;
      }
      return;
    }
    stuckFrames.current = 0;

    elapsed.current += delta;
    const rawT = Math.min(elapsed.current / TRANSITION_DURATION, 1);
    const t = easeInOutCubic(rawT);

    // Lerp position
    camera.position.lerpVectors(startPosition.current, targetPosition.current, t);

    // Lerp lookAt
    currentLookAt.current.lerpVectors(startLookAt.current, targetLookAt.current, t);
    camera.lookAt(currentLookAt.current);

    // Update progress in store
    setTransitionProgress(rawT);

    // Transition complete
    if (rawT >= 1) {
      finishAt(targetLookAt.current);
      setTransitioning(false);
    }
  });

  return null;
}

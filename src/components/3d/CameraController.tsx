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

export default function CameraController() {
  const { camera } = useThree();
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

  // When cameraTarget changes and we're transitioning, start animation
  useEffect(() => {
    if (isTransitioning) {
      // Capture start position
      startPosition.current.copy(camera.position);
      startLookAt.current.copy(currentLookAt.current);

      // Set target
      targetPosition.current.set(...cameraTarget.position);
      targetLookAt.current.set(...cameraTarget.lookAt);

      elapsed.current = 0;
      isAnimating.current = true;
    }
  }, [isTransitioning, cameraTarget, camera]);

  useFrame((_, delta) => {
    if (!isAnimating.current) return;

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
      isAnimating.current = false;
      setTransitioning(false);
    }
  });

  return null;
}

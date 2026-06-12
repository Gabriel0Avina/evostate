'use client';

import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

// Cielo de atardecer con clima emocional: `mood` 0..1 (0 = días grises,
// 1 = días luminosos) mezcla entre una paleta apagada y la dorada cálida.
// El cambio se interpola suavemente para que el cielo "respire" contigo.
const SkyDome = React.memo(function SkyDome({ mood = 0.75 }: { mood?: number }) {
  const moodTarget = useRef(mood);
  moodTarget.current = mood;

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          uMood: { value: mood },
        },
        vertexShader: /* glsl */ `
          varying vec3 vDir;
          void main() {
            vDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          varying vec3 vDir;
          uniform float uMood;
          void main() {
            float t = clamp(vDir.y, -0.15, 1.0);

            // Paleta gris (días difíciles) ↔ paleta dorada (días luminosos)
            vec3 horizon = mix(vec3(0.58, 0.62, 0.68), vec3(1.00, 0.66, 0.45), uMood);
            vec3 mid     = mix(vec3(0.66, 0.70, 0.76), vec3(0.98, 0.80, 0.62), uMood);
            vec3 zenith  = mix(vec3(0.34, 0.41, 0.53), vec3(0.46, 0.58, 0.76), uMood);

            vec3 col = mix(horizon, mid, smoothstep(-0.05, 0.25, t));
            col = mix(col, zenith, smoothstep(0.22, 0.75, t));

            vec3 sunDir = normalize(vec3(0.55, 0.28, -0.78));
            float s = max(dot(vDir, sunDir), 0.0);
            float sunStrength = 0.35 + 0.65 * uMood; // el sol se esconde en días grises
            col += vec3(1.00, 0.85, 0.60) * pow(s, 350.0) * 1.3 * sunStrength;
            col += vec3(1.00, 0.70, 0.45) * pow(s, 6.0) * 0.25 * sunStrength;

            gl_FragColor = vec4(col, 1.0);
          }
        `,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  // Deriva suave hacia el mood actual (~4s de transición)
  useFrame((_, delta) => {
    const u = material.uniforms.uMood;
    u.value += (moodTarget.current - u.value) * Math.min(1, delta * 0.6);
  });

  return (
    <mesh material={material} scale={170} frustumCulled={false}>
      <sphereGeometry args={[1, 32, 24]} />
    </mesh>
  );
});

export default SkyDome;

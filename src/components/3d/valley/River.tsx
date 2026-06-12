'use client';

import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { riverCenterZ, WATER_LEVEL } from './terrain';

const HALF_WIDTH = 5.2;
const X_MIN = -120;
const X_MAX = 120;
const STEP = 4;

// Cinta de agua que sigue la curva del río
const River = React.memo(function River() {
  const matRef = useRef<THREE.MeshStandardMaterial>(null!);

  const geometry = useMemo(() => {
    const positions: number[] = [];
    const indices: number[] = [];
    let row = 0;
    for (let x = X_MIN; x <= X_MAX; x += STEP) {
      const zc = riverCenterZ(x);
      positions.push(x, WATER_LEVEL, zc - HALF_WIDTH);
      positions.push(x, WATER_LEVEL, zc + HALF_WIDTH);
      if (row > 0) {
        const a = (row - 1) * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
      row++;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }, []);

  // Agua viva: ondulación de vértices + brillo animado
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (matRef.current) {
      matRef.current.emissiveIntensity = 0.25 + Math.sin(t * 0.8) * 0.08;
    }
    const pos = geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(
        i,
        WATER_LEVEL +
          Math.sin(x * 0.35 + t * 1.4) * 0.05 +
          Math.cos(x * 0.18 - t * 0.9 + z * 0.3) * 0.035
      );
    }
    pos.needsUpdate = true;
  });

  return (
    <mesh geometry={geometry}>
      <meshStandardMaterial
        ref={matRef}
        color="#4f8fd0"
        emissive="#7fb4e8"
        emissiveIntensity={0.25}
        transparent
        opacity={0.82}
        roughness={0.15}
        metalness={0.35}
      />
    </mesh>
  );
});

export default River;

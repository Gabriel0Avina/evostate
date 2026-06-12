'use client';

import React, { useMemo } from 'react';
import * as THREE from 'three';
import { terrainHeight, WATER_LEVEL } from './terrain';

const SIZE = 240;
const SEGMENTS = 140;

// Paleta del valle al atardecer
const GRASS_A = new THREE.Color('#557f3f');
const GRASS_B = new THREE.Color('#7aa45a');
const SAND = new THREE.Color('#cdb98c');
const ROCK = new THREE.Color('#8e937f');

const TerrainMesh = React.memo(function TerrainMesh() {
  const geometry = useMemo(() => {
    const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEGMENTS, SEGMENTS);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const c = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const h = terrainHeight(x, z);
      pos.setY(i, h);

      // Color por vértice: arena cerca del agua, roca en las montañas,
      // pasto con variación orgánica en el resto
      if (h < WATER_LEVEL + 0.45) {
        c.copy(SAND);
      } else if (h > 6) {
        const t = Math.min(1, (h - 6) / 14);
        c.copy(GRASS_A).lerp(ROCK, t);
      } else {
        const n =
          Math.sin(x * 0.23 + 1.7) * Math.cos(z * 0.19) * 0.5 +
          Math.sin(x * 0.07) * Math.sin(z * 0.08 + 0.5) * 0.5;
        c.copy(GRASS_A).lerp(GRASS_B, n * 0.5 + 0.5);
      }
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return geo;
  }, []);

  return (
    <mesh geometry={geometry} receiveShadow>
      <meshStandardMaterial vertexColors roughness={1} metalness={0} />
    </mesh>
  );
});

export default TerrainMesh;

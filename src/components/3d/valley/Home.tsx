'use client';

import React, { useRef, useMemo, useState, useCallback } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { terrainHeight } from './terrain';
import { useAreasStore } from '@/stores/useAreasStore';
import { MAX_AREAS } from '@/components/organisms/NewGardenModal';

// El Hogar: el gran árbol central donde vive Evo, con su fogata.
// Click en la fogata → abre el chat (mismo evento que clickear a Evo).
const Home = React.memo(function Home() {
  const baseY = useMemo(() => terrainHeight(0, 0), []);
  const fireY = useMemo(() => terrainHeight(4.2, 3.6), []);
  const flameRef = useRef<THREE.Mesh>(null!);
  const lightRef = useRef<THREE.PointLight>(null!);

  const [treeHovered, setTreeHovered] = useState(false);
  const areasCount = useAreasStore((s) => s.areas.filter((a) => a.isActive).length);
  const valleyFull = areasCount >= MAX_AREAS;

  const openChat = useCallback(() => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('evo-avatar-click'));
    }
  }, []);

  const plantGarden = useCallback(() => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('evo-plant-garden'));
    }
  }, []);

  // Parpadeo de la fogata
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const flicker = 1.4 + Math.sin(t * 7.3) * 0.25 + Math.sin(t * 13.7) * 0.15;
    if (lightRef.current) lightRef.current.intensity = flicker;
    if (flameRef.current) {
      const s = 1 + Math.sin(t * 9.1) * 0.12;
      flameRef.current.scale.set(s, 1 + Math.sin(t * 6.4) * 0.18, s);
    }
  });

  // Piedras alrededor de la fogata
  const fireStones = useMemo(() => {
    const stones: { pos: [number, number, number]; s: number }[] = [];
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      stones.push({
        pos: [4.2 + Math.cos(a) * 0.85, fireY + 0.12, 3.6 + Math.sin(a) * 0.85],
        s: 0.16 + (i % 3) * 0.04,
      });
    }
    return stones;
  }, [fireY]);

  return (
    <group>
      {/* ─── Gran árbol del hogar (click → plantar nuevo jardín) ─── */}
      <group
        position={[0, baseY, 0]}
        onClick={(e) => {
          e.stopPropagation();
          if (e.delta > 4) return; // arrastre de cámara, no click
          plantGarden();
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setTreeHovered(true);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          setTreeHovered(false);
          document.body.style.cursor = 'default';
        }}
      >
        {/* Etiqueta al pasar el mouse */}
        {treeHovered && (
          <Html center position={[0, 11.5, 0]} style={{ pointerEvents: 'none' }}>
            <div
              className="px-3 py-1.5 rounded-full backdrop-blur-md border select-none whitespace-nowrap"
              style={{
                background: 'rgba(20, 35, 15, 0.65)',
                borderColor: 'rgba(140, 220, 120, 0.4)',
                color: 'rgba(235, 255, 225, 0.95)',
                fontSize: '12px',
                fontWeight: 600,
              }}
            >
              {valleyFull ? `🌳 Valle completo (${areasCount}/${MAX_AREAS})` : '🌱 Plantar un nuevo jardín'}
            </div>
          </Html>
        )}
        {/* Tronco */}
        <mesh position={[0, 3.2, 0]}>
          <cylinderGeometry args={[0.9, 1.5, 6.4, 9]} />
          <meshStandardMaterial color="#705236" roughness={0.9} />
        </mesh>
        {/* Copa: blobs de follaje cálido */}
        <mesh position={[0, 7.6, 0]}>
          <icosahedronGeometry args={[3.4, 1]} />
          <meshStandardMaterial color="#6fa05a" roughness={0.85} />
        </mesh>
        <mesh position={[2.1, 6.6, 0.8]}>
          <icosahedronGeometry args={[2.0, 1]} />
          <meshStandardMaterial color="#83b468" roughness={0.85} />
        </mesh>
        <mesh position={[-2.0, 6.9, -0.6]}>
          <icosahedronGeometry args={[1.8, 1]} />
          <meshStandardMaterial color="#5f9450" roughness={0.85} />
        </mesh>
        {/* Puerta de la casa en el tronco */}
        <mesh position={[0, 1.1, 1.42]} rotation={[0, 0, 0]}>
          <boxGeometry args={[0.9, 1.5, 0.12]} />
          <meshStandardMaterial color="#4a3624" roughness={0.8} />
        </mesh>
        {/* Ventana redonda con luz cálida */}
        <mesh position={[0.6, 3.4, 1.25]}>
          <circleGeometry args={[0.28, 16]} />
          <meshStandardMaterial
            color="#ffd98a"
            emissive="#ffb84d"
            emissiveIntensity={1.2}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>

      {/* ─── Fogata (click → hablar con Evo) ─── */}
      <group
        onClick={(e) => {
          e.stopPropagation();
          if (e.delta > 4) return; // arrastre de cámara, no click
          openChat();
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'default';
        }}
      >
        {fireStones.map((st, i) => (
          <mesh key={i} position={st.pos}>
            <dodecahedronGeometry args={[st.s, 0]} />
            <meshStandardMaterial color="#7d7468" roughness={1} />
          </mesh>
        ))}
        {/* Leños cruzados */}
        <mesh position={[4.2, fireY + 0.18, 3.6]} rotation={[0, 0.6, Math.PI / 2]}>
          <cylinderGeometry args={[0.09, 0.09, 1.0, 5]} />
          <meshStandardMaterial color="#5a4129" roughness={1} />
        </mesh>
        <mesh position={[4.2, fireY + 0.18, 3.6]} rotation={[0, -0.7, Math.PI / 2]}>
          <cylinderGeometry args={[0.09, 0.09, 1.0, 5]} />
          <meshStandardMaterial color="#5a4129" roughness={1} />
        </mesh>
        {/* Llama */}
        <mesh ref={flameRef} position={[4.2, fireY + 0.55, 3.6]}>
          <coneGeometry args={[0.32, 0.85, 7]} />
          <meshStandardMaterial
            color="#ffb347"
            emissive="#ff7b2d"
            emissiveIntensity={2.2}
            transparent
            opacity={0.92}
          />
        </mesh>
        <pointLight
          ref={lightRef}
          position={[4.2, fireY + 1.1, 3.6]}
          color="#ff9a4d"
          intensity={1.4}
          distance={16}
          decay={2}
        />
        {/* Tronco-banca junto al fuego */}
        <mesh position={[5.9, fireY + 0.22, 2.6]} rotation={[0, 0.9, Math.PI / 2]}>
          <cylinderGeometry args={[0.22, 0.22, 1.7, 7]} />
          <meshStandardMaterial color="#6e5138" roughness={0.9} />
        </mesh>

        {/* Etiqueta */}
        <Html
          center
          position={[4.2, fireY + 2.0, 3.6]}
          distanceFactor={14}
          style={{ pointerEvents: 'none' }}
        >
          <div
            className="px-2.5 py-1 rounded-full backdrop-blur-md border select-none whitespace-nowrap"
            style={{
              background: 'rgba(30, 20, 10, 0.55)',
              borderColor: 'rgba(255, 200, 120, 0.3)',
              color: 'rgba(255, 235, 200, 0.95)',
              fontSize: '11px',
              fontWeight: 500,
            }}
          >
            🔥 Hablar con Evo
          </div>
        </Html>
      </group>
    </group>
  );
});

export default Home;

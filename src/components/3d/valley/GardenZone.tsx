'use client';

import React, { useMemo, useState, useRef, useEffect, useCallback } from 'react';
import { useFrame, ThreeEvent } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import type { IslandArea } from '../IslandNode';
import type { ThoughtData } from '../ThoughtCrystal';
import { terrainHeight, mulberry32, hashString, GARDEN_RADIUS } from './terrain';
import { InstancedTrees, type TreeInstance } from './Vegetation';
import ThoughtFlowers from './ThoughtFlowers';
import { usePilotStore, pilotRuntime } from '@/stores/usePilotStore';

interface GardenZoneProps {
  area: IslandArea;
  center: [number, number]; // (x, z)
  thoughts: ThoughtData[];
  /** 0-100: días sin escribir bajan la salud; el jardín se marchita */
  health?: number;
  onEnter: (area: IslandArea, worldPosition: [number, number, number]) => void;
  onSelectThought?: (thought: ThoughtData, worldPosition?: [number, number, number]) => void;
}

const ENTER_DISTANCE = GARDEN_RADIUS + 3;

// ─── Tipo de jardín según el área (identidad visual única) ──────────
type GardenType = 'ideas' | 'proyectos' | 'relaciones' | 'objetivos' | 'generic';

function getGardenType(name: string, icon: string): GardenType {
  const lower = name.toLowerCase();
  if (lower.includes('idea') || icon === '💡' || icon === '💭') return 'ideas';
  if (lower.includes('proyecto') || icon === '🚀' || icon === '📋') return 'proyectos';
  if (lower.includes('relacion') || icon === '❤️' || icon === '💖') return 'relaciones';
  if (lower.includes('objetivo') || lower.includes('meta') || icon === '🎯' || icon === '⭐')
    return 'objetivos';
  return 'generic';
}

// Color marchito hacia el que tienden los jardines descuidados
const WITHERED = new THREE.Color('#8a8055');

// ═══════════════════════════════════════════════════════════════════════
// LANDMARKS — Una estructura distintiva por tipo de jardín
// ═══════════════════════════════════════════════════════════════════════

/** Ideas: invernadero de cristal */
function GreenhouseLandmark({ color, vitality }: { color: string; vitality: number }) {
  return (
    <group>
      <mesh position={[0, 0.15, 0]}>
        <cylinderGeometry args={[2.0, 2.1, 0.25, 16]} />
        <meshStandardMaterial color="#7d7468" roughness={1} />
      </mesh>
      {/* Cúpula de cristal */}
      <mesh position={[0, 0.3, 0]}>
        <sphereGeometry args={[1.9, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial
          color="#cfeaff"
          emissive={color}
          emissiveIntensity={0.18 * vitality}
          transparent
          opacity={0.28}
          side={THREE.DoubleSide}
          roughness={0.1}
          metalness={0.3}
        />
      </mesh>
      {/* Marco de la cúpula */}
      <mesh position={[0, 0.32, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.9, 0.05, 6, 24]} />
        <meshStandardMaterial color="#5a4a35" roughness={0.7} />
      </mesh>
      {/* Planta brillante dentro */}
      <mesh position={[0, 0.75, 0]}>
        <icosahedronGeometry args={[0.55, 0]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={1.1 * vitality}
          transparent
          opacity={0.9}
        />
      </mesh>
    </group>
  );
}

/** Proyectos: huerto en terrazas */
function TerraceLandmark({ color, vitality }: { color: string; vitality: number }) {
  const soil = '#4a3a28';
  const wood = '#6e5138';
  const crop = new THREE.Color(color).lerp(WITHERED, 1 - vitality);
  const cropHex = '#' + crop.getHexString();
  return (
    <group>
      {[0, 1, 2].map((i) => (
        <group key={i} position={[0, 0.22 + i * 0.42, -i * 1.05]}>
          <mesh>
            <boxGeometry args={[2.6 - i * 0.4, 0.4, 1.0]} />
            <meshStandardMaterial color={wood} roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.21, 0]}>
            <boxGeometry args={[2.4 - i * 0.4, 0.06, 0.85]} />
            <meshStandardMaterial color={soil} roughness={1} />
          </mesh>
          {/* Cultivos: brotes en fila */}
          {[-0.7, 0, 0.7].map((x) => (
            <mesh key={x} position={[x * (1 - i * 0.15), 0.42, 0]}>
              <coneGeometry args={[0.14, 0.36, 5]} />
              <meshStandardMaterial
                color={cropHex}
                emissive={cropHex}
                emissiveIntensity={0.25 * vitality}
              />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

/** Relaciones: banca bajo los cerezos + farolillos colgantes */
function CherryLandmark({ color, vitality }: { color: string; vitality: number }) {
  const lanternPositions: [number, number, number][] = [
    [-1.6, 2.3, 0.6],
    [1.3, 2.6, -0.5],
    [0.2, 2.1, 1.4],
    [-0.8, 2.5, -1.2],
  ];
  return (
    <group>
      {/* Banca */}
      <group position={[0.8, 0, 0.8]} rotation={[0, -Math.PI / 5, 0]}>
        <mesh position={[0, 0.42, 0]}>
          <boxGeometry args={[1.6, 0.08, 0.5]} />
          <meshStandardMaterial color="#7a5c3e" roughness={0.85} />
        </mesh>
        {[-0.6, 0.6].map((x) => (
          <mesh key={x} position={[x, 0.2, 0]}>
            <boxGeometry args={[0.1, 0.4, 0.45]} />
            <meshStandardMaterial color="#5f4730" roughness={0.9} />
          </mesh>
        ))}
      </group>
      {/* Farolillos colgantes */}
      {lanternPositions.map((pos, i) => (
        <group key={i} position={pos}>
          <mesh position={[0, 0.25, 0]}>
            <cylinderGeometry args={[0.01, 0.01, 0.5, 3]} />
            <meshStandardMaterial color="#3a2f22" />
          </mesh>
          <mesh>
            <sphereGeometry args={[0.14, 10, 10]} />
            <meshStandardMaterial
              color={color}
              emissive={color}
              emissiveIntensity={1.4 * vitality}
              transparent
              opacity={0.95}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Objetivos: hitos de piedra ascendentes + bandera */
function MilestoneLandmark({ color, vitality }: { color: string; vitality: number }) {
  return (
    <group>
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[-1.6 + i * 1.3, 0.3 + i * 0.28, 1.2 - i * 1.1]}>
          <coneGeometry args={[0.3, 0.6 + i * 0.5, 5]} />
          <meshStandardMaterial
            color="#8e887a"
            emissive={color}
            emissiveIntensity={0.12 * vitality * (i + 1)}
            roughness={0.9}
          />
        </mesh>
      ))}
      {/* Bandera en el hito más alto */}
      <group position={[1.0, 1.14, -1.0]}>
        <mesh position={[0, 0.8, 0]}>
          <cylinderGeometry args={[0.035, 0.045, 1.7, 5]} />
          <meshStandardMaterial color="#5a4a35" roughness={0.8} />
        </mesh>
        <mesh position={[0.32, 1.42, 0]}>
          <planeGeometry args={[0.6, 0.35]} />
          <meshStandardMaterial
            color={color}
            emissive={color}
            emissiveIntensity={0.5 * vitality}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>
    </group>
  );
}

function GardenLandmark({
  type,
  color,
  vitality,
}: {
  type: GardenType;
  color: string;
  vitality: number;
}) {
  switch (type) {
    case 'ideas':
      return <GreenhouseLandmark color={color} vitality={vitality} />;
    case 'proyectos':
      return <TerraceLandmark color={color} vitality={vitality} />;
    case 'relaciones':
      return <CherryLandmark color={color} vitality={vitality} />;
    case 'objetivos':
      return <MilestoneLandmark color={color} vitality={vitality} />;
    default:
      return null;
  }
}

// ═══════════════════════════════════════════════════════════════════════
// GARDEN ZONE
// ═══════════════════════════════════════════════════════════════════════
const GardenZone = React.memo(function GardenZone({
  area,
  center,
  thoughts,
  health = 75,
  onEnter,
  onSelectThought,
}: GardenZoneProps) {
  const [near, setNear] = useState(false);
  const nearRef = useRef(false);
  const isPiloting = usePilotStore((s) => s.isPiloting);

  const centerY = useMemo(() => terrainHeight(center[0], center[1]), [center]);
  const gardenType = useMemo(() => getGardenType(area.name, area.icon), [area.name, area.icon]);
  // Vitalidad 0..1: gobierna saturación, brillo y estado de la vegetación
  const vitality = Math.max(0.15, Math.min(1, health / 100));

  // ─── Suelo del jardín: disco adaptado al terreno, teñido del área ──
  const groundGeometry = useMemo(() => {
    const geo = new THREE.CircleGeometry(GARDEN_RADIUS, 40);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const wx = center[0] + pos.getX(i);
      const wz = center[1] + pos.getZ(i);
      pos.setY(i, terrainHeight(wx, wz) - centerY + 0.07);
    }
    geo.computeVertexNormals();
    return geo;
  }, [center, centerY]);

  const groundColor = useMemo(() => {
    const healthy = new THREE.Color('#5d8b4c').lerp(new THREE.Color(area.color), 0.22);
    return healthy.lerp(WITHERED, (1 - vitality) * 0.8);
  }, [area.color, vitality]);

  // ─── Árboles del jardín (cerezos rosados en Relaciones) ────────────
  const gardenTrees: TreeInstance[] = useMemo(() => {
    const rng = mulberry32(hashString(area.id));
    const trees: TreeInstance[] = [];
    const base =
      gardenType === 'relaciones' ? new THREE.Color('#e89bb6') : new THREE.Color('#5d8b4c');
    const tinted =
      gardenType === 'relaciones'
        ? base
        : base.clone().lerp(new THREE.Color(area.color), 0.5);
    const withered = tinted.clone().lerp(WITHERED, (1 - vitality) * 0.85);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + rng() * 0.5;
      const r = GARDEN_RADIUS - 2.2 - rng() * 1.5;
      trees.push({
        x: center[0] + Math.cos(a) * r,
        z: center[1] + Math.sin(a) * r,
        scale: 0.7 + rng() * 0.8,
        color:
          '#' + withered.clone().offsetHSL(0, 0, (rng() - 0.5) * 0.12).getHexString(),
      });
    }
    return trees;
  }, [area.id, area.color, center, gardenType, vitality]);

  // ─── Detección de proximidad (modo piloto) ─────────────────────────
  useFrame(() => {
    if (!isPiloting || !pilotRuntime.initialized) {
      if (nearRef.current) {
        nearRef.current = false;
        setNear(false);
      }
      return;
    }
    const d = Math.hypot(
      pilotRuntime.position.x - center[0],
      pilotRuntime.position.z - center[1]
    );
    const isNear = d < ENTER_DISTANCE;
    if (isNear !== nearRef.current) {
      nearRef.current = isNear;
      setNear(isNear);
    }
  });

  const enter = useCallback(() => {
    onEnter(area, [center[0], centerY + 1, center[1]]);
  }, [onEnter, area, center, centerY]);

  // Tecla E para entrar cuando estás cerca
  useEffect(() => {
    if (!near) return;
    const handler = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
      if (e.code === 'KeyE') enter();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [near, enter]);

  const handleGroundClick = useCallback(
    (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation();
      // Si fue un arrastre de cámara (no un click real), ignorar
      if (e.delta > 4) return;
      enter();
    },
    [enter]
  );

  return (
    <group>
      {/* Suelo */}
      <mesh
        geometry={groundGeometry}
        position={[center[0], centerY, center[1]]}
        onClick={handleGroundClick}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'default';
        }}
      >
        <meshStandardMaterial
          color={groundColor}
          roughness={1}
          polygonOffset
          polygonOffsetFactor={-1}
        />
      </mesh>

      {/* Árboles del jardín */}
      <InstancedTrees trees={gardenTrees} />

      {/* Estructura distintiva del jardín */}
      <group position={[center[0] + 3.2, centerY, center[1] + 1.6]}>
        <GardenLandmark type={gardenType} color={area.color} vitality={vitality} />
      </group>

      {/* Farol central: faro del jardín, visible de lejos */}
      <group position={[center[0], centerY, center[1]]}>
        <mesh position={[0, 1.1, 0]}>
          <cylinderGeometry args={[0.07, 0.1, 2.2, 6]} />
          <meshStandardMaterial color="#4a3a2a" roughness={0.9} />
        </mesh>
        <mesh position={[0, 2.35, 0]}>
          <sphereGeometry args={[0.34, 16, 16]} />
          <meshStandardMaterial
            color={area.color}
            emissive={area.color}
            emissiveIntensity={0.4 + 1.3 * vitality}
            transparent
            opacity={0.95}
          />
        </mesh>
        <pointLight
          position={[0, 2.4, 0]}
          color={area.color}
          intensity={0.2 + 0.55 * vitality}
          distance={14}
          decay={2}
        />

        {/* Nombre del jardín + salud */}
        <Html center position={[0, 3.6, 0]} distanceFactor={22} style={{ pointerEvents: 'none' }}>
          <div
            className="px-3 py-1 rounded-full backdrop-blur-md border select-none whitespace-nowrap"
            style={{
              background: 'rgba(20, 25, 15, 0.55)',
              borderColor: 'rgba(255,255,255,0.18)',
              color: 'rgba(255,255,255,0.95)',
              fontSize: '12px',
              fontWeight: 500,
            }}
          >
            <span style={{ marginRight: 5 }}>{area.icon}</span>
            {area.name}
            {area.thoughtCount ? (
              <span style={{ marginLeft: 6, opacity: 0.6, fontSize: '10px' }}>
                {area.thoughtCount} 🌸
              </span>
            ) : null}
            {health < 45 && (
              <span style={{ marginLeft: 6, fontSize: '10px' }} title="Este jardín te extraña">
                🥀
              </span>
            )}
          </div>
        </Html>

        {/* Prompt de entrada (modo piloto + cerca) */}
        {near && isPiloting && (
          <Html center position={[0, 4.6, 0]} style={{ pointerEvents: 'none' }}>
            <div
              className="px-3 py-1.5 rounded-lg backdrop-blur-md border select-none whitespace-nowrap animate-pulse"
              style={{
                background: 'rgba(139, 92, 246, 0.25)',
                borderColor: 'rgba(167, 139, 250, 0.5)',
                color: 'white',
                fontSize: '12px',
                fontWeight: 600,
              }}
            >
              <kbd
                style={{
                  background: 'rgba(255,255,255,0.2)',
                  borderRadius: 4,
                  padding: '1px 6px',
                  marginRight: 6,
                }}
              >
                E
              </kbd>
              Entrar a {area.name}
            </div>
          </Html>
        )}
      </group>

      {/* Flores de pensamientos */}
      <ThoughtFlowers center={center} thoughts={thoughts} onSelectThought={onSelectThought} />
    </group>
  );
});

export default GardenZone;

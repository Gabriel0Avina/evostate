'use client';

import React, { useRef, useState, useEffect, useCallback } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { create } from 'zustand';
import { useThoughtsByArea } from '@/hooks/useThoughtsForArea';
import { useAvatarStore } from '@/stores/useAvatarStore';
import { terrainHeight } from './terrain';
import { flowerColor, flowerSpot } from './flowers';

// ─── Store mínimo: ids de pensamientos cuya semilla está volando ─────
// ThoughtFlowers lo consulta para no mostrar la flor hasta que aterrice.
interface SeedState {
  inFlight: string[];
  addInFlight: (id: string) => void;
  removeInFlight: (id: string) => void;
}

export const useSeedStore = create<SeedState>()((set) => ({
  inFlight: [],
  addInFlight: (id) => set((s) => ({ inFlight: [...s.inFlight, id] })),
  removeInFlight: (id) => set((s) => ({ inFlight: s.inFlight.filter((x) => x !== id) })),
}));

// ─── Types ───────────────────────────────────────────────────────────
interface Flight {
  thoughtId: string;
  areaName: string;
  color: string;
  start: THREE.Vector3;
  mid: THREE.Vector3;
  end: THREE.Vector3;
}

interface SeedFlightsProps {
  /** areaId → centro (x, z) de su jardín */
  centersByAreaId: Record<string, [number, number]>;
  /** areaId → nombre del área (para el mensaje de Evo) */
  namesByAreaId: Record<string, string>;
}

const FLIGHT_DURATION = 2.4; // seconds
const BURST_DURATION = 0.9;

function easeInOutQuad(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

// ═══════════════════════════════════════════════════════════════════════
// SEED MESH — Una semilla de luz: vuela en arco, aterriza y estalla
// ═══════════════════════════════════════════════════════════════════════
function SeedMesh({ flight, onDone }: { flight: Flight; onDone: (f: Flight) => void }) {
  const groupRef = useRef<THREE.Group>(null!);
  const seedRef = useRef<THREE.Mesh>(null!);
  const burstRef = useRef<THREE.Mesh>(null!);
  const lightRef = useRef<THREE.PointLight>(null!);
  const t = useRef(0);
  const landed = useRef(false);
  const finished = useRef(false);
  const removeInFlight = useSeedStore((s) => s.removeInFlight);

  useFrame((_, delta) => {
    if (finished.current) return;

    if (!landed.current) {
      // ─── Vuelo: curva bezier cuadrática del hogar al jardín ───
      t.current += delta / FLIGHT_DURATION;
      const raw = Math.min(1, t.current);
      const k = easeInOutQuad(raw);
      const inv = 1 - k;
      if (groupRef.current) {
        groupRef.current.position.set(
          inv * inv * flight.start.x + 2 * inv * k * flight.mid.x + k * k * flight.end.x,
          inv * inv * flight.start.y + 2 * inv * k * flight.mid.y + k * k * flight.end.y,
          inv * inv * flight.start.z + 2 * inv * k * flight.mid.z + k * k * flight.end.z
        );
        // Pulso de la semilla
        const pulse = 1 + Math.sin(t.current * 18) * 0.25;
        groupRef.current.scale.setScalar(pulse);
      }
      if (raw >= 1) {
        landed.current = true;
        t.current = 0;
        if (seedRef.current) seedRef.current.visible = false;
        if (groupRef.current) groupRef.current.scale.setScalar(1);
        removeInFlight(flight.thoughtId); // ← la flor brota
      }
    } else {
      // ─── Aterrizaje: anillo de luz que se expande y desvanece ───
      t.current += delta / BURST_DURATION;
      const raw = Math.min(1, t.current);
      if (burstRef.current) {
        burstRef.current.scale.setScalar(0.3 + raw * 2.6);
        const mat = burstRef.current.material as THREE.MeshBasicMaterial;
        mat.opacity = 0.85 * (1 - raw);
      }
      if (lightRef.current) {
        lightRef.current.intensity = 2.2 * (1 - raw);
      }
      if (raw >= 1) {
        finished.current = true;
        onDone(flight);
      }
    }
  });

  return (
    <group ref={groupRef} position={flight.start}>
      {/* Semilla brillante (se oculta al aterrizar) */}
      <mesh ref={seedRef}>
        <sphereGeometry args={[0.16, 12, 12]} />
        <meshBasicMaterial color={flight.color} toneMapped={false} />
      </mesh>
      {/* Estallido al aterrizar */}
      <mesh ref={burstRef} rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.5, 0.05, 8, 32]} />
        <meshBasicMaterial color={flight.color} toneMapped={false} transparent opacity={0} />
      </mesh>
      <pointLight ref={lightRef} color={flight.color} intensity={1.4} distance={10} decay={2} />
    </group>
  );
}

// ═══════════════════════════════════════════════════════════════════════
// SEED FLIGHTS — Observa los pensamientos: cuando llega uno nuevo (del
// chat), lanza una semilla de luz desde el árbol del Hogar hasta el punto
// exacto del jardín donde brotará su flor.
// ═══════════════════════════════════════════════════════════════════════
const SeedFlights = React.memo(function SeedFlights({
  centersByAreaId,
  namesByAreaId,
}: SeedFlightsProps) {
  const thoughtsByArea = useThoughtsByArea();
  const [flights, setFlights] = useState<Flight[]>([]);
  const knownIds = useRef<Set<string> | null>(null);
  const addInFlight = useSeedStore((s) => s.addInFlight);

  useEffect(() => {
    const currentIds = new Set<string>();
    const arrivals: { thoughtId: string; areaId: string; sentimentScore: number | null }[] = [];

    for (const [areaId, thoughts] of Object.entries(thoughtsByArea)) {
      for (const t of thoughts) {
        currentIds.add(t.id);
        if (knownIds.current && !knownIds.current.has(t.id)) {
          arrivals.push({ thoughtId: t.id, areaId, sentimentScore: t.sentimentScore ?? null });
        }
      }
    }

    // Primera carga (o carga masiva del historial): registrar sin animar.
    // Solo animamos llegadas individuales — pensamientos recién escritos.
    if (knownIds.current === null || knownIds.current.size === 0 || arrivals.length > 5) {
      knownIds.current = currentIds;
      return;
    }
    knownIds.current = currentIds;
    if (arrivals.length === 0) return;

    const newFlights: Flight[] = [];
    for (const arrival of arrivals) {
      const center = centersByAreaId[arrival.areaId];
      if (!center) continue;

      const spot = flowerSpot(arrival.thoughtId, center);
      const start = new THREE.Vector3(0, terrainHeight(0, 0) + 8.5, 0); // copa del árbol del hogar
      const end = new THREE.Vector3(spot.x, spot.y + spot.height + 0.12, spot.z);
      const mid = start
        .clone()
        .lerp(end, 0.5)
        .add(new THREE.Vector3(0, 6, 0)); // arco elevado

      addInFlight(arrival.thoughtId);
      newFlights.push({
        thoughtId: arrival.thoughtId,
        areaName: namesByAreaId[arrival.areaId] || 'tu valle',
        color: flowerColor(arrival.sentimentScore),
        start,
        mid,
        end,
      });
    }

    if (newFlights.length > 0) {
      setFlights((prev) => [...prev, ...newFlights]);
    }
  }, [thoughtsByArea, centersByAreaId, namesByAreaId, addInFlight]);

  const handleDone = useCallback((flight: Flight) => {
    setFlights((prev) => prev.filter((f) => f.thoughtId !== flight.thoughtId));
    useAvatarStore.getState().showSpeech(`¡Un pensamiento floreció en ${flight.areaName}! 🌸`, 4500);
  }, []);

  return (
    <>
      {flights.map((f) => (
        <SeedMesh key={f.thoughtId} flight={f} onDone={handleDone} />
      ))}
    </>
  );
});

export default SeedFlights;

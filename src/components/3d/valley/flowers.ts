// ═══════════════════════════════════════════════════════════════════════
// FLOWERS — Colocación determinista de flores de pensamiento.
// Compartido entre ThoughtFlowers (render) y SeedFlights (animación de
// siembra): la semilla debe aterrizar exactamente donde brotará la flor.
// ═══════════════════════════════════════════════════════════════════════

import { terrainHeight, hashString, GARDEN_RADIUS } from './terrain';

/** Sentimiento → color de la flor (bioluminiscencia) */
export function flowerColor(score: number | null | undefined): string {
  const s = score ?? 0;
  if (s > 0.3) return '#ffd166'; // positivo → dorado cálido
  if (s < -0.3) return '#b395f5'; // reflexivo → violeta
  return '#7fc8f0'; // neutral → azul cielo
}

export interface FlowerSpot {
  x: number;
  z: number;
  /** Base del tallo (altura del terreno) */
  y: number;
  /** Altura del tallo */
  height: number;
  /** Fase de animación única (0..1) */
  phase: number;
}

/** Posición determinista de la flor de un pensamiento dentro de su jardín.
 *  La misma flor siempre crece en el mismo lugar. */
export function flowerSpot(thoughtId: string, center: [number, number]): FlowerSpot {
  const h = hashString(thoughtId);
  const angle = ((h % 3600) / 3600) * Math.PI * 2;
  // Anillo entre r=2.5 y el borde interior del jardín
  const radius = 2.5 + (((h >>> 8) % 1000) / 1000) * (GARDEN_RADIUS - 4);
  const x = center[0] + Math.cos(angle) * radius;
  const z = center[1] + Math.sin(angle) * radius;
  return {
    x,
    z,
    y: terrainHeight(x, z),
    height: 0.55 + (((h >>> 16) % 100) / 100) * 0.5,
    phase: ((h >>> 20) % 100) / 100,
  };
}

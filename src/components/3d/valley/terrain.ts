// ═══════════════════════════════════════════════════════════════════════
// TERRAIN — Función analítica de altura del valle + utilidades compartidas
//
// La altura es una función pura de (x, z): así el avatar, la cámara y
// cualquier objeto pueden conocer la altura exacta del suelo sin raycasts.
// ═══════════════════════════════════════════════════════════════════════

/** Feature flag: activa el mundo nuevo "El Valle" */
export const VALLEY_ENABLED = process.env.NEXT_PUBLIC_WORLD === 'valley';

/** Radio jugable del valle (después empiezan las montañas) */
export const VALLEY_RADIUS = 62;
/** Distancia de los jardines al Hogar */
export const GARDEN_RING_RADIUS = 28;
/** Radio de cada jardín */
export const GARDEN_RADIUS = 11;
/** Nivel del agua del río */
export const WATER_LEVEL = -0.55;

/** Cámara de overview del valle: baja y cercana (intimidad, no vista satelital) */
export const VALLEY_OVERVIEW = {
  position: [0, 11, GARDEN_RING_RADIUS + 18] as [number, number, number],
  lookAt: [0, 2, 0] as [number, number, number],
};

const RIVER_WIDTH = 6;

/** Curva central del río (z en función de x) — cruza el norte del valle */
export function riverCenterZ(x: number): number {
  return -42 + Math.sin(x * 0.045) * 7;
}

/** Altura del terreno en cualquier punto del mundo */
export function terrainHeight(x: number, z: number): number {
  // Colinas suaves
  let h =
    Math.sin(x * 0.045) * Math.cos(z * 0.052) * 1.1 +
    Math.sin(x * 0.11 + 2.3) * Math.sin(z * 0.09 + 1.1) * 0.45;

  // Cuenco: montañas que encierran el valle
  const d = Math.hypot(x, z);
  const rim = Math.max(0, d - VALLEY_RADIUS);
  h += rim * rim * 0.022;

  // Canal del río
  const dz = z - riverCenterZ(x);
  const channel = Math.exp(-(dz * dz) / (2 * RIVER_WIDTH * RIVER_WIDTH));
  h -= channel * 2.4;

  return h;
}

/** Posiciones de los jardines en anillo alrededor del Hogar.
 *  Offset de 45° para que ninguno caiga sobre el río (al norte). */
export function gardenPositions(count: number): [number, number][] {
  const positions: [number, number][] = [];
  for (let i = 0; i < count; i++) {
    const angle = (i / Math.max(count, 1)) * Math.PI * 2 + Math.PI / 4;
    positions.push([
      Math.cos(angle) * GARDEN_RING_RADIUS,
      Math.sin(angle) * GARDEN_RING_RADIUS,
    ]);
  }
  return positions;
}

// ─── RNG determinista (mismas posiciones en cada render/recarga) ────
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

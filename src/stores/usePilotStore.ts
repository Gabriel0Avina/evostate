import { create } from 'zustand';
import * as THREE from 'three';

// ─── Runtime mutable (no reactivo) ───────────────────────────────────
// Actualizado cada frame por PilotControls y leído por Avatar.
// Se mantiene fuera del estado de zustand para no provocar re-renders
// a 60fps.
export const pilotRuntime = {
  position: new THREE.Vector3(0, 2, 8),
  velocity: new THREE.Vector3(),
  heading: 0, // ángulo Y: forward = (sin h, 0, cos h)
  bank: 0, // inclinación lateral al girar
  initialized: false,
};

export type PilotMode = 'fly' | 'walk';

interface PilotState {
  isPiloting: boolean;
  /** Volando o caminando sobre el terreno (tecla C) */
  mode: PilotMode;
  enterPilot: () => void;
  exitPilot: () => void;
  togglePilot: () => void;
  toggleMode: () => void;
}

export const usePilotStore = create<PilotState>()((set, get) => ({
  isPiloting: false,
  mode: 'fly',
  enterPilot: () => set({ isPiloting: true }),
  exitPilot: () => set({ isPiloting: false }),
  togglePilot: () => set({ isPiloting: !get().isPiloting }),
  toggleMode: () => set({ mode: get().mode === 'fly' ? 'walk' : 'fly' }),
}));

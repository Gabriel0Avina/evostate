import { create } from 'zustand';
import type { ThoughtData } from '@/components/3d/ThoughtCrystal';

// Tarjeta de detalle que se abre al hacer click en una flor del valle
interface ThoughtDetailState {
  thought: ThoughtData | null;
  areaName: string | null;
  openDetail: (thought: ThoughtData, areaName: string) => void;
  closeDetail: () => void;
}

export const useThoughtDetailStore = create<ThoughtDetailState>()((set) => ({
  thought: null,
  areaName: null,
  openDetail: (thought, areaName) => set({ thought, areaName }),
  closeDetail: () => set({ thought: null, areaName: null }),
}));

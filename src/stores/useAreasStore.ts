import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

export interface AreaItem {
  id: string;
  name: string;
  icon: string;
  color: string;
  description?: string | null;
  sortOrder: number;
  isActive: boolean;
}

export interface SubAreaItem {
  id: string;
  areaId: string;
  name: string;
  icon?: string | null;
  sortOrder: number;
}

interface AreasState {
  areas: AreaItem[];
  subAreas: SubAreaItem[];
  selectedAreaId: string | null;
  setAreas: (areas: AreaItem[]) => void;
  setSubAreas: (subAreas: SubAreaItem[]) => void;
  addArea: (area: AreaItem) => void;
  updateArea: (id: string, data: Partial<AreaItem>) => void;
  removeArea: (id: string) => void;
  addSubArea: (subArea: SubAreaItem) => void;
  removeSubArea: (id: string) => void;
  selectArea: (id: string | null) => void;
}

export const useAreasStore = create<AreasState>()(
  persist(
    (set) => ({
      areas: [],
      subAreas: [],
      selectedAreaId: null,
      setAreas: (areas) => set({ areas }),
      setSubAreas: (subAreas) => set({ subAreas }),
      addArea: (area) => set((s) => ({ areas: [...s.areas, area] })),
      updateArea: (id, data) =>
        set((s) => ({
          areas: s.areas.map((a) => (a.id === id ? { ...a, ...data } : a)),
        })),
      removeArea: (id) =>
        set((s) => ({
          areas: s.areas.filter((a) => a.id !== id),
          subAreas: s.subAreas.filter((sa) => sa.areaId !== id),
        })),
      addSubArea: (subArea) =>
        set((s) => ({ subAreas: [...s.subAreas, subArea] })),
      removeSubArea: (id) =>
        set((s) => ({ subAreas: s.subAreas.filter((sa) => sa.id !== id) })),
      selectArea: (id) => set({ selectedAreaId: id }),
    }),
    {
      name: 'evostate-areas',
      storage: createJSONStorage(() => {
        if (typeof window !== 'undefined') return localStorage;
        return { getItem: () => null, setItem: () => {}, removeItem: () => {} };
      }),
      partialize: (state) => ({
        areas: state.areas,
        subAreas: state.subAreas,
      }),
    }
  )
);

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
  fetchAreas: (token: string) => Promise<void>;
  createArea: (token: string, data: { name: string; icon: string; color: string; description?: string }) => Promise<AreaItem | null>;
  deleteArea: (token: string, id: string) => Promise<boolean>;
}

export const useAreasStore = create<AreasState>()(
  persist(
    (set, get) => ({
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

      fetchAreas: async (token: string) => {
        try {
          const [areasRes, subAreasRes] = await Promise.all([
            fetch('/api/areas', { headers: { Authorization: `Bearer ${token}` } }),
            fetch('/api/subareas', { headers: { Authorization: `Bearer ${token}` } }),
          ]);
          if (areasRes.ok) {
            const data = await areasRes.json();
            set({ areas: data.areas ?? [] });
          }
          if (subAreasRes.ok) {
            const data = await subAreasRes.json();
            set({ subAreas: data.subAreas ?? [] });
          }
        } catch (err) {
          console.error('[useAreasStore] fetchAreas error:', err);
        }
      },

      createArea: async (token, areaData) => {
        try {
          const res = await fetch('/api/areas', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify(areaData),
          });
          if (!res.ok) return null;
          const data = await res.json();
          const area = data.area as AreaItem;
          get().addArea(area);
          return area;
        } catch {
          return null;
        }
      },

      deleteArea: async (token, id) => {
        try {
          const res = await fetch(`/api/areas?id=${id}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${token}` },
          });
          if (res.ok) {
            get().removeArea(id);
            return true;
          }
          return false;
        } catch {
          return false;
        }
      },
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

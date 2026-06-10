import { create } from 'zustand';

export interface ThoughtItem {
  id: string;
  content: string;
  areaId?: string | null;
  subAreaId?: string | null;
  sentiment?: string | null;
  sentimentScore?: number | null;
  classificationConfidence?: number | null;
  createdAt: string;
}

interface ThoughtsState {
  thoughts: ThoughtItem[];
  setThoughts: (thoughts: ThoughtItem[]) => void;
  addThought: (thought: ThoughtItem) => void;
  updateThought: (id: string, data: Partial<ThoughtItem>) => void;
  deleteThought: (id: string) => void;
  clear: () => void;
}

export const useThoughtsStore = create<ThoughtsState>((set) => ({
  thoughts: [],
  setThoughts: (thoughts) => set({ thoughts }),
  addThought: (thought) =>
    set((s) => ({ thoughts: [thought, ...s.thoughts] })),
  updateThought: (id, data) =>
    set((s) => ({
      thoughts: s.thoughts.map((t) => (t.id === id ? { ...t, ...data } : t)),
    })),
  deleteThought: (id) =>
    set((s) => ({ thoughts: s.thoughts.filter((t) => t.id !== id) })),
  clear: () => set({ thoughts: [] }),
}));

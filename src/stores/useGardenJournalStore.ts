import { create } from 'zustand';

// Estado del modal "Diario del jardín" (escribir pensamientos in situ).
// Vive en un store para que useNavigation pueda cerrarlo con ESC antes
// de retroceder la navegación.
interface GardenJournalState {
  isOpen: boolean;
  /** Última área para la que se auto-abrió (evita reabrir al cerrar) */
  lastAutoAreaId: string | null;
  open: () => void;
  close: () => void;
  setLastAutoAreaId: (areaId: string | null) => void;
}

export const useGardenJournalStore = create<GardenJournalState>()((set) => ({
  isOpen: false,
  lastAutoAreaId: null,
  open: () => set({ isOpen: true }),
  close: () => set({ isOpen: false }),
  setLastAutoAreaId: (areaId) => set({ lastAutoAreaId: areaId }),
}));

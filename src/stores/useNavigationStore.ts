import { create } from 'zustand';
import { VALLEY_ENABLED, VALLEY_OVERVIEW } from '@/components/3d/valley/terrain';

// ─── Types ───────────────────────────────────────────────────────────
export type NavigationView = 'overview' | 'area' | 'thought';

export interface CameraTarget {
  position: [number, number, number];
  lookAt: [number, number, number];
}

export interface NavigationHistoryEntry {
  view: NavigationView;
  areaId: string | null;
  areaName: string | null;
  thoughtId: string | null;
  thoughtPreview: string | null;
  cameraTarget: CameraTarget;
}

interface NavigationState {
  // Current view state
  view: NavigationView;
  selectedAreaId: string | null;
  selectedThoughtId: string | null;
  selectedAreaName: string | null;
  selectedThoughtPreview: string | null;
  isTransitioning: boolean;
  transitionProgress: number; // 0 → 1
  cameraTarget: CameraTarget;

  // Navigation history
  history: NavigationHistoryEntry[];

  // Actions
  navigateToOverview: () => void;
  navigateToArea: (areaId: string, areaName: string, islandPosition: [number, number, number]) => void;
  navigateToThought: (thoughtId: string, thoughtPreview: string, crystalPosition: [number, number, number]) => void;
  setTransitioning: (value: boolean) => void;
  setTransitionProgress: (progress: number) => void;
  goBack: () => void;
  cancelTransition: () => void;
}

// ─── Default camera positions ────────────────────────────────────────
const OVERVIEW_CAMERA: CameraTarget = VALLEY_ENABLED
  ? VALLEY_OVERVIEW
  : {
      position: [0, 15, 25],
      lookAt: [0, 0, 0],
    };

function areaCameraTarget(islandPos: [number, number, number]): CameraTarget {
  return {
    position: [islandPos[0] + 5, islandPos[1] + 3, islandPos[2] + 5],
    lookAt: [islandPos[0], islandPos[1], islandPos[2]],
  };
}

function thoughtCameraTarget(crystalPos: [number, number, number]): CameraTarget {
  return {
    position: [crystalPos[0] + 2, crystalPos[1] + 1, crystalPos[2] + 2],
    lookAt: [crystalPos[0], crystalPos[1], crystalPos[2]],
  };
}

// ─── Store ───────────────────────────────────────────────────────────
export const useNavigationStore = create<NavigationState>()((set, get) => ({
  view: 'overview',
  selectedAreaId: null,
  selectedThoughtId: null,
  selectedAreaName: null,
  selectedThoughtPreview: null,
  isTransitioning: false,
  transitionProgress: 0,
  cameraTarget: OVERVIEW_CAMERA,
  history: [],

  navigateToOverview: () => {
    const state = get();
    if (state.isTransitioning) return;
    // Push current state to history
    const entry: NavigationHistoryEntry = {
      view: state.view,
      areaId: state.selectedAreaId,
      areaName: state.selectedAreaName,
      thoughtId: state.selectedThoughtId,
      thoughtPreview: state.selectedThoughtPreview,
      cameraTarget: state.cameraTarget,
    };
    set({
      history: [...state.history, entry],
      view: 'overview',
      selectedAreaId: null,
      selectedThoughtId: null,
      selectedAreaName: null,
      selectedThoughtPreview: null,
      isTransitioning: true,
      transitionProgress: 0,
      cameraTarget: OVERVIEW_CAMERA,
    });
  },

  navigateToArea: (areaId, areaName, islandPosition) => {
    const state = get();
    if (state.isTransitioning) return;
    const entry: NavigationHistoryEntry = {
      view: state.view,
      areaId: state.selectedAreaId,
      areaName: state.selectedAreaName,
      thoughtId: state.selectedThoughtId,
      thoughtPreview: state.selectedThoughtPreview,
      cameraTarget: state.cameraTarget,
    };
    set({
      history: [...state.history, entry],
      view: 'area',
      selectedAreaId: areaId,
      selectedAreaName: areaName,
      selectedThoughtId: null,
      selectedThoughtPreview: null,
      isTransitioning: true,
      transitionProgress: 0,
      cameraTarget: areaCameraTarget(islandPosition),
    });
  },

  navigateToThought: (thoughtId, thoughtPreview, crystalPosition) => {
    const state = get();
    if (state.isTransitioning) return;
    const entry: NavigationHistoryEntry = {
      view: state.view,
      areaId: state.selectedAreaId,
      areaName: state.selectedAreaName,
      thoughtId: state.selectedThoughtId,
      thoughtPreview: state.selectedThoughtPreview,
      cameraTarget: state.cameraTarget,
    };
    set({
      history: [...state.history, entry],
      view: 'thought',
      selectedThoughtId: thoughtId,
      selectedThoughtPreview: thoughtPreview,
      isTransitioning: true,
      transitionProgress: 0,
      cameraTarget: thoughtCameraTarget(crystalPosition),
    });
  },

  setTransitioning: (value) => set({ isTransitioning: value }),
  setTransitionProgress: (progress) => set({ transitionProgress: progress }),

  goBack: () => {
    const state = get();
    if (state.isTransitioning) return;
    const history = [...state.history];
    const prev = history.pop();
    if (!prev) {
      // At root, go to overview
      if (state.view !== 'overview') {
        set({
          view: 'overview',
          selectedAreaId: null,
          selectedThoughtId: null,
          selectedAreaName: null,
          selectedThoughtPreview: null,
          isTransitioning: true,
          transitionProgress: 0,
          cameraTarget: OVERVIEW_CAMERA,
          history: [],
        });
      }
      return;
    }
    set({
      history,
      view: prev.view,
      selectedAreaId: prev.areaId,
      selectedAreaName: prev.areaName,
      selectedThoughtId: prev.thoughtId,
      selectedThoughtPreview: prev.thoughtPreview,
      isTransitioning: true,
      transitionProgress: 0,
      cameraTarget: prev.cameraTarget,
    });
  },

  cancelTransition: () => {
    set({ isTransitioning: false, transitionProgress: 1 });
  },
}));

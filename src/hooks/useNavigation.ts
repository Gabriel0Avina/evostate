'use client';

import { useEffect, useCallback } from 'react';
import { useNavigationStore } from '@/stores/useNavigationStore';
import { usePilotStore } from '@/stores/usePilotStore';
import { useGardenJournalStore } from '@/stores/useGardenJournalStore';

/**
 * Hook that encapsulates navigation logic with keyboard support.
 * - ESC: go back / cancel transition
 * - Provides goToArea, goToOverview, goBack functions
 */
export function useNavigation() {
  const {
    view,
    selectedAreaId,
    selectedThoughtId,
    selectedAreaName,
    selectedThoughtPreview,
    isTransitioning,
    transitionProgress,
    navigateToOverview,
    navigateToArea,
    navigateToThought,
    goBack,
    cancelTransition,
  } = useNavigationStore();

  // Keyboard handler
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        // Prioridad 1: cerrar el diario del jardín si está abierto
        if (useGardenJournalStore.getState().isOpen) {
          useGardenJournalStore.getState().close();
          return;
        }
        // Prioridad 2: el modo piloto — ESC suelta a Evo
        if (usePilotStore.getState().isPiloting) {
          usePilotStore.getState().exitPilot();
          return;
        }
        if (isTransitioning) {
          cancelTransition();
        } else if (view !== 'overview') {
          goBack();
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isTransitioning, view, goBack, cancelTransition]);

  const goToArea = useCallback(
    (areaId: string, areaName: string, position: [number, number, number]) => {
      navigateToArea(areaId, areaName, position);
    },
    [navigateToArea]
  );

  const goToThought = useCallback(
    (thoughtId: string, preview: string, position: [number, number, number]) => {
      navigateToThought(thoughtId, preview, position);
    },
    [navigateToThought]
  );

  const goToOverview = useCallback(() => {
    navigateToOverview();
  }, [navigateToOverview]);

  return {
    view,
    selectedAreaId,
    selectedThoughtId,
    selectedAreaName,
    selectedThoughtPreview,
    isTransitioning,
    transitionProgress,
    goToArea,
    goToThought,
    goToOverview,
    goBack,
  };
}

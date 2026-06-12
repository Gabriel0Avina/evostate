'use client';

import { useCallback } from 'react';
import { useAreasStore } from '@/stores/useAreasStore';
import { useNavigationStore } from '@/stores/useNavigationStore';
import { useThoughtDetailStore } from '@/stores/useThoughtDetailStore';
import { gardenPositions } from '@/components/3d/valley/terrain';
import { flowerSpot } from '@/components/3d/valley/flowers';
import type { ThoughtData } from '@/components/3d/ThoughtCrystal';

export interface VisitableThought extends ThoughtData {
  areaId?: string | null;
}

/**
 * Viajar a un pensamiento: vuela la cámara hasta su flor en el jardín
 * correspondiente y abre la tarjeta de detalle.
 * Devuelve false si el pensamiento no tiene jardín (sin clasificar).
 */
export function useVisitThought() {
  const areas = useAreasStore((s) => s.areas);
  const navigateToThought = useNavigationStore((s) => s.navigateToThought);
  const openDetail = useThoughtDetailStore((s) => s.openDetail);

  return useCallback(
    (thought: VisitableThought): boolean => {
      if (!thought.areaId) return false;
      const active = areas.filter((a) => a.isActive);
      const idx = active.findIndex((a) => a.id === thought.areaId);
      if (idx === -1) return false;

      const center = gardenPositions(active.length)[idx];
      const spot = flowerSpot(thought.id, center);
      const preview =
        thought.content.length > 30 ? thought.content.slice(0, 30) + '…' : thought.content;

      navigateToThought(thought.id, preview, [spot.x, spot.y + spot.height + 0.12, spot.z]);
      openDetail(thought, active[idx].name);
      return true;
    },
    [areas, navigateToThought, openDetail]
  );
}

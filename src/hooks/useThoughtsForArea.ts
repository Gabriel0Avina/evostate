'use client';

import { useMemo } from 'react';
import { useThoughtsStore, type ThoughtItem } from '@/stores/useThoughtsStore';
import type { ThoughtData } from '@/components/3d/ThoughtCrystal';

/**
 * Hook that returns thoughts for a specific area, sorted by date (most recent first).
 * Maps ThoughtItem → ThoughtData for use in the 3D crystal visualization.
 */
export function useThoughtsForArea(areaId: string | null): ThoughtData[] {
  const thoughts = useThoughtsStore((s) => s.thoughts);

  return useMemo(() => {
    if (!areaId) return [];

    return thoughts
      .filter((t: ThoughtItem) => t.areaId === areaId)
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      )
      .map(
        (t): ThoughtData => ({
          id: t.id,
          content: t.content,
          sentiment: t.sentiment,
          sentimentScore: t.sentimentScore,
          createdAt: t.createdAt,
        }),
      );
  }, [thoughts, areaId]);
}

/**
 * Returns a map of areaId → ThoughtData[] for all areas at once.
 * Efficient for rendering multiple islands with their crystals.
 */
export function useThoughtsByArea(): Record<string, ThoughtData[]> {
  const thoughts = useThoughtsStore((s) => s.thoughts);

  return useMemo(() => {
    const map: Record<string, ThoughtData[]> = {};

    for (const t of thoughts) {
      const areaId = t.areaId;
      if (!areaId) continue;

      if (!map[areaId]) map[areaId] = [];
      map[areaId].push({
        id: t.id,
        content: t.content,
        sentiment: t.sentiment,
        sentimentScore: t.sentimentScore,
        createdAt: t.createdAt,
      });
    }

    // Sort each area's thoughts by date descending
    for (const key of Object.keys(map)) {
      map[key].sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
    }

    return map;
  }, [thoughts]);
}

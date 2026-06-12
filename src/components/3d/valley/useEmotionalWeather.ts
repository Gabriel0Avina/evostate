'use client';

import { useMemo } from 'react';
import { useThoughtsStore } from '@/stores/useThoughtsStore';

/**
 * Clima emocional del valle: 0..1 según el sentimiento promedio de tus
 * pensamientos de los últimos 7 días. 0 = días grises, 1 = días luminosos.
 * Sin datos recientes, el valle amanece cálido por defecto.
 */
export function useEmotionalWeather(): number {
  const thoughts = useThoughtsStore((s) => s.thoughts);

  return useMemo(() => {
    const cutoff = Date.now() - 7 * 86400000;
    const recent = thoughts.filter(
      (t) => new Date(t.createdAt).getTime() > cutoff && t.sentimentScore != null
    );
    if (recent.length === 0) return 0.75;
    const avg = recent.reduce((sum, t) => sum + (t.sentimentScore || 0), 0) / recent.length;
    // avg ∈ [-1, 1] → mood ∈ [0.1, 0.97]
    return Math.min(0.97, Math.max(0.1, 0.55 + avg * 0.45));
  }, [thoughts]);
}

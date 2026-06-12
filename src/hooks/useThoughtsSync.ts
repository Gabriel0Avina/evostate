'use client';

import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '@/stores/useAuthStore';
import { useThoughtsStore, type ThoughtItem } from '@/stores/useThoughtsStore';

/**
 * Carga los pensamientos del usuario desde la BD y los sincroniza al
 * store global. Sin esto, las flores del valle solo existían para los
 * pensamientos escritos durante la sesión actual (se perdían al recargar).
 *
 * Usa la queryKey ['thoughts', ...] que useChat invalida tras cada envío,
 * así el store se mantiene al día automáticamente.
 */
export function useThoughtsSync() {
  const { user } = useAuthStore();
  const setThoughts = useThoughtsStore((s) => s.setThoughts);

  const { data } = useQuery<ThoughtItem[]>({
    queryKey: ['thoughts', user?.id],
    queryFn: async () => {
      const res = await fetch('/api/thoughts');
      if (!res.ok) return [];
      const json = await res.json();
      return (json.thoughts ?? []) as ThoughtItem[];
    },
    enabled: !!user?.id,
    staleTime: 1000 * 60,
  });

  useEffect(() => {
    if (data) setThoughts(data);
  }, [data, setThoughts]);
}

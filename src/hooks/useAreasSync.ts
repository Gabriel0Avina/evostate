'use client';

import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '@/stores/useAuthStore';
import { useAreasStore, type AreaItem } from '@/stores/useAreasStore';

/**
 * Carga las áreas del usuario desde la BD al store global.
 * Sin esto, las áreas solo existían si te registraste en este navegador
 * (el signup las guardaba en localStorage): en otro dispositivo el valle
 * quedaba en modo demo para siempre.
 */
export function useAreasSync() {
  const { user } = useAuthStore();
  const setAreas = useAreasStore((s) => s.setAreas);

  const { data } = useQuery<AreaItem[]>({
    queryKey: ['areas', user?.id],
    queryFn: async () => {
      const res = await fetch('/api/areas');
      if (!res.ok) return [];
      const json = await res.json();
      return (json.areas ?? []) as AreaItem[];
    },
    enabled: !!user?.id,
    staleTime: 1000 * 60 * 5,
  });

  useEffect(() => {
    if (data && data.length > 0) setAreas(data);
  }, [data, setAreas]);
}

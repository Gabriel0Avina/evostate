'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '@/stores/useAuthStore';
import { useAreasStore, type AreaItem } from '@/stores/useAreasStore';

export function useAreas() {
  const { token } = useAuthStore();
  const { areas, subAreas, setAreas, setSubAreas, addArea, removeArea, updateArea } =
    useAreasStore();
  const queryClient = useQueryClient();

  const headers = (): HeadersInit => ({
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  });

  // Fetch areas
  const { isLoading, error, refetch } = useQuery<AreaItem[]>({
    queryKey: ['areas', token],
    queryFn: async () => {
      if (!token) return [];
      const [areasRes, subAreasRes] = await Promise.all([
        fetch('/api/areas', { headers: headers() }),
        fetch('/api/subareas', { headers: headers() }),
      ]);
      const areasData = areasRes.ok ? await areasRes.json() : { areas: [] };
      const subAreasData = subAreasRes.ok ? await subAreasRes.json() : { subAreas: [] };
      setAreas(areasData.areas ?? []);
      setSubAreas(subAreasData.subAreas ?? []);
      return areasData.areas ?? [];
    },
    enabled: !!token,
    staleTime: 1000 * 60 * 5,
  });

  // Create area
  const createMutation = useMutation({
    mutationFn: async (data: { name: string; icon: string; color: string; description?: string }) => {
      const res = await fetch('/api/areas', {
        method: 'POST',
        headers: headers(),
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error('Error al crear área');
      const result = await res.json();
      addArea(result.area);
      return result.area;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['areas'] }),
  });

  // Delete area
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/areas?id=${id}`, {
        method: 'DELETE',
        headers: headers(),
      });
      if (!res.ok) throw new Error('Error al eliminar área');
      removeArea(id);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['areas'] }),
  });

  return {
    areas,
    subAreas,
    isLoading,
    error: error?.message ?? null,
    refetch,
    createArea: createMutation.mutateAsync,
    deleteArea: deleteMutation.mutateAsync,
    updateArea,
  };
}

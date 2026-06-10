'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '@/stores/useAuthStore';

export interface Thought {
  id: string;
  content: string;
  areaId?: string;
  subAreaId?: string;
  areaName?: string;
  subAreaName?: string;
  sentiment?: string;
  sentimentScore?: number;
  classificationConfidence?: number;
  createdAt: string;
}

interface CreateThoughtInput {
  content: string;
  areaId?: string;
  subAreaId?: string;
}

interface UpdateThoughtInput {
  id: string;
  content?: string;
  areaId?: string;
  subAreaId?: string;
}

export function useThoughts(areaId?: string) {
  // La sesión viaja en una cookie httpOnly; no se necesita header de auth
  const { user } = useAuthStore();
  const queryClient = useQueryClient();

  const headers = (): HeadersInit => ({
    'Content-Type': 'application/json',
  });

  // Fetch thoughts
  const {
    data: thoughts = [],
    isLoading,
    error,
    refetch,
  } = useQuery<Thought[]>({
    queryKey: ['thoughts', user?.id, areaId],
    queryFn: async () => {
      if (!user?.id) return [];
      const params = new URLSearchParams();
      if (areaId) params.append('areaId', areaId);
      const res = await fetch(`/api/thoughts?${params}`);
      if (!res.ok) return [];
      const data = await res.json();
      return (data.thoughts ?? data.data ?? []) as Thought[];
    },
    enabled: !!user?.id,
    staleTime: 1000 * 60 * 2,
  });

  // Create thought
  const createMutation = useMutation({
    mutationFn: async (input: CreateThoughtInput) => {
      const res = await fetch('/api/thoughts', {
        method: 'POST',
        headers: headers(),
        body: JSON.stringify({ ...input, userId: user?.id }),
      });
      if (!res.ok) throw new Error('Error al crear pensamiento');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['thoughts'] });
    },
  });

  // Update thought
  const updateMutation = useMutation({
    mutationFn: async (input: UpdateThoughtInput) => {
      const res = await fetch(`/api/thoughts`, {
        method: 'PUT',
        headers: headers(),
        body: JSON.stringify({ ...input, userId: user?.id }),
      });
      if (!res.ok) throw new Error('Error al actualizar pensamiento');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['thoughts'] });
    },
  });

  // Delete thought
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/thoughts?id=${id}`, {
        method: 'DELETE',
        headers: headers(),
      });
      if (!res.ok) throw new Error('Error al eliminar pensamiento');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['thoughts'] });
    },
  });

  return {
    thoughts,
    isLoading,
    error: error?.message ?? null,
    refetch,
    createThought: createMutation.mutateAsync,
    isCreating: createMutation.isPending,
    updateThought: updateMutation.mutateAsync,
    isUpdating: updateMutation.isPending,
    deleteThought: deleteMutation.mutateAsync,
    isDeleting: deleteMutation.isPending,
  };
}

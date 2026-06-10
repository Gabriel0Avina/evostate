'use client';

import { useState, useEffect, useCallback } from 'react';
import { useAuthStore } from '@/stores/useAuthStore';

export interface ProactiveState {
  /** Mensaje de bienvenida proactivo de Evo */
  welcomeMessage: string | null;
  /** Pregunta de seguimiento después de una respuesta */
  followUpQuestion: string | null;
  /** Áreas inactivas detectadas */
  inactiveAreaMessages: string[];
  /** Si se debe mostrar el mensaje proactivo */
  showProactive: boolean;
  /** Si está cargando */
  loading: boolean;
  /** Descartar el mensaje proactivo actual */
  dismissProactive: () => void;
  /** Descartar follow-up */
  dismissFollowUp: () => void;
  /** Establecer un follow-up question */
  setFollowUp: (question: string | null) => void;
  /** Refetch proactive data */
  fetchProactive: () => Promise<void>;
}

export function useProactive(): ProactiveState {
  const [welcomeMessage, setWelcomeMessage] = useState<string | null>(null);
  const [followUpQuestion, setFollowUpQuestion] = useState<string | null>(null);
  const [inactiveAreaMessages, setInactiveAreaMessages] = useState<string[]>([]);
  const [showProactive, setShowProactive] = useState(false);
  const [loading, setLoading] = useState(false);
  const [hasFetched, setHasFetched] = useState(false);
  // La sesión viaja en una cookie httpOnly; no se necesita header de auth
  const { user } = useAuthStore();

  const fetchProactive = useCallback(async () => {
    if (!user?.id) return;

    setLoading(true);
    try {
      const res = await fetch('/api/proactive');

      if (!res.ok) {
        console.warn('[useProactive] Failed to fetch proactive data');
        return;
      }

      const data = await res.json();

      if (data.welcomeMessage) {
        setWelcomeMessage(data.welcomeMessage);
        setShowProactive(true);
      }

      if (data.inactiveAreas && data.inactiveAreas.length > 0) {
        setInactiveAreaMessages(
          data.inactiveAreas.map((a: { message: string }) => a.message)
        );
      }
    } catch (err) {
      console.error('[useProactive] Error:', err);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  // Fetch proactive on mount (once)
  useEffect(() => {
    if (!hasFetched && user?.id) {
      setHasFetched(true);
      fetchProactive();
    }
  }, [hasFetched, user?.id, fetchProactive]);

  const dismissProactive = useCallback(() => {
    setShowProactive(false);
    setWelcomeMessage(null);
  }, []);

  const dismissFollowUp = useCallback(() => {
    setFollowUpQuestion(null);
  }, []);

  const setFollowUp = useCallback((question: string | null) => {
    setFollowUpQuestion(question);
  }, []);

  return {
    welcomeMessage,
    followUpQuestion,
    inactiveAreaMessages,
    showProactive,
    loading,
    dismissProactive,
    dismissFollowUp,
    setFollowUp,
    fetchProactive,
  };
}

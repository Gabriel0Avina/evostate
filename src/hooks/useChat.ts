'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '@/stores/useAuthStore';
import { useAvatarStore } from '@/stores/useAvatarStore';
import { useThoughtsStore } from '@/stores/useThoughtsStore';
import { useAreasStore } from '@/stores/useAreasStore';
import type { AvatarState } from '@/lib/constants';

const META_MARKER = '\n\n<<<META>>>';
const ERROR_MARKER = '\n\n<<<ERROR>>>';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  thoughtId?: string;
  /** Área a la que pertenece este mensaje (hilo de conversación) */
  areaId?: string | null;
  classification?: {
    area: string;
    confidence: number;
  };
  sentiment?: {
    label: string;
    score: number;
  };
  timestamp: Date;
}

interface StreamMeta {
  thoughtId: string;
  classification?: {
    areaId: string;
    areaName: string;
    subAreaId?: string;
    subAreaName?: string;
    confidence: number;
  };
  sentiment?: {
    label: string;
    score: number;
    avatarState?: string;
  };
  followUp?: { question: string; type: string };
}

export interface SendMessageOptions {
  /** Siembra el pensamiento directo en esta área (escrito desde su jardín) */
  forcedAreaId?: string;
}

interface UseChatReturn {
  messages: ChatMessage[];
  loading: boolean;
  error: string | null;
  sendMessage: (content: string, options?: SendMessageOptions) => Promise<void>;
  loadHistory: () => void;
  clearError: () => void;
  isLoadingHistory: boolean;
  lastFollowUp: { question: string; type: string } | null;
  clearFollowUp: () => void;
  reclassifyMessage: (messageId: string, thoughtId: string, areaId: string | null) => Promise<void>;
}

let messageIdCounter = 0;
function generateId(): string {
  messageIdCounter += 1;
  return `msg_${Date.now()}_${messageIdCounter}`;
}

export function useChat(): UseChatReturn {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastFollowUp, setLastFollowUp] = useState<{ question: string; type: string } | null>(null);
  // La sesión viaja en una cookie httpOnly; no se necesita header de auth
  const { user } = useAuthStore();
  const { setState: setAvatarState } = useAvatarStore();
  const { addThought } = useThoughtsStore();
  const queryClient = useQueryClient();
  const abortRef = useRef<AbortController | null>(null);

  // Load chat history
  const { isLoading: isLoadingHistory, refetch: loadHistory, data: cachedHistory } = useQuery({
    queryKey: ['chatHistory', user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      const res = await fetch('/api/chat');
      if (!res.ok) return [];
      const data = await res.json();
      const history: ChatMessage[] = (data.messages ?? []).map(
        (m: Record<string, unknown>) => ({
          id: (m.id as string) || generateId(),
          role: m.role as 'user' | 'assistant',
          content: m.content as string,
          thoughtId: (m.thoughtId as string) || undefined,
          areaId: (m.areaId as string | null) ?? null,
          classification: m.classification as ChatMessage['classification'] | undefined,
          sentiment: m.sentiment as ChatMessage['sentiment'] | undefined,
          timestamp: new Date(m.createdAt as string),
        })
      );
      setMessages(history);
      return history;
    },
    enabled: !!user?.id,
    staleTime: 1000 * 60 * 5,
  });

  // Al remontar (ej. reabrir el chat flotante) la query devuelve caché sin
  // re-ejecutar queryFn: sincronizar el estado local desde la caché.
  useEffect(() => {
    if (cachedHistory && cachedHistory.length > 0) {
      setMessages((prev) => (prev.length === 0 ? cachedHistory : prev));
    }
  }, [cachedHistory]);

  const sendMessage = useCallback(
    async (content: string, options?: SendMessageOptions) => {
      if (!content.trim() || loading) return;
      setError(null);
      setLoading(true);

      const userMsg: ChatMessage = {
        id: generateId(),
        role: 'user',
        content: content.trim(),
        // Si se escribe desde un hilo de área, pertenece a ese hilo desde ya
        areaId: options?.forcedAreaId ?? null,
        timestamp: new Date(),
      };
      const assistantId = generateId();
      // Add user message immediately; assistant message added on first streamed char
      setMessages((prev) => [...prev, userMsg]);

      try {
        abortRef.current = new AbortController();
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: content.trim(),
            ...(options?.forcedAreaId ? { forcedAreaId: options.forcedAreaId } : {}),
          }),
          signal: abortRef.current.signal,
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(
            (errData as Record<string, string>).error || 'Error al enviar el mensaje'
          );
        }

        if (!res.body) throw new Error('No response body');

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let accumulated = '';
        let assistantAdded = false;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value, { stream: true });
          accumulated += chunk;

          const metaIdx = accumulated.indexOf(META_MARKER);
          const errorIdx = accumulated.indexOf(ERROR_MARKER);

          if (metaIdx !== -1) {
            // Stream complete — extract text and metadata
            const text = accumulated.slice(0, metaIdx).trim();
            const metaStr = accumulated.slice(metaIdx + META_MARKER.length);

            try {
              const meta = JSON.parse(metaStr) as StreamMeta;
              const metaAreaId = meta.classification?.areaId ?? options?.forcedAreaId ?? null;
              const metaClassification = meta.classification
                ? { area: meta.classification.areaName, confidence: meta.classification.confidence }
                : undefined;

              setMessages((prev) => {
                const existing = prev.find((m) => m.id === assistantId);
                const updated: ChatMessage = {
                  id: assistantId,
                  role: 'assistant',
                  content: text,
                  thoughtId: meta.thoughtId,
                  areaId: metaAreaId,
                  classification: metaClassification,
                  sentiment: meta.sentiment
                    ? { label: meta.sentiment.label, score: meta.sentiment.score }
                    : undefined,
                  timestamp: existing?.timestamp ?? new Date(),
                };
                const withAssistant = existing
                  ? prev.map((m) => (m.id === assistantId ? updated : m))
                  : [...prev, updated];
                // El mensaje del usuario también recibe su clasificación
                // (hilo, etiqueta de área y opción de corregirla)
                return withAssistant.map((m) =>
                  m.id === userMsg.id
                    ? { ...m, thoughtId: meta.thoughtId, areaId: metaAreaId, classification: metaClassification }
                    : m
                );
              });

              if (meta.sentiment?.avatarState) {
                setAvatarState(meta.sentiment.avatarState as AvatarState);
              }

              if (meta.thoughtId) {
                addThought({
                  id: meta.thoughtId,
                  content: content.trim(),
                  areaId: meta.classification?.areaId ?? null,
                  subAreaId: meta.classification?.subAreaId ?? null,
                  sentiment: meta.sentiment?.label ?? null,
                  sentimentScore: meta.sentiment?.score ?? null,
                  classificationConfidence: meta.classification?.confidence ?? null,
                  createdAt: new Date().toISOString(),
                });
              }

              if (meta.followUp?.question) {
                setLastFollowUp({ question: meta.followUp.question, type: meta.followUp.type });
              } else {
                setLastFollowUp(null);
              }

              queryClient.invalidateQueries({ queryKey: ['thoughts'] });
              // Sincronizar otras instancias del chat (panel ↔ diario del jardín)
              queryClient.invalidateQueries({ queryKey: ['chatHistory'] });
            } catch {
              // JSON parse failed — show whatever text we got
            }
            break;
          } else if (errorIdx !== -1) {
            throw new Error('Error al procesar el mensaje');
          } else {
            // Still streaming — update content in real time
            const displayText = accumulated.trim();
            if (!displayText) continue;

            if (!assistantAdded) {
              assistantAdded = true;
              setMessages((prev) => [
                ...prev,
                {
                  id: assistantId,
                  role: 'assistant',
                  content: displayText,
                  areaId: options?.forcedAreaId ?? null,
                  timestamp: new Date(),
                },
              ]);
            } else {
              setMessages((prev) =>
                prev.map((m) => (m.id === assistantId ? { ...m, content: displayText } : m))
              );
            }
          }
        }
      } catch (err) {
        if (err instanceof Error && err.name !== 'AbortError') {
          setError(err.message);
          setMessages((prev) => {
            const hasAssistant = prev.some((m) => m.id === assistantId);
            const errMsg: ChatMessage = {
              id: assistantId,
              role: 'assistant',
              content: 'Lo siento, hubo un error al procesar tu mensaje. Intenta de nuevo.',
              timestamp: new Date(),
            };
            return hasAssistant
              ? prev.map((m) => (m.id === assistantId ? errMsg : m))
              : [...prev, errMsg];
          });
        }
      } finally {
        setLoading(false);
      }
    },
    [loading, addThought, setAvatarState, queryClient]
  );

  const reclassifyMessage = useCallback(
    async (messageId: string, thoughtId: string, areaId: string | null) => {
      const area = areaId ? useAreasStore.getState().areas.find((a) => a.id === areaId) : null;

      // Optimistic update
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId
            ? {
                ...m,
                areaId: areaId ?? null,
                classification: area
                  ? { area: area.name, confidence: 1 }
                  : undefined,
              }
            : m
        )
      );

      try {
        await fetch('/api/thoughts', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: thoughtId, areaId, isManuallyClassified: true }),
        });
        queryClient.invalidateQueries({ queryKey: ['thoughts'] });
      } catch (err) {
        console.error('[reclassifyMessage] Error:', err);
      }
    },
    [queryClient]
  );

  const clearError = useCallback(() => setError(null), []);
  const clearFollowUp = useCallback(() => setLastFollowUp(null), []);

  return {
    messages,
    loading,
    error,
    sendMessage,
    loadHistory: () => {
      loadHistory();
    },
    clearError,
    isLoadingHistory,
    lastFollowUp,
    clearFollowUp,
    reclassifyMessage,
  };
}

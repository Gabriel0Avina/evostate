import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { AvatarState } from '@/lib/constants';

// ─── Extended avatar states (contextual) ──────────────────────────────
export type AvatarExpression =
  | 'neutral'
  | 'happy'
  | 'sad'
  | 'excited'
  | 'curious'
  | 'proud'
  | 'thoughtful'
  | 'encouraging'
  | 'greeting';

export type AvatarContext =
  | 'overview'
  | 'navigating'
  | 'area_ideas'
  | 'area_proyectos'
  | 'area_relaciones'
  | 'area_objetivos'
  | 'area_generic'
  | 'viewing_thought'
  | 'idle';

interface AvatarStoreState {
  // Core state
  state: AvatarState;
  previousState: AvatarState;
  expression: AvatarExpression;
  context: AvatarContext;
  isAnimating: boolean;
  isUserTyping: boolean;
  justReceivedMessage: boolean;

  // Speech bubble
  speechMessage: string | null;
  speechVisible: boolean;

  // Interaction
  isHovered: boolean;
  lastInteractionTime: number;
  clickCount: number;

  // Navigation context
  currentAreaName: string | null;
  currentAreaId: string | null;
  isFlying: boolean;

  // Actions
  setState: (state: AvatarState) => void;
  setExpression: (expression: AvatarExpression) => void;
  setContext: (context: AvatarContext) => void;
  triggerAnimation: () => void;
  setIsUserTyping: (typing: boolean) => void;
  triggerMessageReceived: () => void;
  showSpeech: (message: string, duration?: number) => void;
  hideSpeech: () => void;
  setHovered: (hovered: boolean) => void;
  setFlying: (flying: boolean) => void;
  setCurrentArea: (id: string | null, name: string | null) => void;
  recordInteraction: () => void;
}

export const useAvatarStore = create<AvatarStoreState>()(
  persist(
    (set, get) => ({
      state: 'neutral',
      previousState: 'neutral',
      expression: 'neutral',
      context: 'overview',
      isAnimating: false,
      isUserTyping: false,
      justReceivedMessage: false,
      speechMessage: null,
      speechVisible: false,
      isHovered: false,
      lastInteractionTime: Date.now(),
      clickCount: 0,
      currentAreaName: null,
      currentAreaId: null,
      isFlying: false,

      setState: (state) => {
        const current = get().state;
        set({ previousState: current, state, isAnimating: true });
        setTimeout(() => set({ isAnimating: false }), 600);
      },

      setExpression: (expression) => set({ expression }),

      setContext: (context) => set({ context }),

      triggerAnimation: () => {
        set({ isAnimating: true });
        setTimeout(() => set({ isAnimating: false }), 500);
      },

      setIsUserTyping: (typing) => set({ isUserTyping: typing }),

      triggerMessageReceived: () => {
        set({ justReceivedMessage: true });
        setTimeout(() => set({ justReceivedMessage: false }), 800);
      },

      showSpeech: (message, duration = 5000) => {
        set({ speechMessage: message, speechVisible: true });
        setTimeout(() => {
          set({ speechVisible: false });
          setTimeout(() => set({ speechMessage: null }), 500);
        }, duration);
      },

      hideSpeech: () => {
        set({ speechVisible: false });
        setTimeout(() => set({ speechMessage: null }), 500);
      },

      setHovered: (hovered) => set({ isHovered: hovered }),

      setFlying: (flying) => set({ isFlying: flying }),

      setCurrentArea: (id, name) => set({ currentAreaId: id, currentAreaName: name }),

      recordInteraction: () => set({ lastInteractionTime: Date.now(), clickCount: get().clickCount + 1 }),
    }),
    {
      name: 'evostate-avatar',
      storage: createJSONStorage(() => {
        if (typeof window !== 'undefined') return localStorage;
        return { getItem: () => null, setItem: () => {}, removeItem: () => {} };
      }),
      partialize: (state) => ({ state: state.state }),
    }
  )
);

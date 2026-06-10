'use client';

import { useEffect, useRef, useCallback } from 'react';
import { useNavigationStore } from '@/stores/useNavigationStore';
import { useAvatarStore, type AvatarExpression, type AvatarContext } from '@/stores/useAvatarStore';

// ─── Contextual messages ──────────────────────────────────────────────
const AREA_MESSAGES: Record<string, string[]> = {
  ideas: [
    '¡Veo que tienes muchas ideas aquí! ✨',
    '¿Qué idea nueva tienes hoy? 💡',
    'Tu mente es un volcán de creatividad 🌋',
  ],
  proyectos: [
    '¿En qué proyecto quieres trabajar hoy? 🚀',
    '¡Sigamos construyendo! 🔨',
    'Cada paso cuenta, ¡vamos! 💪',
  ],
  relaciones: [
    '¿Cómo están tus seres queridos? 💕',
    'Las conexiones humanas son lo más importante ❤️',
    'Cuéntame sobre alguien especial 🌟',
  ],
  objetivos: [
    '¿Listo para conquistar tus metas? 🎯',
    '¡Cada día más cerca! ⭐',
    'Tus objetivos me inspiran 🏆',
  ],
};

const OVERVIEW_MESSAGES = [
  'Explora tu universo mental 🌌',
  '¿A dónde quieres ir hoy? ✨',
  'Tu mundo interior es fascinante 🌠',
];

const THOUGHT_MESSAGES = [
  'Mmm, interesante pensamiento... 🤔',
  'Déjame ver más de cerca 🔍',
  '¡Qué reflexión tan profunda! 💭',
];

const IDLE_MESSAGES = [
  'Hace tiempo que no visitas esta área 👀',
  '¿Necesitas ayuda con algo? 🤗',
  'Estoy aquí si me necesitas 💙',
];

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function getAreaKey(areaName: string | null): string {
  if (!areaName) return 'generic';
  const lower = areaName.toLowerCase();
  if (lower.includes('idea')) return 'ideas';
  if (lower.includes('proyecto')) return 'proyectos';
  if (lower.includes('relaci')) return 'relaciones';
  if (lower.includes('objetivo') || lower.includes('meta')) return 'objetivos';
  return 'generic';
}

// ─── Expression per context ───────────────────────────────────────────
function getExpressionForContext(ctx: AvatarContext): AvatarExpression {
  switch (ctx) {
    case 'overview': return 'neutral';
    case 'navigating': return 'excited';
    case 'area_ideas': return 'curious';
    case 'area_proyectos': return 'encouraging';
    case 'area_relaciones': return 'happy';
    case 'area_objetivos': return 'proud';
    case 'area_generic': return 'neutral';
    case 'viewing_thought': return 'thoughtful';
    case 'idle': return 'curious';
    default: return 'neutral';
  }
}

// ─── Position offsets per context ─────────────────────────────────────
export interface AvatarBehaviorPosition {
  offset: [number, number, number];
  lookAtOffset: [number, number, number];
}

function getPositionForContext(ctx: AvatarContext): AvatarBehaviorPosition {
  switch (ctx) {
    case 'overview':
      return { offset: [-3, -1, -5], lookAtOffset: [0, 0, -10] };
    case 'navigating':
      return { offset: [-2, 0, -4], lookAtOffset: [0, 0, -10] };
    case 'area_ideas':
    case 'area_proyectos':
    case 'area_relaciones':
    case 'area_objetivos':
    case 'area_generic':
      return { offset: [-2.5, -0.5, -4], lookAtOffset: [2, 0, -6] };
    case 'viewing_thought':
      return { offset: [-1.5, 0, -3], lookAtOffset: [1, 0, -5] };
    case 'idle':
      return { offset: [-3, -1, -5], lookAtOffset: [0, 0, -10] };
    default:
      return { offset: [-3, -1, -5], lookAtOffset: [0, 0, -10] };
  }
}

// ─── Hook ─────────────────────────────────────────────────────────────
export function useAvatarBehavior() {
  const navView = useNavigationStore((s) => s.view);
  const isTransitioning = useNavigationStore((s) => s.isTransitioning);
  const selectedAreaName = useNavigationStore((s) => s.selectedAreaName);
  const selectedThoughtId = useNavigationStore((s) => s.selectedThoughtId);

  const {
    setExpression,
    setContext,
    showSpeech,
    setFlying,
    setCurrentArea,
    context,
  } = useAvatarStore();

  const lastMessageTime = useRef(0);
  const lastViewRef = useRef(navView);
  const lastAreaRef = useRef(selectedAreaName);

  // Determine context from navigation state
  const determineContext = useCallback((): AvatarContext => {
    if (isTransitioning) return 'navigating';
    if (navView === 'thought') return 'viewing_thought';
    if (navView === 'area') {
      const key = getAreaKey(selectedAreaName);
      switch (key) {
        case 'ideas': return 'area_ideas';
        case 'proyectos': return 'area_proyectos';
        case 'relaciones': return 'area_relaciones';
        case 'objetivos': return 'area_objetivos';
        default: return 'area_generic';
      }
    }
    return 'overview';
  }, [navView, isTransitioning, selectedAreaName]);

  // React to navigation changes
  useEffect(() => {
    const newContext = determineContext();

    // Flying state
    setFlying(isTransitioning);

    // Only update on real changes
    if (newContext === context) return;

    setContext(newContext);
    setExpression(getExpressionForContext(newContext));

    // Update current area tracking
    if (navView === 'area') {
      setCurrentArea(null, selectedAreaName);
    } else if (navView === 'overview') {
      setCurrentArea(null, null);
    }

    // Rate-limit speech bubbles (no more than one every 8 seconds)
    const now = Date.now();
    if (now - lastMessageTime.current < 8000) return;
    lastMessageTime.current = now;

    // Generate contextual message
    let message: string | null = null;

    if (newContext === 'navigating') {
      // No message during flight, just expression
      return;
    }

    if (navView !== lastViewRef.current || selectedAreaName !== lastAreaRef.current) {
      switch (newContext) {
        case 'overview':
          if (lastViewRef.current !== 'overview') {
            message = pickRandom(OVERVIEW_MESSAGES);
          }
          break;
        case 'area_ideas':
          message = pickRandom(AREA_MESSAGES.ideas);
          break;
        case 'area_proyectos':
          message = pickRandom(AREA_MESSAGES.proyectos);
          break;
        case 'area_relaciones':
          message = pickRandom(AREA_MESSAGES.relaciones);
          break;
        case 'area_objetivos':
          message = pickRandom(AREA_MESSAGES.objetivos);
          break;
        case 'area_generic':
          message = `¡Bienvenido a ${selectedAreaName || 'esta área'}! ✨`;
          break;
        case 'viewing_thought':
          message = pickRandom(THOUGHT_MESSAGES);
          break;
      }
    }

    if (message) {
      showSpeech(message, 5000);
    }

    lastViewRef.current = navView;
    lastAreaRef.current = selectedAreaName;
  }, [navView, isTransitioning, selectedAreaName, selectedThoughtId, determineContext, context, setContext, setExpression, setFlying, setCurrentArea, showSpeech]);

  // Idle detection: show message if no interaction for 30s
  useEffect(() => {
    const interval = setInterval(() => {
      const store = useAvatarStore.getState();
      const timeSinceInteraction = Date.now() - store.lastInteractionTime;
      if (timeSinceInteraction > 30000 && !store.speechVisible && store.context === 'overview') {
        showSpeech(pickRandom(IDLE_MESSAGES), 5000);
      }
    }, 15000);
    return () => clearInterval(interval);
  }, [showSpeech]);

  return {
    context: determineContext(),
    position: getPositionForContext(determineContext()),
    expression: getExpressionForContext(determineContext()),
  };
}

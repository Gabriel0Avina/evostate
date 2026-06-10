// ============================================
// COLORES DEL SISTEMA
// ============================================
export const BACKGROUND_COLORS = {
  primary: '#0a0e1a',
  secondary: '#141925',
  tertiary: '#1e2530',
} as const;

export const DEFAULT_AREAS = [
  { name: 'Ideas', icon: '💡', color: '#a78bfa' },
  { name: 'Proyectos', icon: '🚀', color: '#34d399' },
  { name: 'Relaciones', icon: '❤️', color: '#fb7185' },
  { name: 'Objetivos', icon: '🎯', color: '#fbbf24' },
] as const;

export const AREA_COLOR_PALETTE = [
  '#60a5fa', '#a78bfa', '#c084fc', '#f472b6',
  '#fb7185', '#fb923c', '#fbbf24', '#facc15',
  '#a3e635', '#34d399', '#2dd4bf', '#22d3ee',
  '#38bdf8', '#818cf8', '#94a3b8', '#a1a1aa',
] as const;

export const AVATAR_STATES = {
  neutral: '#60a5fa',
  happy: '#34d399',
  sad: '#94a3b8',
  excited: '#f59e0b',
} as const;

export const SENTIMENTS = ['positive', 'neutral', 'negative'] as const;

export type AvatarState = keyof typeof AVATAR_STATES;
export type Sentiment = (typeof SENTIMENTS)[number];

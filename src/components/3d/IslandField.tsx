'use client';

import React, { useCallback, useMemo } from 'react';
import IslandNode, { type IslandArea } from './IslandNode';
import { useAreasStore, type AreaItem } from '@/stores/useAreasStore';
import { useThoughtsByArea } from '@/hooks/useThoughtsForArea';
import { useNavigationStore } from '@/stores/useNavigationStore';
import type { ThoughtData } from './ThoughtCrystal';

// ─── Convert store areas to island areas ────────────────────────────
function toIslandArea(area: AreaItem, thoughtCount: number): IslandArea {
  return {
    id: area.id,
    name: area.name,
    icon: area.icon,
    color: area.color,
    description: area.description,
    thoughtCount,
    healthScore: 50,
  };
}

// ─── Demo thoughts for empty state ──────────────────────────────────
const DEMO_THOUGHTS: Record<string, ThoughtData[]> = {
  'demo-ideas': [
    { id: 'dt-1', content: 'Una app que visualiza tus pensamientos como cristales ✨', sentimentScore: 0.7, sentiment: 'positive', createdAt: new Date(Date.now() - 3600000).toISOString() },
    { id: 'dt-2', content: 'Explorar el concepto de jardines digitales para la mente', sentimentScore: 0.4, sentiment: 'positive', createdAt: new Date(Date.now() - 7200000).toISOString() },
    { id: 'dt-3', content: 'Integrar IA para entender mejor las emociones', sentimentScore: 0.1, sentiment: 'neutral', createdAt: new Date(Date.now() - 10800000).toISOString() },
  ],
  'demo-proyectos': [
    { id: 'dt-4', content: 'Lanzar la primera versión de EvoState este mes', sentimentScore: 0.6, sentiment: 'positive', createdAt: new Date(Date.now() - 1800000).toISOString() },
    { id: 'dt-5', content: 'Necesito organizar mejor las tareas pendientes', sentimentScore: -0.1, sentiment: 'neutral', createdAt: new Date(Date.now() - 5400000).toISOString() },
  ],
  'demo-relaciones': [
    { id: 'dt-6', content: 'Hoy tuve una conversación increíble con mamá', sentimentScore: 0.8, sentiment: 'positive', createdAt: new Date(Date.now() - 900000).toISOString() },
    { id: 'dt-7', content: 'Extraño a mis amigos de la universidad', sentimentScore: -0.5, sentiment: 'negative', createdAt: new Date(Date.now() - 14400000).toISOString() },
    { id: 'dt-8', content: 'Planear una cena con el equipo esta semana', sentimentScore: 0.3, sentiment: 'positive', createdAt: new Date(Date.now() - 21600000).toISOString() },
    { id: 'dt-9', content: 'Reflexión sobre la importancia de estar presente', sentimentScore: 0.0, sentiment: 'neutral', createdAt: new Date(Date.now() - 43200000).toISOString() },
  ],
  'demo-objetivos': [
    { id: 'dt-10', content: 'Correr mi primer maratón antes de diciembre 🏃', sentimentScore: 0.5, sentiment: 'positive', createdAt: new Date(Date.now() - 2700000).toISOString() },
    { id: 'dt-11', content: 'Me siento estancado con el objetivo de ahorro', sentimentScore: -0.4, sentiment: 'negative', createdAt: new Date(Date.now() - 36000000).toISOString() },
  ],
};

// ─── Default demo islands for empty state ───────────────────────────
const DEMO_ISLANDS: IslandArea[] = [
  { id: 'demo-ideas', name: 'Ideas', icon: '💡', color: '#a78bfa', thoughtCount: 3, healthScore: 75 },
  { id: 'demo-proyectos', name: 'Proyectos', icon: '🚀', color: '#34d399', thoughtCount: 2, healthScore: 60 },
  { id: 'demo-relaciones', name: 'Relaciones', icon: '❤️', color: '#fb7185', thoughtCount: 4, healthScore: 85 },
  { id: 'demo-objetivos', name: 'Objetivos', icon: '🎯', color: '#fbbf24', thoughtCount: 2, healthScore: 40 },
];

// ═══════════════════════════════════════════════════════════════════════
// ISLAND WITH CRYSTALS — Wraps IslandNode + ThoughtCloud together
// ═══════════════════════════════════════════════════════════════════════
interface IslandWithCrystalsProps {
  island: IslandArea;
  index: number;
  totalIslands: number;
  orbitRadius: number;
  thoughts: ThoughtData[];
  onIslandClick: (island: IslandArea, worldPosition?: [number, number, number]) => void;
  onSelectThought?: (thought: ThoughtData) => void;
}

function IslandWithCrystals({
  island,
  index,
  totalIslands,
  orbitRadius,
  thoughts,
  onIslandClick,
  onSelectThought,
}: IslandWithCrystalsProps) {
  return (
    <>
      <IslandNode
        area={island}
        index={index}
        totalIslands={totalIslands}
        orbitRadius={orbitRadius}
        onClick={onIslandClick}
        thoughts={thoughts}
        onSelectThought={onSelectThought}
      />
    </>
  );
}

// ═══════════════════════════════════════════════════════════════════════
// ISLAND FIELD — Renders all area islands with crystal clouds
// ═══════════════════════════════════════════════════════════════════════
const IslandField = React.memo(function IslandField() {
  const areas = useAreasStore((s) => s.areas);
  const selectArea = useAreasStore((s) => s.selectArea);
  const thoughtsByArea = useThoughtsByArea();
  const navigateToArea = useNavigationStore((s) => s.navigateToArea);
  const navigateToThought = useNavigationStore((s) => s.navigateToThought);
  const isTransitioning = useNavigationStore((s) => s.isTransitioning);

  const isDemo = areas.length === 0;

  // Build islands with enriched thought counts
  const islands: IslandArea[] = useMemo(() => {
    if (isDemo) return DEMO_ISLANDS;
    return areas
      .filter((a) => a.isActive)
      .map((a) => toIslandArea(a, (thoughtsByArea[a.id] || []).length));
  }, [areas, isDemo, thoughtsByArea]);

  // Get thoughts for a given island
  const getThoughts = useCallback(
    (islandId: string): ThoughtData[] => {
      if (isDemo) return DEMO_THOUGHTS[islandId] || [];
      return thoughtsByArea[islandId] || [];
    },
    [isDemo, thoughtsByArea],
  );

  const handleIslandClick = useCallback(
    (island: IslandArea, worldPosition?: [number, number, number]) => {
      if (isTransitioning) return;
      selectArea(island.id);
      // Navigate with cinematic camera transition
      const pos: [number, number, number] = worldPosition || [0, 0, 0];
      navigateToArea(island.id, island.name, pos);
      console.log('[IslandField] Navigating to area:', island.name, 'at', pos);
    },
    [selectArea, navigateToArea, isTransitioning],
  );

  const handleSelectThought = useCallback((thought: ThoughtData) => {
    if (isTransitioning) return;
    const preview = thought.content.length > 30 ? thought.content.slice(0, 30) + '…' : thought.content;
    // For thought navigation we use a rough position offset from center
    // The actual crystal position is dynamic, so we estimate
    navigateToThought(thought.id, preview, [0, 2, 5]);
    console.log('[IslandField] Navigating to thought:', thought.content.slice(0, 40));
  }, [navigateToThought, isTransitioning]);

  const orbitR = 8 + (islands.length > 4 ? 2 : 0);

  return (
    <group>
      {islands.map((island, i) => (
        <IslandWithCrystals
          key={island.id}
          island={island}
          index={i}
          totalIslands={islands.length}
          orbitRadius={orbitR}
          thoughts={getThoughts(island.id)}
          onIslandClick={handleIslandClick}
          onSelectThought={handleSelectThought}
        />
      ))}
    </group>
  );
});

export default IslandField;

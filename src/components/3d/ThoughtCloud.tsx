'use client';

import React, { useMemo, useCallback } from 'react';
import { Html } from '@react-three/drei';
import ThoughtCrystal, { type ThoughtData } from './ThoughtCrystal';

// ─── Constants ───────────────────────────────────────────────────────
const MAX_VISIBLE_CRYSTALS = 10;
const ORBIT_RADIUS_MIN = 2.0;
const ORBIT_RADIUS_MAX = 3.5;

// ─── Types ───────────────────────────────────────────────────────────
interface ThoughtCloudProps {
  areaId: string;
  thoughts: ThoughtData[];
  onSelectThought?: (thought: ThoughtData, worldPosition?: [number, number, number]) => void;
}

// ═══════════════════════════════════════════════════════════════════════
// OVERFLOW BADGE — Shows "+N más" when there are hidden crystals
// ═══════════════════════════════════════════════════════════════════════
function OverflowBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <Html center distanceFactor={12} position={[0, 2.2, 0]} style={{ pointerEvents: 'none' }}>
      <div
        className="px-2 py-0.5 rounded-full backdrop-blur-md border select-none"
        style={{
          background: 'rgba(10, 14, 26, 0.7)',
          borderColor: 'rgba(255,255,255,0.15)',
          color: 'rgba(255,255,255,0.75)',
          fontSize: '9px',
          fontWeight: 600,
          whiteSpace: 'nowrap',
        }}
      >
        +{count} más
      </div>
    </Html>
  );
}

// ═══════════════════════════════════════════════════════════════════════
// THOUGHT CLOUD — Groups crystals around an area island
// ═══════════════════════════════════════════════════════════════════════
const ThoughtCloud = React.memo(function ThoughtCloud({
  areaId: _areaId,
  thoughts,
  onSelectThought,
}: ThoughtCloudProps) {
  // Sort by date descending → show most recent first
  const sortedThoughts = useMemo(
    () =>
      [...thoughts].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      ),
    [thoughts],
  );

  const visibleThoughts = useMemo(
    () => sortedThoughts.slice(0, MAX_VISIBLE_CRYSTALS),
    [sortedThoughts],
  );

  const overflowCount = sortedThoughts.length - visibleThoughts.length;

  // Compute orbit radius based on count (more crystals → wider orbit)
  const orbitRadius = useMemo(() => {
    const count = visibleThoughts.length;
    if (count <= 3) return ORBIT_RADIUS_MIN;
    if (count >= MAX_VISIBLE_CRYSTALS) return ORBIT_RADIUS_MAX;
    return ORBIT_RADIUS_MIN + ((count - 3) / (MAX_VISIBLE_CRYSTALS - 3)) * (ORBIT_RADIUS_MAX - ORBIT_RADIUS_MIN);
  }, [visibleThoughts.length]);

  const handleSelect = useCallback(
    (thought: ThoughtData, worldPosition?: [number, number, number]) => {
      onSelectThought?.(thought, worldPosition);
    },
    [onSelectThought],
  );

  if (visibleThoughts.length === 0) return null;

  return (
    <group>
      {visibleThoughts.map((thought, i) => (
        <ThoughtCrystal
          key={thought.id}
          thought={thought}
          index={i}
          total={visibleThoughts.length}
          orbitRadius={orbitRadius}
          onSelect={handleSelect}
        />
      ))}

      {/* Overflow indicator */}
      <OverflowBadge count={overflowCount} />
    </group>
  );
});

export default ThoughtCloud;

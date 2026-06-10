'use client';

import { useProgress } from '@react-three/drei';

export default function Loader() {
  const { active, progress } = useProgress();

  if (!active) return null;

  return (
    <div className="absolute inset-0 flex items-center justify-center bg-primary/80 backdrop-blur-sm z-10 pointer-events-none">
      <div className="flex flex-col items-center gap-2">
        <div className="w-8 h-8 border-2 border-accent/30 border-t-accent rounded-full animate-spin" />
        <span className="text-xs text-muted">{Math.round(progress)}%</span>
      </div>
    </div>
  );
}

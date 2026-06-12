'use client';

import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Brain, Search, X, Flame } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { es } from 'date-fns/locale';
import { useThoughtsStore, type ThoughtItem } from '@/stores/useThoughtsStore';
import { useAreasStore } from '@/stores/useAreasStore';
import { useNavigationStore } from '@/stores/useNavigationStore';
import { useVisitThought } from '@/hooks/useVisitThought';
import { gardenPositions, terrainHeight } from '@/components/3d/valley/terrain';
import { flowerColor } from '@/components/3d/valley/flowers';
import { healthFromThoughts } from '@/components/3d/valley/ValleyWorld';

// ═══════════════════════════════════════════════════════════════════════
// MIND TOOLS — Herramientas de "segundo cerebro" sobre el valle:
// 🔍 búsqueda global de pensamientos (Ctrl+K) y 🧠 estado de tu mente.
// ═══════════════════════════════════════════════════════════════════════

// ─── Helpers de análisis (client-side, sobre el store) ──────────────
function computeStreak(thoughts: ThoughtItem[]): number {
  const days = new Set(thoughts.map((t) => new Date(t.createdAt).toDateString()));
  let streak = 0;
  const cursor = new Date();
  // Si hoy aún no escribes, la racha cuenta desde ayer
  if (!days.has(cursor.toDateString())) cursor.setDate(cursor.getDate() - 1);
  while (days.has(cursor.toDateString())) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

function sentimentEmoji(avg: number | null): string {
  if (avg === null) return '—';
  if (avg > 0.25) return '☀️';
  if (avg < -0.25) return '🌧️';
  return '⛅';
}

export default function MindTools() {
  const [searchOpen, setSearchOpen] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);

  // Ctrl+K abre la búsqueda (captura: antes que cualquier otro listener)
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyK') {
        e.preventDefault();
        setSearchOpen((v) => !v);
        setPanelOpen(false);
      }
    };
    window.addEventListener('keydown', handler, true);
    return () => window.removeEventListener('keydown', handler, true);
  }, []);

  return (
    <>
      {/* Barra de herramientas (debajo de los breadcrumbs) */}
      <div className="absolute top-14 left-3 z-20 flex flex-col gap-2">
        <ToolButton
          label="Estado de tu mente"
          active={panelOpen}
          onClick={() => {
            setPanelOpen((v) => !v);
            setSearchOpen(false);
          }}
        >
          <Brain className="h-4 w-4" />
        </ToolButton>
        <ToolButton
          label="Buscar pensamientos (Ctrl+K)"
          active={searchOpen}
          onClick={() => {
            setSearchOpen((v) => !v);
            setPanelOpen(false);
          }}
        >
          <Search className="h-4 w-4" />
        </ToolButton>
      </div>

      <AnimatePresence>
        {searchOpen && <SearchOverlay key="search" onClose={() => setSearchOpen(false)} />}
      </AnimatePresence>
      <AnimatePresence>
        {panelOpen && <MindPanel key="panel" onClose={() => setPanelOpen(false)} />}
      </AnimatePresence>
    </>
  );
}

function ToolButton({
  label,
  active,
  onClick,
  children,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      title={label}
      aria-label={label}
      className={`flex items-center justify-center h-9 w-9 rounded-xl backdrop-blur-xl border shadow-lg shadow-black/20 transition-colors ${
        active
          ? 'bg-violet-500/40 border-violet-400/50 text-white'
          : 'bg-[#0d1322]/55 border-white/10 text-white/70 hover:text-white hover:bg-[#141b30]/70'
      }`}
    >
      {children}
    </button>
  );
}

// ═══════════════════════════════════════════════════════════════════════
// SEARCH OVERLAY — Busca en todos tus pensamientos
// ═══════════════════════════════════════════════════════════════════════
function SearchOverlay({ onClose }: { onClose: () => void }) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const thoughts = useThoughtsStore((s) => s.thoughts);
  const areas = useAreasStore((s) => s.areas);
  const visit = useVisitThought();

  useEffect(() => {
    inputRef.current?.focus({ preventScroll: true });
  }, []);

  // ESC cierra (captura, antes del handler de navegación)
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handler, true);
    return () => window.removeEventListener('keydown', handler, true);
  }, [onClose]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    return thoughts
      .filter((t) => t.content.toLowerCase().includes(q))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 8);
  }, [query, thoughts]);

  const areaOf = useCallback(
    (areaId?: string | null) => areas.find((a) => a.id === areaId) || null,
    [areas]
  );

  const handleVisit = (t: ThoughtItem) => {
    onClose();
    visit({
      id: t.id,
      content: t.content,
      sentiment: t.sentiment,
      sentimentScore: t.sentimentScore,
      createdAt: t.createdAt,
      areaId: t.areaId,
    });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.18 }}
      className="absolute top-14 left-1/2 -translate-x-1/2 z-30 w-[480px] max-w-[calc(100vw-2rem)]"
    >
      <div className="rounded-2xl bg-[#0b1020]/85 backdrop-blur-xl border border-white/10 shadow-2xl shadow-black/50 overflow-hidden">
        <div className="flex items-center gap-2 px-4 py-3 border-b border-white/[0.07]">
          <Search className="h-4 w-4 text-white/40 shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Busca en tus pensamientos…"
            className="flex-1 bg-transparent text-sm text-white/95 placeholder:text-white/35 focus:outline-none"
            aria-label="Buscar pensamientos"
          />
          <kbd className="px-1.5 py-0.5 rounded bg-white/10 text-[9px] text-white/50">ESC</kbd>
        </div>

        {query.trim().length >= 2 && (
          <div className="max-h-[320px] overflow-y-auto scrollbar-thin">
            {results.length === 0 ? (
              <p className="px-4 py-6 text-center text-xs text-white/40">
                Ninguna flor coincide con &ldquo;{query.trim()}&rdquo;
              </p>
            ) : (
              <ul className="py-1">
                {results.map((t) => {
                  const area = areaOf(t.areaId);
                  return (
                    <li key={t.id}>
                      <button
                        onClick={() => handleVisit(t)}
                        disabled={!t.areaId}
                        className="flex items-start gap-2.5 w-full px-4 py-2.5 text-left hover:bg-white/[0.06] transition-colors disabled:opacity-50 group"
                      >
                        <span
                          className="mt-1.5 h-2 w-2 rounded-full shrink-0"
                          style={{ background: flowerColor(t.sentimentScore) }}
                        />
                        <span className="flex-1 min-w-0">
                          <span className="block text-xs text-white/85 truncate group-hover:text-white">
                            {t.content}
                          </span>
                          <span className="block text-[9px] text-white/35 mt-0.5">
                            {area ? `${area.icon} ${area.name}` : 'Sin jardín'} ·{' '}
                            {formatDistanceToNow(new Date(t.createdAt), {
                              addSuffix: true,
                              locale: es,
                            })}
                          </span>
                        </span>
                        {t.areaId && (
                          <span className="text-[10px] text-white/30 group-hover:text-white/60 shrink-0 mt-1">
                            🌸 ir
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
}

// ═══════════════════════════════════════════════════════════════════════
// MIND PANEL — Estado de tu mente: racha, jardines, sugerencias
// ═══════════════════════════════════════════════════════════════════════
function MindPanel({ onClose }: { onClose: () => void }) {
  const thoughts = useThoughtsStore((s) => s.thoughts);
  const areas = useAreasStore((s) => s.areas);
  const selectArea = useAreasStore((s) => s.selectArea);
  const navigateToArea = useNavigationStore((s) => s.navigateToArea);
  const isTransitioning = useNavigationStore((s) => s.isTransitioning);

  const streak = useMemo(() => computeStreak(thoughts), [thoughts]);
  const weekCount = useMemo(() => {
    const cutoff = Date.now() - 7 * 86400000;
    return thoughts.filter((t) => new Date(t.createdAt).getTime() > cutoff).length;
  }, [thoughts]);

  const activeAreas = useMemo(() => areas.filter((a) => a.isActive), [areas]);

  const areaStats = useMemo(() => {
    const cutoff = Date.now() - 7 * 86400000;
    return activeAreas.map((area, idx) => {
      const areaThoughts = thoughts.filter((t) => t.areaId === area.id);
      const recent = areaThoughts.filter(
        (t) => new Date(t.createdAt).getTime() > cutoff && t.sentimentScore != null
      );
      const avgSentiment =
        recent.length > 0
          ? recent.reduce((s, t) => s + (t.sentimentScore || 0), 0) / recent.length
          : null;
      const newest = areaThoughts.reduce(
        (max, t) => Math.max(max, new Date(t.createdAt).getTime()),
        0
      );
      return {
        area,
        idx,
        count: areaThoughts.length,
        health: healthFromThoughts(areaThoughts.map((t) => ({ createdAt: t.createdAt }))),
        avgSentiment,
        daysSince: newest === 0 ? null : Math.floor((Date.now() - newest) / 86400000),
      };
    });
  }, [activeAreas, thoughts]);

  // Sugerencia: el jardín más descuidado
  const suggestion = useMemo(() => {
    const withThoughts = areaStats.filter((s) => s.count > 0);
    const neglected = [...areaStats].sort((a, b) => a.health - b.health)[0];
    if (!neglected) return null;
    if (neglected.health < 55) {
      const days = neglected.daysSince;
      return `🥀 ${neglected.area.name} te extraña — ${days !== null ? `llevas ${days} día${days === 1 ? '' : 's'} sin escribir ahí` : 'aún no has sembrado nada ahí'}.`;
    }
    if (withThoughts.length === areaStats.length && areaStats.length > 0) {
      return '✨ Todos tus jardines están floreciendo. Sigue así.';
    }
    return null;
  }, [areaStats]);

  const flyToGarden = (idx: number, areaId: string, areaName: string) => {
    if (isTransitioning) return;
    const center = gardenPositions(activeAreas.length)[idx];
    selectArea(areaId);
    onClose();
    navigateToArea(areaId, areaName, [center[0], terrainHeight(center[0], center[1]) + 1, center[1]]);
  };

  return (
    <motion.div
      initial={{ opacity: 0, x: -16 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -16 }}
      transition={{ duration: 0.18 }}
      className="absolute top-14 left-14 z-30 w-[340px] max-w-[calc(100vw-5rem)]"
    >
      <div className="rounded-2xl bg-[#0b1020]/80 backdrop-blur-xl border border-white/10 shadow-2xl shadow-black/50 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.07]">
          <div className="flex items-center gap-2">
            <Brain className="h-4 w-4 text-violet-300" />
            <h3 className="text-sm font-semibold text-white/95">Estado de tu mente</h3>
          </div>
          <button
            onClick={onClose}
            className="flex items-center justify-center h-6 w-6 rounded-lg text-white/50 hover:text-white hover:bg-white/10 transition-colors"
            aria-label="Cerrar"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Resumen */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-white/[0.07]">
          <div className="flex items-center gap-1.5">
            <Flame className={`h-4 w-4 ${streak > 0 ? 'text-amber-400' : 'text-white/30'}`} />
            <span className="text-sm font-bold text-white/95">{streak}</span>
            <span className="text-[10px] text-white/45">día{streak === 1 ? '' : 's'} de racha</span>
          </div>
          <div className="h-4 w-px bg-white/10" />
          <span className="text-[10px] text-white/45">
            <span className="text-sm font-bold text-white/95">{weekCount}</span> esta semana ·{' '}
            <span className="text-sm font-bold text-white/95">{thoughts.length}</span> en total
          </span>
        </div>

        {/* Jardines */}
        <ul className="py-1.5 max-h-[260px] overflow-y-auto scrollbar-thin">
          {areaStats.map(({ area, idx, count, health, avgSentiment, daysSince }) => (
            <li key={area.id}>
              <button
                onClick={() => flyToGarden(idx, area.id, area.name)}
                className="w-full px-4 py-2 text-left hover:bg-white/[0.06] transition-colors group"
                title={`Volar al jardín de ${area.name}`}
              >
                <div className="flex items-center gap-2">
                  <span className="text-sm">{area.icon}</span>
                  <span className="flex-1 text-xs font-medium text-white/85 group-hover:text-white truncate">
                    {area.name}
                  </span>
                  <span className="text-[10px]">{sentimentEmoji(avgSentiment)}</span>
                  <span className="text-[10px] text-white/45">{count} 🌸</span>
                </div>
                <div className="flex items-center gap-2 mt-1">
                  {/* Barra de salud */}
                  <div className="flex-1 h-1 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${health}%`,
                        background: health < 45 ? '#d8843a' : area.color,
                      }}
                    />
                  </div>
                  <span className="text-[9px] text-white/35 w-14 text-right">
                    {daysSince === null
                      ? 'sin sembrar'
                      : daysSince === 0
                        ? 'hoy'
                        : `hace ${daysSince}d`}
                  </span>
                </div>
              </button>
            </li>
          ))}
        </ul>

        {/* Sugerencia */}
        {suggestion && (
          <div className="px-4 py-2.5 border-t border-white/[0.07] bg-white/[0.03]">
            <p className="text-[11px] text-white/65 leading-relaxed">{suggestion}</p>
          </div>
        )}
      </div>
    </motion.div>
  );
}

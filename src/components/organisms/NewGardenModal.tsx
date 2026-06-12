'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Loader2, Sprout, X } from 'lucide-react';
import { useAreasStore, type AreaItem } from '@/stores/useAreasStore';
import { useNavigationStore } from '@/stores/useNavigationStore';
import { gardenPositions, terrainHeight } from '@/components/3d/valley/terrain';

const ICONS = ['🌱', '💼', '💪', '🧘', '📚', '🎨', '🎵', '💰', '✈️', '🏠', '🧠', '⚽', '🍳', '🌙', '🐾', '💻'];
const COLORS = ['#a78bfa', '#34d399', '#fb7185', '#fbbf24', '#60a5fa', '#f472b6', '#2dd4bf', '#fb923c', '#c084fc', '#a3e635'];

/** El valle tiene espacio para 8 jardines (mismo límite que el backend) */
export const MAX_AREAS = 8;

// ═══════════════════════════════════════════════════════════════════════
// NEW GARDEN MODAL — Plantar una nueva área de vida desde el árbol del
// Hogar. Al crearla, brota un jardín nuevo en el valle y volamos hasta él.
// ═══════════════════════════════════════════════════════════════════════
export default function NewGardenModal() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [icon, setIcon] = useState(ICONS[0]);
  const [color, setColor] = useState(COLORS[0]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const areas = useAreasStore((s) => s.areas);
  const addArea = useAreasStore((s) => s.addArea);
  const selectArea = useAreasStore((s) => s.selectArea);
  const navigateToArea = useNavigationStore((s) => s.navigateToArea);

  // El árbol del Hogar dispara este evento
  useEffect(() => {
    const handler = () => {
      setOpen(true);
      setError(null);
    };
    window.addEventListener('evo-plant-garden', handler);
    return () => window.removeEventListener('evo-plant-garden', handler);
  }, []);

  useEffect(() => {
    if (open) {
      const t = setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 200);
      return () => clearTimeout(t);
    }
  }, [open]);

  // ESC cierra (captura: antes que el handler de navegación)
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    window.addEventListener('keydown', handler, true);
    return () => window.removeEventListener('keydown', handler, true);
  }, [open]);

  const activeCount = areas.filter((a) => a.isActive).length;
  const limitReached = activeCount >= MAX_AREAS;

  const handleCreate = useCallback(async () => {
    const trimmed = name.trim();
    if (!trimmed || saving || limitReached) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/areas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: trimmed, icon, color }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error((data as { error?: string }).error || 'No se pudo crear el jardín');
      }
      const { area } = (await res.json()) as { area: AreaItem };
      addArea(area);

      // Volar hasta el jardín recién plantado (último lugar del anillo)
      const activeCount = areas.filter((a) => a.isActive).length + 1;
      const center = gardenPositions(activeCount)[activeCount - 1];
      selectArea(area.id);
      setOpen(false);
      setName('');
      setIcon(ICONS[0]);
      setColor(COLORS[0]);
      navigateToArea(area.id, area.name, [
        center[0],
        terrainHeight(center[0], center[1]) + 1,
        center[1],
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al crear el jardín');
    } finally {
      setSaving(false);
    }
  }, [name, icon, color, saving, limitReached, areas, addArea, selectArea, navigateToArea]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="new-garden-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="absolute inset-0 z-40 flex items-center justify-center bg-black/35"
          onClick={() => setOpen(false)}
        >
          <motion.div
            key="new-garden-modal"
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.96 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="w-[420px] max-w-[calc(100vw-2rem)] rounded-2xl bg-[#0b1020]/90 backdrop-blur-xl border border-white/10 shadow-2xl shadow-black/50 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-label="Plantar un nuevo jardín"
          >
            {/* Header */}
            <div
              className="flex items-center justify-between px-4 py-3 border-b border-white/[0.07]"
              style={{ background: `linear-gradient(110deg, ${color}30, transparent 65%)` }}
            >
              <div className="flex items-center gap-2.5">
                <span
                  className="flex items-center justify-center h-9 w-9 rounded-xl text-lg transition-colors"
                  style={{ background: `${color}28`, border: `1px solid ${color}55` }}
                >
                  {icon}
                </span>
                <div>
                  <h3 className="text-sm font-semibold text-white/95 leading-tight">
                    Plantar un nuevo jardín
                  </h3>
                  <p className="text-[10px] text-white/50 leading-tight">
                    {limitReached
                      ? `Tu valle está completo (${activeCount}/${MAX_AREAS})`
                      : `Una nueva área de tu vida brotará en el valle · ${activeCount}/${MAX_AREAS}`}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setOpen(false)}
                className="flex items-center justify-center h-7 w-7 rounded-lg text-white/50 hover:text-white hover:bg-white/10 transition-colors"
                aria-label="Cerrar"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {limitReached ? (
              <div className="px-4 py-5 text-center">
                <p className="text-2xl mb-2">🌳</p>
                <p className="text-sm text-white/85 font-medium mb-1">
                  El valle ya floreció por completo
                </p>
                <p className="text-xs text-white/50 leading-relaxed max-w-[300px] mx-auto">
                  Hay espacio para {MAX_AREAS} jardines: así cada área de tu vida conserva
                  su lugar. Si una etapa terminó, archiva ese jardín para plantar uno nuevo.
                </p>
              </div>
            ) : (
            <div className="px-4 py-3.5 space-y-3.5">
              {/* Nombre */}
              <div>
                <label className="block text-[10px] font-semibold text-white/50 uppercase tracking-wide mb-1.5">
                  Nombre del área
                </label>
                <input
                  ref={inputRef}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleCreate();
                  }}
                  placeholder="Salud, Música, Finanzas, Viajes…"
                  maxLength={30}
                  className="w-full rounded-xl bg-white/[0.06] border border-white/10 px-4 py-2.5 text-sm text-white/95 placeholder:text-white/30 focus:outline-none focus:ring-2 transition-all"
                  style={{ ['--tw-ring-color' as string]: `${color}66` }}
                />
              </div>

              {/* Ícono */}
              <div>
                <label className="block text-[10px] font-semibold text-white/50 uppercase tracking-wide mb-1.5">
                  Ícono
                </label>
                <div className="grid grid-cols-8 gap-1">
                  {ICONS.map((i) => (
                    <button
                      key={i}
                      onClick={() => setIcon(i)}
                      className={`flex items-center justify-center h-9 rounded-lg text-base transition-colors ${
                        icon === i
                          ? 'bg-white/15 ring-1 ring-white/40'
                          : 'hover:bg-white/[0.07]'
                      }`}
                      aria-label={`Ícono ${i}`}
                    >
                      {i}
                    </button>
                  ))}
                </div>
              </div>

              {/* Color */}
              <div>
                <label className="block text-[10px] font-semibold text-white/50 uppercase tracking-wide mb-1.5">
                  Color del jardín
                </label>
                <div className="flex gap-1.5 flex-wrap">
                  {COLORS.map((c) => (
                    <button
                      key={c}
                      onClick={() => setColor(c)}
                      className={`h-7 w-7 rounded-full transition-transform ${
                        color === c ? 'ring-2 ring-white/70 scale-110' : 'hover:scale-110'
                      }`}
                      style={{ background: c }}
                      aria-label={`Color ${c}`}
                    />
                  ))}
                </div>
              </div>

              {error && (
                <p className="text-xs text-red-300 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
                  {error}
                </p>
              )}

              {/* Acción */}
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={handleCreate}
                disabled={!name.trim() || saving}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                style={{ background: `${color}cc` }}
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sprout className="h-4 w-4" />
                )}
                Plantar jardín
              </motion.button>
            </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

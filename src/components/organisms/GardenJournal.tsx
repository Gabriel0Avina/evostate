'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Loader2, Sprout, X, PenLine, Flower2, ChevronDown } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { es } from 'date-fns/locale';
import { useChat } from '@/hooks/useChat';
import { useNavigationStore } from '@/stores/useNavigationStore';
import { useAreasStore } from '@/stores/useAreasStore';
import { useGardenJournalStore } from '@/stores/useGardenJournalStore';
import { useThoughtsForArea } from '@/hooks/useThoughtsForArea';
import { useVisitThought } from '@/hooks/useVisitThought';
import { flowerColor } from '@/components/3d/valley/flowers';
import type { ThoughtData } from '@/components/3d/ThoughtCrystal';

// ═══════════════════════════════════════════════════════════════════════
// GARDEN JOURNAL — Modal para escribir pensamientos DENTRO de un jardín.
// Se abre al entrar a un área; lo que escribas se siembra directamente
// en esa área (sin pasar por el clasificador).
// ═══════════════════════════════════════════════════════════════════════
export default function GardenJournal() {
  const view = useNavigationStore((s) => s.view);
  const isTransitioning = useNavigationStore((s) => s.isTransitioning);
  const selectedAreaId = useNavigationStore((s) => s.selectedAreaId);
  const areas = useAreasStore((s) => s.areas);

  const isOpen = useGardenJournalStore((s) => s.isOpen);
  const lastAutoAreaId = useGardenJournalStore((s) => s.lastAutoAreaId);
  const { open, close, setLastAutoAreaId } = useGardenJournalStore();

  const { sendMessage, loading, messages } = useChat();
  const visit = useVisitThought();

  const [input, setInput] = useState('');
  const [planted, setPlanted] = useState(false);
  const [sentCount, setSentCount] = useState(0);
  const [showList, setShowList] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Área real seleccionada (en demo no hay áreas → no hay diario)
  const area = areas.find((a) => a.id === selectedAreaId) || null;
  const inArea = view === 'area' && !isTransitioning && !!area;

  // Pensamientos sembrados en este jardín (más recientes primero)
  const areaThoughts = useThoughtsForArea(area?.id ?? null);

  // Click en un pensamiento → volar la cámara hasta su flor + abrir detalle
  const visitThought = useCallback(
    (thought: ThoughtData) => {
      if (!area) return;
      close();
      visit({ ...thought, areaId: area.id });
    },
    [area, close, visit]
  );

  // ─── Auto-abrir al llegar a un jardín nuevo ────────────────────────
  useEffect(() => {
    if (inArea && area && lastAutoAreaId !== area.id) {
      setLastAutoAreaId(area.id);
      setPlanted(false);
      setInput('');
      open();
    }
    if (!inArea && isOpen) {
      close();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inArea, area?.id]);

  // Foco al abrir
  useEffect(() => {
    if (isOpen) {
      const t = setTimeout(() => textareaRef.current?.focus({ preventScroll: true }), 250);
      return () => clearTimeout(t);
    }
  }, [isOpen]);

  // Última respuesta de Evo (para mostrarla tras sembrar)
  const lastEvoReply =
    planted && !loading
      ? [...messages].reverse().find((m) => m.role === 'assistant')?.content ?? null
      : null;

  const handlePlant = useCallback(async () => {
    if (!input.trim() || loading || !area) return;
    const content = input;
    setInput('');
    setPlanted(true);
    setSentCount((c) => c + 1);
    try {
      await sendMessage(content, { forcedAreaId: area.id });
    } catch {
      // El hook maneja el error
    } finally {
      // Listo para el siguiente pensamiento sin clicks extra
      textareaRef.current?.focus({ preventScroll: true });
    }
  }, [input, loading, area, sendMessage]);

  if (!inArea || !area) return null;

  return (
    <>
      {/* Botón para reabrir mientras estás en el jardín */}
      <AnimatePresence>
        {!isOpen && (
          <motion.button
            key="journal-reopen"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            onClick={() => {
              setPlanted(false);
              open();
            }}
            className="absolute bottom-16 right-3 z-20 flex items-center gap-2 px-3 py-2 rounded-full backdrop-blur-xl border shadow-lg shadow-black/30 text-xs font-medium text-white/90 transition-colors"
            style={{
              background: `${area.color}33`,
              borderColor: `${area.color}66`,
            }}
          >
            <PenLine className="h-3.5 w-3.5" />
            Escribir en {area.name}
          </motion.button>
        )}
      </AnimatePresence>

      {/* Panel lateral (no bloquea el mundo: puedes mover la cámara y
          clickear flores mientras está abierto) */}
      <AnimatePresence>
        {isOpen && (
            <motion.div
              key="journal-panel"
              initial={{ opacity: 0, x: 30, scale: 0.98 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 30, scale: 0.98 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
              className="absolute top-12 right-3 z-30 w-[380px] max-w-[calc(100vw-2rem)] max-h-[calc(100%-7rem)] overflow-y-auto scrollbar-thin rounded-2xl bg-[#0b1020]/80 backdrop-blur-xl border border-white/10 shadow-2xl shadow-black/50"
              role="dialog"
              aria-label={`Diario del jardín de ${area.name}`}
            >
              {/* Header con la identidad del área */}
              <div
                className="flex items-center justify-between px-4 py-3 border-b border-white/[0.07]"
                style={{
                  background: `linear-gradient(110deg, ${area.color}30, transparent 65%)`,
                }}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className="flex items-center justify-center h-9 w-9 rounded-xl text-lg"
                    style={{ background: `${area.color}28`, border: `1px solid ${area.color}55` }}
                  >
                    {area.icon}
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold text-white/95 leading-tight">
                      Jardín de {area.name}
                    </h3>
                    <p className="text-[10px] text-white/50 leading-tight">
                      Lo que escribas aquí se siembra en este jardín
                    </p>
                  </div>
                </div>
                <button
                  onClick={close}
                  className="flex items-center justify-center h-7 w-7 rounded-lg text-white/50 hover:text-white hover:bg-white/10 transition-colors"
                  aria-label="Cerrar diario"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Cuerpo */}
              <div className="px-4 py-3">
                {/* Estado: sembrando / respuesta de Evo */}
                {planted && loading && (
                  <div className="flex items-center gap-2 mb-3 px-3 py-2.5 rounded-xl bg-white/[0.04] border border-white/10">
                    <Loader2 className="h-4 w-4 animate-spin" style={{ color: area.color }} />
                    <p className="text-xs text-white/70">Sembrando tu pensamiento…</p>
                  </div>
                )}
                {lastEvoReply && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mb-3 px-3 py-2.5 rounded-xl bg-white/[0.04] border border-white/10"
                  >
                    <p className="text-[10px] font-semibold mb-1" style={{ color: area.color }}>
                      🌸 Sembrado en {area.name} · Evo dice:
                    </p>
                    <p className="text-xs text-white/80 leading-relaxed line-clamp-4">
                      {lastEvoReply}
                    </p>
                  </motion.div>
                )}

                <textarea
                  ref={textareaRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handlePlant();
                    }
                  }}
                  placeholder={`¿Qué pasa por tu mente sobre ${area.name.toLowerCase()}?`}
                  rows={3}
                  disabled={loading}
                  className="w-full resize-none rounded-xl bg-white/[0.06] border border-white/10 px-4 py-3 text-sm text-white/95 placeholder:text-white/35 focus:outline-none focus:ring-2 transition-all disabled:opacity-50"
                  style={{ ['--tw-ring-color' as string]: `${area.color}66` }}
                  aria-label={`Escribe un pensamiento para ${area.name}`}
                />

                <div className="flex items-center justify-between mt-2.5">
                  <p className="text-[10px] text-white/35 select-none">
                    Enter para sembrar · {sentCount > 0 ? `${sentCount} sembrado${sentCount > 1 ? 's' : ''} hoy aquí` : 'ESC para cerrar'}
                  </p>
                  <motion.button
                    whileHover={{ scale: 1.04 }}
                    whileTap={{ scale: 0.96 }}
                    onClick={handlePlant}
                    disabled={!input.trim() || loading}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-white transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                    style={{ background: `${area.color}cc` }}
                  >
                    {loading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Sprout className="h-3.5 w-3.5" />
                    )}
                    Sembrar aquí
                  </motion.button>
                </div>

                {/* ─── Pensamientos sembrados en este jardín ─── */}
                {areaThoughts.length > 0 && (
                  <div className="mt-3 border-t border-white/[0.07] pt-2.5">
                    <button
                      onClick={() => setShowList((v) => !v)}
                      className="flex items-center justify-between w-full text-left group"
                      aria-expanded={showList}
                    >
                      <span className="flex items-center gap-1.5 text-[11px] font-semibold text-white/70 group-hover:text-white/90 transition-colors">
                        <Flower2 className="h-3.5 w-3.5" style={{ color: area.color }} />
                        Sembrados en este jardín ({areaThoughts.length})
                      </span>
                      <ChevronDown
                        className={`h-3.5 w-3.5 text-white/40 transition-transform ${showList ? 'rotate-180' : ''}`}
                      />
                    </button>

                    <AnimatePresence>
                      {showList && (
                        <motion.ul
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.2 }}
                          className="mt-2 space-y-1 max-h-[180px] overflow-y-auto scrollbar-thin pr-1"
                        >
                          {areaThoughts.slice(0, 30).map((t) => (
                            <li key={t.id}>
                              <button
                                onClick={() => visitThought(t)}
                                className="flex items-start gap-2 w-full px-2.5 py-2 rounded-lg text-left hover:bg-white/[0.06] transition-colors group"
                                title="Ver esta flor en el jardín"
                              >
                                <span
                                  className="mt-1 h-2 w-2 rounded-full shrink-0"
                                  style={{ background: flowerColor(t.sentimentScore) }}
                                />
                                <span className="flex-1 min-w-0">
                                  <span className="block text-xs text-white/80 truncate group-hover:text-white">
                                    {t.content}
                                  </span>
                                  <span className="block text-[9px] text-white/35">
                                    {formatDistanceToNow(new Date(t.createdAt), {
                                      addSuffix: true,
                                      locale: es,
                                    })}
                                  </span>
                                </span>
                                <span className="text-[10px] text-white/30 group-hover:text-white/60 shrink-0 mt-0.5">
                                  🌸 ver
                                </span>
                              </button>
                            </li>
                          ))}
                        </motion.ul>
                      )}
                    </AnimatePresence>
                  </div>
                )}
              </div>
            </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

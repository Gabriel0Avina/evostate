'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { formatDistanceToNow } from 'date-fns';
import { es } from 'date-fns/locale';
import { Pencil, X, Check } from 'lucide-react';
import { useAreasStore } from '@/stores/useAreasStore';

export interface ChatMessageProps {
  role: 'user' | 'assistant';
  content: string;
  thoughtId?: string;
  areaId?: string | null;
  classification?: {
    area: string;
    confidence: number;
  };
  timestamp: Date;
  onReclassify?: (thoughtId: string, areaId: string | null) => void;
}

// ─── Orbe de Evo (avatar en miniatura) ───────────────────────────────
function EvoOrb() {
  return (
    <span
      className="relative flex items-center justify-center h-7 w-7 rounded-full shrink-0 mt-0.5 select-none"
      style={{
        background: 'radial-gradient(circle at 32% 28%, #c4b5fd, #7c6ee6 55%, #4f46a8)',
        boxShadow: '0 0 10px rgba(139, 92, 246, 0.35)',
      }}
      aria-hidden="true"
    >
      <span className="text-[10px] text-white/95">✦</span>
    </span>
  );
}

export default function ChatMessage({
  role,
  content,
  thoughtId,
  areaId,
  classification,
  timestamp,
  onReclassify,
}: ChatMessageProps) {
  const isUser = role === 'user';
  const [showPicker, setShowPicker] = useState(false);
  const areas = useAreasStore((s) => s.areas);

  // Área del mensaje (por id, o por nombre como respaldo)
  const area =
    areas.find((a) => a.id === areaId) ||
    (classification ? areas.find((a) => a.name === classification.area) : undefined);
  const chipColor = area?.color ?? '#a78bfa';

  const relativeTime = formatDistanceToNow(timestamp, {
    addSuffix: true,
    locale: es,
  });

  // ─── Selector para corregir/asignar área ──────────────────────────
  const picker = (
    <AnimatePresence>
      {showPicker && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 4 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 4 }}
          transition={{ duration: 0.15 }}
          className="absolute bottom-full mb-2 right-0 z-50 bg-[#11162b] border border-white/15 rounded-xl shadow-xl shadow-black/50 p-1.5 min-w-[180px]"
        >
          <div className="flex items-center justify-between px-2 py-1 mb-0.5">
            <span className="text-[10px] text-white/45 font-semibold uppercase tracking-wide">
              {classification ? 'Cambiar jardín' : 'Asignar jardín'}
            </span>
            <button
              onClick={() => setShowPicker(false)}
              className="text-white/40 hover:text-white transition-colors"
              aria-label="Cerrar"
            >
              <X className="h-3 w-3" />
            </button>
          </div>

          {areas.map((a) => (
            <button
              key={a.id}
              onClick={() => {
                if (onReclassify && thoughtId) onReclassify(thoughtId, a.id);
                setShowPicker(false);
              }}
              className="flex items-center gap-2 w-full px-2 py-1.5 text-xs text-white/85 hover:bg-white/[0.08] rounded-lg transition-colors"
            >
              <span>{a.icon}</span>
              <span className="flex-1 text-left">{a.name}</span>
              {a.id === area?.id && <Check className="h-3 w-3 shrink-0" style={{ color: a.color }} />}
            </button>
          ))}

          {classification && (
            <div className="border-t border-white/10 mt-1 pt-1">
              <button
                onClick={() => {
                  if (onReclassify && thoughtId) onReclassify(thoughtId, null);
                  setShowPicker(false);
                }}
                className="flex items-center gap-2 w-full px-2 py-1.5 text-xs text-white/45 hover:bg-white/[0.08] rounded-lg transition-colors"
              >
                <span>🚫</span>
                <span>Sin clasificar</span>
              </button>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );

  // ═══════════════════════════════════════════════════════════════════
  // EVO — sin caja: orbe + texto limpio (se siente conversación, no chat
  // corporativo)
  // ═══════════════════════════════════════════════════════════════════
  if (!isUser) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
        className="group flex w-full gap-2.5 items-start"
        role="listitem"
        aria-label="Mensaje de Evo"
      >
        <EvoOrb />
        <div className="flex-1 min-w-0 pt-0.5">
          <span className="sr-only">Evo:</span>
          <p className="text-[13.5px] leading-relaxed text-white/[0.88] whitespace-pre-wrap break-words">
            {content}
          </p>
          <p className="mt-1 text-[9px] text-white/25 select-none opacity-0 group-hover:opacity-100 transition-opacity">
            {relativeTime}
          </p>
        </div>
      </motion.div>
    );
  }

  // ═══════════════════════════════════════════════════════════════════
  // USUARIO — burbuja degradada + etiqueta de jardín fuera de la burbuja
  // ═══════════════════════════════════════════════════════════════════
  return (
    <motion.div
      initial={{ opacity: 0, y: 10, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      className="group flex w-full justify-end"
      role="listitem"
      aria-label="Mensaje de usuario"
    >
      <div className="flex flex-col items-end max-w-[85%]">
        <div
          className="rounded-2xl rounded-br-md px-3.5 py-2.5"
          style={{
            background: 'linear-gradient(135deg, rgba(139,92,246,0.92), rgba(99,102,241,0.88))',
            boxShadow: '0 2px 12px rgba(99, 102, 241, 0.18)',
          }}
        >
          <span className="sr-only">Tú:</span>
          <p className="text-[13.5px] leading-relaxed text-white whitespace-pre-wrap break-words">
            {content}
          </p>
        </div>

        {/* Meta: jardín + corregir + hora */}
        <div className="relative flex items-center gap-1.5 mt-1 pr-0.5">
          {picker}

          {classification && (
            <motion.span
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.12 }}
              className="inline-flex items-center gap-1 rounded-full pl-1.5 pr-2 py-[2px] text-[10px] font-medium border"
              style={{
                background: `${chipColor}1c`,
                borderColor: `${chipColor}45`,
                color: chipColor,
              }}
              aria-label={`Sembrado en ${classification.area}`}
            >
              <span>{area?.icon ?? '🌸'}</span>
              {classification.area}
            </motion.span>
          )}

          {onReclassify && thoughtId && !showPicker && (
            <button
              onClick={() => setShowPicker(true)}
              className="opacity-0 group-hover:opacity-100 flex items-center justify-center h-5 w-5 p-0.5 rounded-full text-white/35 hover:text-white/80 hover:bg-white/10 transition-all duration-150"
              title={classification ? 'Corregir jardín' : 'Asignar jardín'}
              aria-label={classification ? 'Corregir clasificación' : 'Asignar área'}
            >
              <Pencil className="h-3 w-3" />
            </button>
          )}

          <span className="text-[9px] text-white/25 select-none" aria-label={`Enviado ${relativeTime}`}>
            {relativeTime}
          </span>
        </div>
      </div>
    </motion.div>
  );
}

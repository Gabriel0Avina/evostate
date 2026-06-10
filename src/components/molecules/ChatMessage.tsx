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
  classification?: {
    area: string;
    confidence: number;
  };
  timestamp: Date;
  onReclassify?: (thoughtId: string, areaId: string | null) => void;
}

export default function ChatMessage({
  role,
  content,
  thoughtId,
  classification,
  timestamp,
  onReclassify,
}: ChatMessageProps) {
  const isUser = role === 'user';
  const [showPicker, setShowPicker] = useState(false);
  const areas = useAreasStore((s) => s.areas);

  const relativeTime = formatDistanceToNow(timestamp, {
    addSuffix: true,
    locale: es,
  });

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
      className={`group flex w-full ${isUser ? 'justify-end' : 'justify-start'}`}
      role="listitem"
      aria-label={`Mensaje de ${isUser ? 'usuario' : 'asistente'}`}
    >
      <div
        className={`relative max-w-[80%] rounded-2xl px-4 py-3 ${
          isUser
            ? 'bg-accent/90 text-white rounded-br-md'
            : 'glass-effect text-foreground rounded-bl-md'
        }`}
      >
        <span className="sr-only">{isUser ? 'Tú' : 'Evo'}:</span>

        <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">
          {content}
        </p>

        {/* Classification badge + reclassify button */}
        {classification && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.15 }}
            className="mt-2 flex items-center gap-1.5 relative"
          >
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                isUser
                  ? 'bg-white/20 text-white'
                  : 'bg-accent/15 text-accent'
              }`}
              aria-label={`Clasificado como ${classification.area} con ${Math.round(
                classification.confidence * 100
              )}% de confianza`}
            >
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-current" />
              {classification.area}
              <span className="opacity-70">
                {Math.round(classification.confidence * 100)}%
              </span>
            </span>

            {onReclassify && thoughtId && !showPicker && (
              <button
                onClick={() => setShowPicker(true)}
                className={`opacity-0 group-hover:opacity-100 flex items-center justify-center h-5 w-5 rounded-full transition-all duration-150 ${
                  isUser
                    ? 'text-white/60 hover:text-white hover:bg-white/10'
                    : 'text-muted hover:text-foreground hover:bg-accent/10'
                }`}
                title="Corregir área"
                aria-label="Corregir clasificación de área"
              >
                <Pencil className="h-3 w-3" />
              </button>
            )}

            {/* Area picker */}
            <AnimatePresence>
              {showPicker && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: 4 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: 4 }}
                  transition={{ duration: 0.15 }}
                  className="absolute bottom-full mb-2 left-0 z-50 bg-secondary border border-border/60 rounded-xl shadow-xl p-1.5 min-w-[170px]"
                >
                  <div className="flex items-center justify-between px-2 py-1 mb-0.5">
                    <span className="text-[10px] text-muted font-semibold uppercase tracking-wide">
                      Cambiar área
                    </span>
                    <button
                      onClick={() => setShowPicker(false)}
                      className="text-muted hover:text-foreground transition-colors"
                      aria-label="Cerrar"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>

                  {areas.map((area) => (
                    <button
                      key={area.id}
                      onClick={() => {
                        if (onReclassify && thoughtId) onReclassify(thoughtId, area.id);
                        setShowPicker(false);
                      }}
                      className="flex items-center gap-2 w-full px-2 py-1.5 text-xs text-foreground hover:bg-accent/10 rounded-lg transition-colors"
                    >
                      <span>{area.icon}</span>
                      <span className="flex-1 text-left">{area.name}</span>
                      {area.name === classification.area && (
                        <Check className="h-3 w-3 text-accent shrink-0" />
                      )}
                    </button>
                  ))}

                  <div className="border-t border-border/30 mt-1 pt-1">
                    <button
                      onClick={() => {
                        if (onReclassify && thoughtId) onReclassify(thoughtId, null);
                        setShowPicker(false);
                      }}
                      className="flex items-center gap-2 w-full px-2 py-1.5 text-xs text-muted hover:bg-accent/10 rounded-lg transition-colors"
                    >
                      <span>🚫</span>
                      <span>Sin clasificar</span>
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}

        {/* Assign area when unclassified */}
        {!classification && onReclassify && thoughtId && areas.length > 0 && (
          <div className="mt-1.5 relative">
            {!showPicker ? (
              <button
                onClick={() => setShowPicker(true)}
                className="text-[10px] text-muted/50 hover:text-muted transition-colors opacity-0 group-hover:opacity-100"
              >
                + Asignar área
              </button>
            ) : (
              <AnimatePresence>
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: 4 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ duration: 0.15 }}
                  className="absolute bottom-full mb-2 left-0 z-50 bg-secondary border border-border/60 rounded-xl shadow-xl p-1.5 min-w-[170px]"
                >
                  <div className="flex items-center justify-between px-2 py-1 mb-0.5">
                    <span className="text-[10px] text-muted font-semibold uppercase tracking-wide">
                      Asignar área
                    </span>
                    <button
                      onClick={() => setShowPicker(false)}
                      className="text-muted hover:text-foreground transition-colors"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                  {areas.map((area) => (
                    <button
                      key={area.id}
                      onClick={() => {
                        if (onReclassify && thoughtId) onReclassify(thoughtId, area.id);
                        setShowPicker(false);
                      }}
                      className="flex items-center gap-2 w-full px-2 py-1.5 text-xs text-foreground hover:bg-accent/10 rounded-lg transition-colors"
                    >
                      <span>{area.icon}</span>
                      <span className="flex-1 text-left">{area.name}</span>
                    </button>
                  ))}
                </motion.div>
              </AnimatePresence>
            )}
          </div>
        )}

        {/* Timestamp */}
        <p
          className={`mt-1.5 text-[10px] select-none ${
            isUser ? 'text-white/50 text-right' : 'text-muted/60'
          }`}
          aria-label={`Enviado ${relativeTime}`}
        >
          {relativeTime}
        </p>
      </div>
    </motion.div>
  );
}

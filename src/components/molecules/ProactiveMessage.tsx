'use client';

import { motion } from 'framer-motion';
import { Sparkles, X, MessageCircle } from 'lucide-react';

export interface ProactiveMessageProps {
  /** Mensaje proactivo de Evo */
  message: string;
  /** Tipo: welcome (bienvenida), followup (seguimiento), inactive (área inactiva) */
  type?: 'welcome' | 'followup' | 'inactive';
  /** Handler para cuando el usuario quiere responder a la sugerencia */
  onRespond?: (message: string) => void;
  /** Handler para descartar */
  onDismiss?: () => void;
  /** Mostrar botón de responder */
  showRespondButton?: boolean;
}

export default function ProactiveMessage({
  message,
  type = 'welcome',
  onRespond,
  onDismiss,
  showRespondButton = false,
}: ProactiveMessageProps) {
  const isFollowUp = type === 'followup';
  const isInactive = type === 'inactive';

  const badgeText = isFollowUp
    ? 'Sugerencia de Evo'
    : isInactive
    ? 'Check-in de Evo'
    : 'Evo te saluda';

  const badgeIcon = isFollowUp ? (
    <MessageCircle className="h-3 w-3" />
  ) : (
    <Sparkles className="h-3 w-3" />
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 16, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -8, scale: 0.97 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      className="flex w-full justify-start"
      role="listitem"
      aria-label={`Mensaje proactivo de Evo: ${badgeText}`}
    >
      <div
        className={`relative max-w-[85%] rounded-2xl rounded-bl-md px-4 py-3 border ${
          isFollowUp
            ? 'bg-accent/5 border-accent/30'
            : isInactive
            ? 'bg-amber-500/5 border-amber-500/30'
            : 'bg-accent/5 border-accent/25'
        }`}
      >
        {/* Sparkle badge */}
        <div
          className={`flex items-center gap-1.5 mb-2 ${
            isFollowUp
              ? 'text-accent'
              : isInactive
              ? 'text-amber-400'
              : 'text-accent'
          }`}
        >
          {badgeIcon}
          <span className="text-[10px] font-semibold uppercase tracking-wider">
            {badgeText}
          </span>
        </div>

        {/* Message */}
        <p className="text-sm leading-relaxed text-foreground whitespace-pre-wrap break-words">
          {message}
        </p>

        {/* Action buttons */}
        <div className="flex items-center gap-2 mt-3">
          {showRespondButton && onRespond && (
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => onRespond(message)}
              className="flex items-center gap-1.5 rounded-lg bg-accent/15 hover:bg-accent/25 text-accent px-3 py-1.5 text-xs font-medium transition-colors"
            >
              <MessageCircle className="h-3 w-3" />
              Responder
            </motion.button>
          )}

          {onDismiss && (
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={onDismiss}
              className="flex items-center gap-1 rounded-lg text-muted/60 hover:text-muted px-2 py-1.5 text-xs transition-colors"
              aria-label="Descartar sugerencia"
            >
              <X className="h-3 w-3" />
              Ignorar
            </motion.button>
          )}
        </div>
      </div>
    </motion.div>
  );
}

'use client';

import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MessageCircle } from 'lucide-react';
import ChatInterface from './ChatInterface';
import { useAvatarStore } from '@/stores/useAvatarStore';

// ═══════════════════════════════════════════════════════════════════════
// FLOATING CHAT — Panel flotante sobre el mundo 3D (desktop).
// Colapsable a una burbuja; se abre al hacer click en Evo o en la fogata.
// ═══════════════════════════════════════════════════════════════════════
export default function FloatingChat() {
  const [open, setOpen] = useState(true);
  const [unread, setUnread] = useState(false);
  // Tamaño del panel (se recuerda entre sesiones)
  const [expanded, setExpanded] = useState(false);
  const openRef = useRef(open);
  openRef.current = open;

  useEffect(() => {
    setExpanded(localStorage.getItem('evostate-chat-expanded') === '1');
  }, []);

  const toggleExpanded = () => {
    setExpanded((v) => {
      localStorage.setItem('evostate-chat-expanded', v ? '0' : '1');
      return !v;
    });
  };

  // Click en Evo (avatar) o en la fogata del Hogar → abrir chat
  useEffect(() => {
    const handler = () => {
      setOpen(true);
      setUnread(false);
    };
    window.addEventListener('evo-avatar-click', handler);
    return () => window.removeEventListener('evo-avatar-click', handler);
  }, []);

  // Mensaje nuevo de Evo con el chat cerrado → badge de no leído
  const justReceivedMessage = useAvatarStore((s) => s.justReceivedMessage);
  useEffect(() => {
    if (justReceivedMessage && !openRef.current) setUnread(true);
  }, [justReceivedMessage]);

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.div
            key="chat-panel"
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{
              opacity: 1,
              y: 0,
              scale: 1,
              width: expanded ? 640 : 400,
              height: expanded ? '76vh' : '48vh',
            }}
            exit={{ opacity: 0, y: 24, scale: 0.97 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            className="absolute bottom-4 left-4 z-20 max-w-[calc(100vw-2rem)] min-h-[320px]"
          >
            <ChatInterface
              floating
              onMinimize={() => setOpen(false)}
              expanded={expanded}
              onToggleExpand={toggleExpanded}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Burbuja colapsada */}
      <AnimatePresence>
        {!open && (
          <motion.button
            key="chat-bubble"
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.6 }}
            transition={{ duration: 0.18 }}
            onClick={() => {
              setOpen(true);
              setUnread(false);
            }}
            className="absolute bottom-4 left-4 z-20 flex items-center gap-2 pl-3 pr-4 py-3 rounded-full bg-[#0d1322]/70 hover:bg-[#141b30]/80 backdrop-blur-xl border border-white/10 shadow-lg shadow-black/30 text-white/90 transition-colors group"
            aria-label="Abrir chat con Evo"
          >
            <span className="relative flex items-center justify-center h-8 w-8 rounded-full bg-accent/25">
              <MessageCircle className="h-4 w-4 text-accent" />
              {unread && (
                <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-[#0d1322] animate-pulse" />
              )}
            </span>
            <span className="text-sm font-medium">Hablar con Evo</span>
          </motion.button>
        )}
      </AnimatePresence>
    </>
  );
}

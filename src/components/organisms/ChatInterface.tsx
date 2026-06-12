'use client';

import { useState, useRef, useEffect, useCallback, useMemo, KeyboardEvent } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Send, Loader2, AlertCircle, MessageSquare, Minus, Maximize2, Minimize2 } from 'lucide-react';
import ChatMessage from '@/components/molecules/ChatMessage';
import ProactiveMessage from '@/components/molecules/ProactiveMessage';
import { useChat } from '@/hooks/useChat';
import { useProactive } from '@/hooks/useProactive';
import { useAvatarStore } from '@/stores/useAvatarStore';
import { useAreasStore } from '@/stores/useAreasStore';
import { useNavigationStore } from '@/stores/useNavigationStore';

/** Hilo activo: la fogata (general) o el jardín de un área */
type ThreadId = 'general';
const GENERAL_COLOR = '#8b5cf6';

interface ChatInterfaceProps {
  /** Variante flotante: panel translúcido sobre el mundo 3D */
  floating?: boolean;
  /** Si está presente, muestra el botón de minimizar */
  onMinimize?: () => void;
  /** Estado y toggle del tamaño del panel (grande ↔ compacto) */
  expanded?: boolean;
  onToggleExpand?: () => void;
}

export default function ChatInterface({
  floating = false,
  onMinimize,
  expanded = false,
  onToggleExpand,
}: ChatInterfaceProps) {
  const {
    messages,
    loading,
    error,
    sendMessage,
    clearError,
    isLoadingHistory,
    lastFollowUp,
    clearFollowUp,
    reclassifyMessage,
  } = useChat();

  const {
    welcomeMessage,
    showProactive,
    dismissProactive,
    inactiveAreaMessages,
  } = useProactive();

  const { setIsUserTyping, triggerMessageReceived } = useAvatarStore();

  const [input, setInput] = useState('');
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const prevMessageCount = useRef(messages.length);

  // ─── Hilos de conversación: general + uno por jardín ──────────────
  const areas = useAreasStore((s) => s.areas);
  const activeAreas = useMemo(() => areas.filter((a) => a.isActive), [areas]);
  const [thread, setThread] = useState<ThreadId | string>('general');

  // El hilo sigue al mundo: entrar a un jardín cambia al hilo de su área;
  // volver al overview regresa a la fogata (general)
  const navView = useNavigationStore((s) => s.view);
  const selectedAreaId = useNavigationStore((s) => s.selectedAreaId);
  useEffect(() => {
    if (navView === 'area' && selectedAreaId && activeAreas.some((a) => a.id === selectedAreaId)) {
      setThread(selectedAreaId);
    } else if (navView === 'overview') {
      setThread('general');
    }
  }, [navView, selectedAreaId, activeAreas]);

  const currentArea = thread === 'general' ? null : activeAreas.find((a) => a.id === thread) || null;
  const threadColor = currentArea?.color ?? GENERAL_COLOR;

  // Si el hilo apunta a un área que ya no existe/está archivada → General
  useEffect(() => {
    if (thread !== 'general' && !currentArea && activeAreas.length > 0) {
      setThread('general');
    }
  }, [thread, currentArea, activeAreas.length]);

  // Mensajes visibles: el hilo general muestra todo (visión de fogata);
  // un hilo de área muestra SOLO su conversación
  const visibleMessages = useMemo(() => {
    if (thread === 'general') return messages;
    return messages.filter((m) => m.areaId === thread);
  }, [messages, thread]);

  // ─── Detect user typing ───
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handleInputChange = useCallback(
    (value: string) => {
      setInput(value);
      setIsUserTyping(true);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => setIsUserTyping(false), 1500);
    },
    [setIsUserTyping]
  );

  // ─── "Reflexionar sobre esto con Evo" desde la tarjeta de pensamiento ───
  useEffect(() => {
    const handler = (e: Event) => {
      const content = (e as CustomEvent<string>).detail;
      if (typeof content !== 'string') return;
      setInput(`Quiero reflexionar sobre este pensamiento: "${content}"`);
      textareaRef.current?.focus({ preventScroll: true });
    };
    window.addEventListener('evo-discuss-thought', handler);
    return () => window.removeEventListener('evo-discuss-thought', handler);
  }, []);

  // ─── Detect new assistant message ───
  useEffect(() => {
    if (messages.length > prevMessageCount.current) {
      const last = messages[messages.length - 1];
      if (last?.role === 'assistant') {
        triggerMessageReceived();
      }
    }
    prevMessageCount.current = messages.length;
  }, [messages, triggerMessageReceived]);

  // Auto-scroll al último mensaje. Importante: se desplaza SOLO el
  // contenedor de mensajes — scrollIntoView movía también los ancestros
  // (el panel completo "se subía" dejando hueco abajo).
  const scrollToBottom = useCallback(() => {
    const el = messagesContainerRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading, showProactive, lastFollowUp, thread, scrollToBottom]);

  // Auto-resize textarea
  useEffect(() => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = 'auto';
      textarea.style.height = `${Math.min(textarea.scrollHeight, 120)}px`;
    }
  }, [input]);

  const handleSend = useCallback(async () => {
    if (!input.trim() || loading) return;
    const message = input;
    setInput('');
    setIsUserTyping(false);
    // Reset textarea height
    if (textareaRef.current) textareaRef.current.style.height = 'auto';
    // Clear follow-up when sending a new message
    clearFollowUp();
    try {
      // En un hilo de área, el pensamiento se siembra directo en ella
      await sendMessage(message, thread !== 'general' ? { forcedAreaId: thread } : undefined);
    } catch {
      // Error handled in hook
    }
  }, [input, loading, sendMessage, clearFollowUp, setIsUserTyping, thread]);

  const handleRespondToFollowUp = useCallback(
    (question: string) => {
      setInput(question);
      clearFollowUp();
      // Focus textarea
      textareaRef.current?.focus({ preventScroll: true });
    },
    [clearFollowUp]
  );

  const handleRespondToProactive = useCallback(
    (_message: string) => {
      dismissProactive();
      textareaRef.current?.focus({ preventScroll: true });
    },
    [dismissProactive]
  );

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSend();
      }
    },
    [handleSend]
  );

  return (
    <section
      className={
        floating
          ? 'flex flex-col h-full bg-[#0b1020]/60 backdrop-blur-xl rounded-2xl border border-white/10 shadow-2xl shadow-black/40 overflow-hidden'
          : 'flex flex-col h-full bg-secondary/50 rounded-2xl border border-border/50 overflow-hidden'
      }
      aria-label="Chat con Evo"
      role="region"
    >
      {/* Header */}
      <div
        className={`flex items-center gap-2 px-4 py-2.5 ${
          floating ? 'border-b border-white/[0.07] bg-white/[0.03]' : 'border-b border-border/50 py-3'
        }`}
      >
        <div className="relative flex items-center justify-center h-8 w-8 rounded-full bg-accent/20">
          <MessageSquare className="h-4 w-4 text-accent" />
          {/* Indicador de presencia */}
          <span
            className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ${
              floating ? 'ring-[#10142a]' : 'ring-secondary'
            } ${loading ? 'bg-amber-400 animate-pulse' : 'bg-emerald-400'}`}
          />
        </div>
        <div className="flex-1 min-w-0">
          <h4 className="text-sm font-semibold text-foreground leading-tight">
            Evo
            {currentArea && (
              <span className="font-normal text-white/55"> · {currentArea.icon} {currentArea.name}</span>
            )}
          </h4>
          <p className="text-[10px] text-muted leading-tight">
            {loading
              ? 'Escribiendo…'
              : currentArea
                ? `Conversación enfocada en ${currentArea.name}`
                : 'Tu compañero de reflexión'}
          </p>
        </div>
        {onToggleExpand && (
          <button
            onClick={onToggleExpand}
            className="flex items-center justify-center h-7 w-7 rounded-lg text-muted hover:text-foreground hover:bg-white/10 transition-colors"
            aria-label={expanded ? 'Hacer más pequeño el chat' : 'Hacer más grande el chat'}
            title={expanded ? 'Más pequeño' : 'Más grande'}
          >
            {expanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
        )}
        {onMinimize && (
          <button
            onClick={onMinimize}
            className="flex items-center justify-center h-7 w-7 rounded-lg text-muted hover:text-foreground hover:bg-white/10 transition-colors"
            aria-label="Minimizar chat"
            title="Minimizar"
          >
            <Minus className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* ─── Hilos: fogata (general) + un jardín por área ─── */}
      <div
        className={`flex gap-1 px-2.5 py-1.5 overflow-x-auto scrollbar-none border-b ${
          floating ? 'border-white/[0.07]' : 'border-border/40'
        }`}
        role="tablist"
        aria-label="Hilos de conversación"
      >
        <button
          role="tab"
          aria-selected={thread === 'general'}
          onClick={() => setThread('general')}
          className={`shrink-0 flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium border transition-colors ${
            thread === 'general'
              ? 'text-white'
              : 'text-white/50 border-transparent hover:bg-white/[0.06] hover:text-white/80'
          }`}
          style={
            thread === 'general'
              ? { background: `${GENERAL_COLOR}30`, borderColor: `${GENERAL_COLOR}60` }
              : undefined
          }
        >
          🔥 General
        </button>
        {activeAreas.map((a) => (
          <button
            key={a.id}
            role="tab"
            aria-selected={thread === a.id}
            onClick={() => setThread(a.id)}
            className={`shrink-0 flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium border transition-colors ${
              thread === a.id
                ? 'text-white'
                : 'text-white/50 border-transparent hover:bg-white/[0.06] hover:text-white/80'
            }`}
            style={
              thread === a.id
                ? { background: `${a.color}28`, borderColor: `${a.color}60` }
                : undefined
            }
          >
            {a.icon} {a.name}
          </button>
        ))}
      </div>

      {/* Messages area */}
      <div
        ref={messagesContainerRef}
        className="flex-1 overflow-y-auto px-4 py-3 space-y-3 scrollbar-thin"
        role="list"
        aria-label="Historial de mensajes"
        aria-live="polite"
      >
        {isLoadingHistory && (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-5 w-5 text-muted animate-spin" />
            <span className="ml-2 text-sm text-muted">Cargando historial...</span>
          </div>
        )}

        {/* Welcome proactive message (solo en la fogata) */}
        {!isLoadingHistory && thread === 'general' && showProactive && welcomeMessage && messages.length === 0 && (
          <ProactiveMessage
            message={welcomeMessage}
            type="welcome"
            onDismiss={dismissProactive}
            onRespond={handleRespondToProactive}
          />
        )}

        {/* Empty state — general */}
        {!isLoadingHistory && thread === 'general' && messages.length === 0 && !showProactive && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex flex-col items-center justify-center h-full py-12 text-center"
          >
            <div className="h-12 w-12 rounded-full bg-accent/10 flex items-center justify-center mb-3">
              <MessageSquare className="h-6 w-6 text-accent/60" />
            </div>
            <p className="text-sm text-muted mb-1">¡Hola! Soy Evo 👋</p>
            <p className="text-xs text-muted/70 max-w-[240px]">
              Comparte tus pensamientos, ideas o reflexiones y te ayudaré a
              organizarlos.
            </p>
          </motion.div>
        )}

        {/* Empty state — hilo de área */}
        {!isLoadingHistory && currentArea && visibleMessages.length === 0 && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col items-center justify-center h-full py-12 text-center"
          >
            <div
              className="h-12 w-12 rounded-2xl flex items-center justify-center mb-3 text-2xl"
              style={{ background: `${currentArea.color}1c`, border: `1px solid ${currentArea.color}40` }}
            >
              {currentArea.icon}
            </div>
            <p className="text-sm text-white/85 mb-1 font-medium">
              Tu conversación sobre {currentArea.name}
            </p>
            <p className="text-xs text-white/45 max-w-[250px] leading-relaxed">
              Un hilo aparte, solo para esta área. Todo lo que escribas aquí se
              siembra en su jardín. 🌱
            </p>
          </motion.div>
        )}

        {/* Inactive area check-ins (solo en la fogata) */}
        {!isLoadingHistory && thread === 'general' && messages.length > 0 && inactiveAreaMessages.length > 0 && (
          <AnimatePresence>
            {inactiveAreaMessages.slice(0, 1).map((msg, idx) => (
              <ProactiveMessage
                key={`inactive-${idx}`}
                message={msg}
                type="inactive"
                showRespondButton
                onRespond={handleRespondToFollowUp}
                onDismiss={() => {
                  // Inactive messages are managed by the hook but we can just ignore them
                }}
              />
            ))}
          </AnimatePresence>
        )}

        <AnimatePresence initial={false}>
          {visibleMessages.map((msg) => (
            <ChatMessage
              key={msg.id}
              role={msg.role}
              content={msg.content}
              thoughtId={msg.thoughtId}
              areaId={msg.areaId}
              classification={msg.classification}
              timestamp={msg.timestamp}
              onReclassify={(thoughtId, areaId) => reclassifyMessage(msg.id, thoughtId, areaId)}
            />
          ))}
        </AnimatePresence>

        {/* Typing indicator — solo cuando loading y el último mensaje aún no tiene contenido */}
        {loading && (messages.length === 0 || messages[messages.length - 1]?.role !== 'assistant' || messages[messages.length - 1]?.content === '') && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="flex items-center gap-1.5 px-4 py-2"
            aria-label="Evo está escribiendo"
          >
            <div className="flex gap-1">
              {[0, 1, 2].map((i) => (
                <motion.span
                  key={i}
                  className="block h-2 w-2 rounded-full bg-accent/60"
                  animate={{ y: [0, -4, 0] }}
                  transition={{
                    duration: 0.6,
                    repeat: Infinity,
                    delay: i * 0.15,
                  }}
                />
              ))}
            </div>
            <span className="text-xs text-muted ml-1">Evo está pensando...</span>
          </motion.div>
        )}

        {/* Follow-up suggestion after response */}
        {!loading && lastFollowUp && messages.length > 0 && (
          <ProactiveMessage
            message={lastFollowUp.question}
            type="followup"
            showRespondButton
            onRespond={handleRespondToFollowUp}
            onDismiss={clearFollowUp}
          />
        )}

      </div>

      {/* Error banner */}
      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="px-4 overflow-hidden"
          >
            <div className="flex items-center gap-2 rounded-lg bg-red-500/10 border border-red-500/20 px-3 py-2 mb-2">
              <AlertCircle className="h-4 w-4 text-red-400 shrink-0" />
              <p className="text-xs text-red-300 flex-1">{error}</p>
              <button
                onClick={clearError}
                className="text-xs text-red-400 hover:text-red-300 underline"
                aria-label="Cerrar error"
              >
                Cerrar
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Input area */}
      <div className={floating ? 'border-t border-white/[0.07] px-3 py-2.5' : 'border-t border-border/50 px-3 py-3'}>
        <div className="flex items-end gap-2">
          <textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => handleInputChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              currentArea
                ? `Escribe sobre ${currentArea.name.toLowerCase()}…`
                : 'Escribe un pensamiento...'
            }
            rows={1}
            disabled={loading}
            className={`flex-1 resize-none rounded-xl px-4 py-2.5 text-sm text-foreground placeholder:text-muted/50 focus:outline-none focus:ring-2 focus:ring-accent/40 focus:border-accent/40 transition-all disabled:opacity-50 ${
              floating
                ? 'bg-white/[0.06] border border-white/10'
                : 'bg-tertiary/70 border border-border/50'
            }`}
            aria-label="Escribe tu mensaje"
          />
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={handleSend}
            disabled={!input.trim() || loading}
            className="flex items-center justify-center h-10 w-10 rounded-xl text-white transition-colors disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
            style={{ background: threadColor }}
            aria-label={currentArea ? `Sembrar en ${currentArea.name}` : 'Enviar mensaje'}
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </motion.button>
        </div>
        <p className="text-[10px] text-muted/40 mt-1.5 px-1">
          Enter para enviar · Shift+Enter para nueva línea
        </p>
      </div>
    </section>
  );
}

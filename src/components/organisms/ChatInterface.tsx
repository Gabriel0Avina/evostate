'use client';

import { useState, useRef, useEffect, useCallback, KeyboardEvent } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Send, Loader2, AlertCircle, MessageSquare } from 'lucide-react';
import ChatMessage from '@/components/molecules/ChatMessage';
import ProactiveMessage from '@/components/molecules/ProactiveMessage';
import { useChat } from '@/hooks/useChat';
import { useProactive } from '@/hooks/useProactive';
import { useAvatarStore } from '@/stores/useAvatarStore';

export default function ChatInterface() {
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
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const prevMessageCount = useRef(messages.length);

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

  // Auto-scroll to latest message
  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading, showProactive, lastFollowUp, scrollToBottom]);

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
      await sendMessage(message);
    } catch {
      // Error handled in hook
    }
  }, [input, loading, sendMessage, clearFollowUp, setIsUserTyping]);

  const handleRespondToFollowUp = useCallback(
    (question: string) => {
      setInput(question);
      clearFollowUp();
      // Focus textarea
      textareaRef.current?.focus();
    },
    [clearFollowUp]
  );

  const handleRespondToProactive = useCallback(
    (_message: string) => {
      dismissProactive();
      textareaRef.current?.focus();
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
      className="flex flex-col h-full bg-secondary/50 rounded-2xl border border-border/50 overflow-hidden"
      aria-label="Chat con Evo"
      role="region"
    >
      {/* Header */}
      <div className="flex items-center gap-2 px-4 py-3 border-b border-border/50">
        <div className="flex items-center justify-center h-8 w-8 rounded-full bg-accent/20">
          <MessageSquare className="h-4 w-4 text-accent" />
        </div>
        <div>
          <h4 className="text-sm font-semibold text-foreground">Evo</h4>
          <p className="text-[10px] text-muted">
            {loading ? 'Escribiendo...' : 'Tu compañero de reflexión'}
          </p>
        </div>
      </div>

      {/* Messages area */}
      <div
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

        {/* Welcome proactive message */}
        {!isLoadingHistory && showProactive && welcomeMessage && messages.length === 0 && (
          <ProactiveMessage
            message={welcomeMessage}
            type="welcome"
            onDismiss={dismissProactive}
            onRespond={handleRespondToProactive}
          />
        )}

        {/* Empty state (only if no proactive message) */}
        {!isLoadingHistory && messages.length === 0 && !showProactive && (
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

        {/* Inactive area check-ins (show at top if there are messages) */}
        {!isLoadingHistory && messages.length > 0 && inactiveAreaMessages.length > 0 && (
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
          {messages.map((msg) => (
            <ChatMessage
              key={msg.id}
              role={msg.role}
              content={msg.content}
              thoughtId={msg.thoughtId}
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

        <div ref={messagesEndRef} />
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
      <div className="border-t border-border/50 px-3 py-3">
        <div className="flex items-end gap-2">
          <textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => handleInputChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Escribe un pensamiento..."
            rows={1}
            disabled={loading}
            className="flex-1 resize-none rounded-xl bg-tertiary/70 border border-border/50 px-4 py-2.5 text-sm text-foreground placeholder:text-muted/50 focus:outline-none focus:ring-2 focus:ring-accent/40 focus:border-accent/40 transition-all disabled:opacity-50"
            aria-label="Escribe tu mensaje"
          />
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={handleSend}
            disabled={!input.trim() || loading}
            className="flex items-center justify-center h-10 w-10 rounded-xl bg-accent hover:bg-accent-hover text-white transition-colors disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
            aria-label="Enviar mensaje"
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

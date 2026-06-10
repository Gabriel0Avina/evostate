'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MessageSquare, Sparkles, LogOut } from 'lucide-react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import ChatInterface from '@/components/organisms/ChatInterface';
import dynamic from 'next/dynamic';

const EvoStateCanvas = dynamic(() => import('@/components/3d/EvoStateCanvas'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex items-center justify-center">
      <div className="w-8 h-8 border-2 border-accent/30 border-t-accent rounded-full animate-spin" />
    </div>
  ),
});
const Breadcrumbs = dynamic(() => import('@/components/ui/Breadcrumbs'), { ssr: false });
import { useAuthStore } from '@/stores/useAuthStore';
import { useRouter } from 'next/navigation';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: false },
  },
});

type MobileTab = 'avatar' | 'chat';

function Dashboard() {
  const [activeTab, setActiveTab] = useState<MobileTab>('chat');
  const { user, isAuthenticated, logout } = useAuthStore();
  const router = useRouter();
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    // Give Zustand one tick to rehydrate from localStorage
    const timer = setTimeout(() => {
      setHydrated(true);
    }, 50);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (hydrated && !isAuthenticated) {
      // Force hard redirect to avoid stale router state
      window.location.href = '/login';
    }
  }, [hydrated, isAuthenticated]);

  const handleLogout = () => {
    logout();
    document.cookie = 'evostate-token=; path=/; max-age=0';
    window.location.href = '/login';
  };

  if (!hydrated || !isAuthenticated) {
    return (
      <div className="h-screen w-screen bg-primary flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-accent/30 border-t-accent rounded-full animate-spin" />
          <div className="text-muted text-sm">Cargando EvoState...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen overflow-hidden bg-primary flex flex-col">
      {/* Header bar */}
      <div className="hidden md:flex items-center justify-between px-4 py-2 bg-secondary/50 border-b border-border/20">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-accent" />
          <span className="text-foreground font-semibold text-sm">EvoState</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-muted text-xs">{user?.email}</span>
          <button
            onClick={handleLogout}
            className="text-muted hover:text-foreground transition-colors"
            title="Cerrar sesión"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* === DESKTOP LAYOUT === */}
      <div className="hidden md:flex flex-col flex-1">
        {/* Avatar / Aura section — 55% */}
        <div className="h-[55%] w-full relative">
          <EvoStateCanvas />
          <Breadcrumbs />
        </div>

        {/* Chat section — 45% */}
        <div className="h-[45%] w-full px-4 pb-4">
          <ChatInterface />
        </div>
      </div>

      {/* === MOBILE LAYOUT === */}
      <div className="flex md:hidden flex-col flex-1">
        {/* Mobile header */}
        <div className="flex items-center justify-between px-4 py-2 bg-secondary/50 border-b border-border/20">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-accent" />
            <span className="text-foreground font-semibold text-xs">EvoState</span>
          </div>
          <button
            onClick={handleLogout}
            className="text-muted hover:text-foreground transition-colors"
            title="Cerrar sesión"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>

        {/* Content area */}
        <div className="flex-1 overflow-hidden relative">
          <AnimatePresence mode="wait">
            {activeTab === 'avatar' ? (
              <motion.div
                key="avatar"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.2 }}
                className="absolute inset-0"
              >
                <EvoStateCanvas />
                <Breadcrumbs />
              </motion.div>
            ) : (
              <motion.div
                key="chat"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                transition={{ duration: 0.2 }}
                className="absolute inset-0 p-2"
              >
                <ChatInterface />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Mobile tab bar */}
        <nav
          className="flex border-t border-border/50 bg-secondary/80 backdrop-blur-md"
          role="tablist"
          aria-label="Navegación principal"
        >
          <button
            role="tab"
            aria-selected={activeTab === 'avatar'}
            onClick={() => setActiveTab('avatar')}
            className={`flex-1 flex flex-col items-center gap-1 py-3 text-xs transition-colors ${
              activeTab === 'avatar'
                ? 'text-accent'
                : 'text-muted hover:text-foreground'
            }`}
          >
            <Sparkles className="h-5 w-5" />
            Avatar
          </button>
          <button
            role="tab"
            aria-selected={activeTab === 'chat'}
            onClick={() => setActiveTab('chat')}
            className={`flex-1 flex flex-col items-center gap-1 py-3 text-xs transition-colors ${
              activeTab === 'chat'
                ? 'text-accent'
                : 'text-muted hover:text-foreground'
            }`}
          >
            <MessageSquare className="h-5 w-5" />
            Chat
          </button>
        </nav>
      </div>
    </div>
  );
}

export default function Home() {
  return (
    <QueryClientProvider client={queryClient}>
      <Dashboard />
    </QueryClientProvider>
  );
}

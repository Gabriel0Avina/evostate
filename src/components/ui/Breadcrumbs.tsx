'use client';

import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronRight, Globe, MapPin, Gem } from 'lucide-react';
import { useNavigation } from '@/hooks/useNavigation';

export default function Breadcrumbs() {
  const {
    view,
    selectedAreaName,
    selectedThoughtPreview,
    isTransitioning,
    goToOverview,
    goBack,
  } = useNavigation();

  // Don't show if in overview and not transitioning
  if (view === 'overview' && !isTransitioning) return null;

  const crumbs: { key: string; label: string; icon: React.ReactNode; onClick?: () => void }[] = [];

  // Root: Universo
  crumbs.push({
    key: 'overview',
    label: 'Universo',
    icon: <Globe className="h-3 w-3" />,
    onClick: view !== 'overview' ? goToOverview : undefined,
  });

  // Area level
  if ((view === 'area' || view === 'thought') && selectedAreaName) {
    crumbs.push({
      key: 'area',
      label: selectedAreaName,
      icon: <MapPin className="h-3 w-3" />,
      onClick: view === 'thought' ? goBack : undefined,
    });
  }

  // Thought level
  if (view === 'thought' && selectedThoughtPreview) {
    const preview =
      selectedThoughtPreview.length > 25
        ? selectedThoughtPreview.slice(0, 25) + '…'
        : selectedThoughtPreview;
    crumbs.push({
      key: 'thought',
      label: preview,
      icon: <Gem className="h-3 w-3" />,
    });
  }

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -10 }}
        transition={{ duration: 0.3 }}
        className="absolute top-3 left-3 z-20 flex items-center gap-1"
      >
        <div
          className="flex items-center gap-1 px-3 py-1.5 rounded-full backdrop-blur-md border select-none"
          style={{
            background: 'rgba(10, 14, 26, 0.7)',
            borderColor: 'rgba(255,255,255,0.12)',
          }}
        >
          {crumbs.map((crumb, i) => (
            <React.Fragment key={crumb.key}>
              {i > 0 && (
                <ChevronRight className="h-3 w-3 text-white/30 flex-shrink-0" />
              )}
              <button
                onClick={crumb.onClick}
                disabled={!crumb.onClick || isTransitioning}
                className={`flex items-center gap-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                  crumb.onClick && !isTransitioning
                    ? 'text-white/70 hover:text-accent cursor-pointer'
                    : 'text-white/90 cursor-default'
                }`}
              >
                {crumb.icon}
                {crumb.label}
              </button>
            </React.Fragment>
          ))}
        </div>

        {/* Traveling indicator */}
        {isTransitioning && (
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-full backdrop-blur-md border select-none"
            style={{
              background: 'rgba(139, 92, 246, 0.25)',
              borderColor: 'rgba(139, 92, 246, 0.4)',
            }}
          >
            <motion.span
              animate={{ rotate: 360 }}
              transition={{ repeat: Infinity, duration: 1.5, ease: 'linear' }}
              className="text-[10px]"
            >
              ✨
            </motion.span>
            <span className="text-[10px] text-purple-300 font-medium">Viajando...</span>
          </motion.div>
        )}
      </motion.div>
    </AnimatePresence>
  );
}

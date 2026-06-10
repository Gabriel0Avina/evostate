'use client';

import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { useAvatarStore } from '@/stores/useAvatarStore';

// ─── Speech Bubble (billboard HTML overlay above avatar) ──────────────
const AvatarSpeechBubble = React.memo(function AvatarSpeechBubble() {
  const speechMessage = useAvatarStore((s) => s.speechMessage);
  const speechVisible = useAvatarStore((s) => s.speechVisible);
  const groupRef = useRef<THREE.Group>(null!);
  const floatPhase = useRef(Math.random() * Math.PI * 2);

  // Gentle float animation
  useFrame((_, delta) => {
    if (!groupRef.current) return;
    floatPhase.current += delta * 1.5;
    groupRef.current.position.y = Math.sin(floatPhase.current) * 0.05;
  });

  if (!speechMessage) return null;

  return (
    <group ref={groupRef} position={[0, 1.4, 0]}>
      <Html
        center
        distanceFactor={6}
        style={{
          pointerEvents: 'none',
          userSelect: 'none',
          transition: 'opacity 0.5s ease, transform 0.5s ease',
          opacity: speechVisible ? 1 : 0,
          transform: speechVisible ? 'translateY(0) scale(1)' : 'translateY(10px) scale(0.9)',
        }}
      >
        <div
          style={{
            background: 'rgba(15, 20, 40, 0.85)',
            backdropFilter: 'blur(12px)',
            border: '1px solid rgba(139, 92, 246, 0.3)',
            borderRadius: '12px',
            padding: '8px 14px',
            maxWidth: '200px',
            color: 'rgba(255, 255, 255, 0.9)',
            fontSize: '12px',
            lineHeight: '1.4',
            textAlign: 'center',
            fontFamily: 'system-ui, -apple-system, sans-serif',
            boxShadow: '0 4px 20px rgba(139, 92, 246, 0.15), 0 0 40px rgba(139, 92, 246, 0.05)',
            whiteSpace: 'pre-wrap',
            position: 'relative',
          }}
        >
          {speechMessage}
          {/* Arrow pointer */}
          <div
            style={{
              position: 'absolute',
              bottom: '-6px',
              left: '50%',
              transform: 'translateX(-50%) rotate(45deg)',
              width: '10px',
              height: '10px',
              background: 'rgba(15, 20, 40, 0.85)',
              borderRight: '1px solid rgba(139, 92, 246, 0.3)',
              borderBottom: '1px solid rgba(139, 92, 246, 0.3)',
            }}
          />
        </div>
      </Html>
    </group>
  );
});

export default AvatarSpeechBubble;

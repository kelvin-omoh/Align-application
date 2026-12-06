import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlignLogo } from './AlignLogo';

interface VoltBootLoaderProps {
  onDone?: () => void;
}

export const VoltBootLoader: React.FC<VoltBootLoaderProps> = ({ onDone }) => {
  // Always plays on every browser refresh; only bypassed if explicitly skipped in tests
  const [visible, setVisible] = useState<boolean>(() => {
    try {
      return window.sessionStorage.getItem('volt_booted') !== '1';
    } catch {
      return true;
    }
  });
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!visible) return;

    const start = performance.now();
    const duration = 720; // crisp, signature micro-animation on every refresh
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - start;
      const pct = Math.min(100, Math.round((elapsed / duration) * 100));
      setProgress(pct);
      if (elapsed < duration) {
        rafId = requestAnimationFrame(tick);
      } else {
        setTimeout(() => {
          setVisible(false);
          onDone?.();
        }, 120);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [visible, onDone]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.04 }}
          transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
          className="boot-overlay"
          aria-label="Loading ALIGN"
        >
          <div className="boot-grid" aria-hidden="true" />

          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            style={{
              position: 'relative',
              zIndex: 2,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 16,
              width: 'min(270px, 78vw)',
            }}
          >
            {/* Expanding Lemon Energy Ring + ALIGN Geometric Emblem */}
            <div style={{ position: 'relative', display: 'grid', placeItems: 'center' }}>
              <motion.span
                initial={{ scale: 0.75, opacity: 0.8 }}
                animate={{ scale: 1.75, opacity: 0 }}
                transition={{ duration: 0.75, ease: 'easeOut' }}
                style={{
                  position: 'absolute',
                  width: 60,
                  height: 60,
                  borderRadius: 18,
                  border: '2px solid var(--lemon)',
                  pointerEvents: 'none',
                }}
              />
              <motion.div
                initial={{ scale: 0.85, y: 6 }}
                animate={{ scale: 1, y: 0 }}
                transition={{ type: 'spring', stiffness: 420, damping: 22 }}
                className="brand-mark"
                style={{
                  width: 60,
                  height: 60,
                  borderRadius: 18,
                  boxShadow: '0 0 36px rgba(244, 255, 43, 0.48)',
                }}
              >
                <AlignLogo size={34} variant="on-lemon" />
              </motion.div>
            </div>

            <div style={{ textAlign: 'center' }}>
              <div
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: '1.55rem',
                  fontWeight: 800,
                  letterSpacing: '0.16em',
                }}
              >
                ALIG<span style={{ color: 'var(--lemon)' }}>N</span>
              </div>
              <div
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: '0.66rem',
                  color: 'var(--ink-secondary)',
                  letterSpacing: '0.16em',
                  marginTop: 4,
                  textTransform: 'uppercase',
                }}
              >
                DAILY &amp; TRAVEL PLANNER
              </div>
            </div>

            {/* Laser Progress Sweep */}
            <div style={{ width: '100%' }}>
              <div
                style={{
                  height: 3,
                  width: '100%',
                  borderRadius: 999,
                  background: 'rgba(255, 255, 255, 0.08)',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    height: '100%',
                    width: `${progress}%`,
                    background: 'var(--lemon)',
                    boxShadow: '0 0 14px var(--lemon)',
                    transition: 'width 35ms linear',
                  }}
                />
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

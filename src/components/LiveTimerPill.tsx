import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowCounterClockwise, Pause, Play, Timer, X } from '@phosphor-icons/react';

interface LiveTimerPillProps {
  secondsLeft: number;
  running: boolean;
  isOpen: boolean;
  onToggleOpen: () => void;
}

export const LiveTimerPill: React.FC<LiveTimerPillProps> = ({
  secondsLeft,
  running,
  isOpen,
  onToggleOpen,
}) => {
  const [clickBurst, setClickBurst] = useState(0);
  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  const handleClick = () => {
    setClickBurst((c) => c + 1);
    onToggleOpen();
  };

  return (
    <motion.button
      type="button"
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.86 }}
      animate={
        clickBurst > 0
          ? { scale: [1, 1.14, 0.95, 1.03, 1] }
          : undefined
      }
      transition={{ type: 'spring', stiffness: 520, damping: 18 }}
      className={`timer-pill ${running || isOpen ? 'running' : ''}`}
      style={{ position: 'relative', overflow: 'visible' }}
      onClick={handleClick}
      title={running ? 'View active countdown' : 'Open countdown timer'}
      aria-label="Toggle countdown timer"
    >
      {/* Expanding Electric-Lemon Click Ripple */}
      <AnimatePresence>
        {clickBurst > 0 && (
          <motion.span
            key={clickBurst}
            initial={{ scale: 0.85, opacity: 0.85 }}
            animate={{ scale: 1.65, opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45, ease: 'easeOut' }}
            style={{
              position: 'absolute',
              inset: -2,
              borderRadius: 999,
              border: '2px solid var(--lemon)',
              pointerEvents: 'none',
            }}
          />
        )}
      </AnimatePresence>

      {running ? (
        <>
          <span className="pulse-dot" />
          <span>
            {mins}:{secs}
          </span>
        </>
      ) : (
        <>
          <motion.span
            key={`icon-${clickBurst}`}
            initial={clickBurst > 0 ? { rotate: -18, scale: 1.25 } : false}
            animate={{ rotate: 0, scale: 1 }}
            transition={{ type: 'spring', stiffness: 500, damping: 16 }}
            style={{ display: 'inline-flex', alignItems: 'center' }}
          >
            <Timer size={16} weight="duotone" style={{ color: 'var(--accent-text)' }} />
          </motion.span>
          <span className="timer-label" style={{ color: 'var(--ink-secondary)', fontSize: '0.76rem' }}>
            Timer
          </span>
        </>
      )}
    </motion.button>
  );
};

interface CountdownBarProps {
  visible: boolean;
  activeLabel: string | null;
  secondsLeft: number;
  running: boolean;
  onToggleRun: () => void;
  onReset: () => void;
  onClose: () => void;
}

export const CountdownBar: React.FC<CountdownBarProps> = ({
  visible,
  activeLabel,
  secondsLeft,
  running,
  onToggleRun,
  onReset,
  onClose,
}) => {
  const [pulseCount, setPulseCount] = useState(0);
  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  const handleToggle = () => {
    setPulseCount((c) => c + 1);
    onToggleRun();
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.section
          initial={{ opacity: 0, y: -18, scale: 0.92 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -14, scale: 0.94 }}
          transition={{ type: 'spring', stiffness: 420, damping: 20 }}
          aria-label="Active countdown timer"
          className="surface-card lemon-accent"
          style={{
            marginTop: 14,
            padding: '16px 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
            flexWrap: 'wrap',
          }}
        >
          {/* Left: Status & Task Name */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0, flex: '1 1 180px' }}>
            <div style={{ position: 'relative', flexShrink: 0 }}>
              {running && (
                <motion.span
                  key={`ring-${pulseCount}`}
                  initial={{ scale: 0.85, opacity: 0.75 }}
                  animate={{ scale: 1.65, opacity: 0 }}
                  transition={{ duration: 0.65, ease: 'easeOut' }}
                  style={{
                    position: 'absolute',
                    inset: -2,
                    borderRadius: 14,
                    border: '2px solid var(--lemon)',
                    pointerEvents: 'none',
                  }}
                />
              )}
              <motion.div
                animate={running ? { scale: [1, 1.08, 1] } : { scale: 1 }}
                transition={{ repeat: running ? Infinity : 0, duration: 1.8, ease: 'easeInOut' }}
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 12,
                  background: 'var(--lemon-tint-strong)',
                  border: '1px solid var(--lemon-border)',
                  color: 'var(--accent-text)',
                  display: 'grid',
                  placeItems: 'center',
                }}
              >
                <Timer size={20} weight="duotone" />
              </motion.div>
            </div>
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  fontFamily: 'var(--font-mono)',
                  fontSize: '0.68rem',
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                  color: 'var(--accent-text)',
                }}
              >
                {running && <span className="pulse-dot" style={{ width: 6, height: 6 }} />}
                {running ? 'Timer Running' : 'Timer Paused'}
              </div>
              <div
                style={{
                  fontWeight: 700,
                  fontSize: '0.96rem',
                  marginTop: 2,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {activeLabel || 'Focus Countdown'}
              </div>
            </div>
          </div>

          {/* Center: Large Crisp Countdown Readout with Bounce Pop */}
          <motion.div
            key={`digits-${pulseCount}`}
            initial={pulseCount > 0 ? { scale: 1.15 } : false}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 460, damping: 18 }}
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: '1.85rem',
              fontWeight: 800,
              letterSpacing: '0.04em',
              color: 'var(--accent-text)',
              lineHeight: 1,
            }}
          >
            {mins}:{secs}
          </motion.div>

          {/* Right: Spacious Bouncy Controls */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <motion.button
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.88 }}
              transition={{ type: 'spring', stiffness: 500, damping: 18 }}
              type="button"
              className="btn-lemon"
              style={{ padding: '9px 16px' }}
              onClick={handleToggle}
              aria-label={running ? 'Pause timer' : 'Resume timer'}
            >
              {running ? (
                <>
                  <Pause size={15} weight="fill" /> Pause
                </>
              ) : (
                <>
                  <Play size={15} weight="fill" /> Start
                </>
              )}
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.88 }}
              transition={{ type: 'spring', stiffness: 500, damping: 18 }}
              type="button"
              className="btn-ghost"
              style={{ padding: '9px 14px' }}
              onClick={onReset}
              aria-label="Reset timer"
            >
              <ArrowCounterClockwise size={15} weight="bold" /> Reset
            </motion.button>
            <motion.button
              whileTap={{ scale: 0.86 }}
              type="button"
              className="btn-icon"
              onClick={onClose}
              aria-label="Close timer"
              title="Close timer"
            >
              <X size={15} />
            </motion.button>
          </div>
        </motion.section>
      )}
    </AnimatePresence>
  );
};

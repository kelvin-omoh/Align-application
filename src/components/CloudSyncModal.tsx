import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { User } from 'firebase/auth';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Cloud,
  Compass,
  Edit3,
  Eye,
  EyeOff,
  Flame,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  Moon,
  Plane,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  User as UserIcon,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import { formatAuthError, SyncStatus } from '../hooks/useCloudPlanner';
import { AlignLogo } from './AlignLogo';

interface CloudSyncModalProps {
  open: boolean;
  variant?: 'modal' | 'fullscreen';
  onClose: () => void;
  onContinueAsGuest?: () => void;
  user: User | null;
  isOnline: boolean;
  syncStatus: SyncStatus;
  syncError: string | null;
  lastSyncedAt: string | null;
  onSyncNow: () => Promise<void>;
  onGoogleSignIn: () => Promise<void>;
  onEmailSignIn: (email: string, password: string) => Promise<void>;
  onEmailSignUp: (name: string, email: string, password: string) => Promise<void>;
  onUpdateDisplayName: (name: string) => Promise<void>;
  onResendVerification: () => Promise<void>;
  onResetPassword: (email: string) => Promise<void>;
  onSignOut: () => Promise<void>;
}

type AuthMode = 'signin' | 'signup' | 'reset';

interface VibeOption {
  id: string;
  label: string;
  tagline: string;
  icon: React.ReactNode;
}

const VIBES: VibeOption[] = [
  { id: 'volt', label: 'Founder', tagline: 'Building category-defining empires', icon: <Zap size={14} /> },
  { id: 'jet', label: 'Global Jet', tagline: 'Private terminals & world summits', icon: <Plane size={14} /> },
  { id: 'nomad', label: 'Visionary', tagline: 'Designing the next decade', icon: <Compass size={14} /> },
  { id: 'fire', label: 'Chairman', tagline: 'Commanding every boardroom', icon: <Flame size={14} /> },
  { id: 'night', label: 'Legend', tagline: 'Quiet power, relentless craft', icon: <Moon size={14} /> },
];

function getVoltCharge(pw: string): {
  level: number;
  label: string;
  color: string;
} {
  if (!pw) return { level: 0, label: '', color: 'var(--border-subtle)' };
  let score = 1;
  if (pw.length >= 6) score = 2;
  if (pw.length >= 8 && (/[0-9]/.test(pw) || /[A-Z]/.test(pw))) score = 3;
  if (pw.length >= 10 && /[^A-Za-z0-9]/.test(pw)) score = 4;

  if (score === 1) return { level: 1, label: 'Spark ✨', color: '#fbbf24' };
  if (score === 2) return { level: 2, label: 'Charged ⚡', color: '#d4f000' };
  if (score === 3) return { level: 3, label: 'Turbo 🚀', color: '#e9ff2d' };
  return { level: 4, label: 'Max Volt 🔥', color: '#f4ff6b' };
}

export const CloudSyncModal: React.FC<CloudSyncModalProps> = ({
  open,
  variant = 'modal',
  onClose,
  onContinueAsGuest,
  user,
  isOnline,
  syncStatus,
  syncError,
  lastSyncedAt,
  onSyncNow,
  onGoogleSignIn,
  onEmailSignIn,
  onEmailSignUp,
  onUpdateDisplayName,
  onResendVerification,
  onResetPassword,
  onSignOut,
}) => {
  const [mode, setMode] = useState<AuthMode>('signin');
  const [selectedVibe, setSelectedVibe] = useState<string>('volt');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSuccess, setAuthSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Profile name edit state
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [verifySent, setVerifySent] = useState(false);

  const activeVibe = useMemo(
    () => VIBES.find((v) => v.id === selectedVibe) || VIBES[0],
    [selectedVibe]
  );
  const charge = useMemo(() => getVoltCharge(password), [password]);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setAuthError(null);
    setAuthSuccess(null);
  };

  const handleGoogle = async () => {
    setAuthError(null);
    setAuthSuccess(null);
    setBusy(true);
    try {
      await onGoogleSignIn();
      if (variant === 'fullscreen') onClose();
    } catch (err: unknown) {
      setAuthError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail) return;

    setAuthError(null);
    setAuthSuccess(null);

    if (mode !== 'reset' && password.length < 6) {
      setAuthError('Give your passkey at least 6 characters so it stays safe.');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'reset') {
        await onResetPassword(cleanEmail);
        setAuthSuccess('Magic reset link sent! Check your inbox.');
      } else if (mode === 'signin') {
        await onEmailSignIn(cleanEmail, password);
        setPassword('');
        if (variant === 'fullscreen') onClose();
      } else {
        const chosenName = displayName.trim() || cleanEmail.split('@')[0] || 'Explorer';
        await onEmailSignUp(chosenName, cleanEmail, password);
        setPassword('');
        setDisplayName('');
        setAuthSuccess('Passport issued! Welcome to VOLT.DAY ⚡');
        if (variant === 'fullscreen') {
          setTimeout(() => onClose(), 700);
        }
      }
    } catch (err: unknown) {
      setAuthError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameDraft.trim()) return;
    setBusy(true);
    try {
      await onUpdateDisplayName(nameDraft.trim());
      setEditingName(false);
    } finally {
      setBusy(false);
    }
  };

  const handleResendVerify = async () => {
    setBusy(true);
    try {
      await onResendVerification();
      setVerifySent(true);
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    setBusy(true);
    try {
      await onSignOut();
      setEditingName(false);
      setVerifySent(false);
    } finally {
      setBusy(false);
    }
  };

  const previewName =
    displayName.trim() || (email.includes('@') ? email.split('@')[0] : 'YOU');

  const initials = (user?.displayName || user?.email || 'V')
    .split(/[\s@]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="modal-backdrop"
          onClick={variant === 'modal' ? onClose : undefined}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 14 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="modal-card"
            style={{
              maxWidth: 460,
              maxHeight: '92vh',
              overflowY: 'auto',
              padding: 20,
              background:
                'linear-gradient(165deg, rgba(22, 22, 30, 0.94) 0%, rgba(10, 10, 14, 0.98) 100%)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top Bar */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 14,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <motion.div
                  whileHover={{ scale: 1.06 }}
                  className="brand-mark"
                  style={{ width: 38, height: 38 }}
                >
                  <AlignLogo size={22} variant="on-lemon" />
                </motion.div>
                <div>
                  <div
                    style={{
                      fontFamily: 'var(--font-display)',
                      fontWeight: 800,
                      fontSize: '1.12rem',
                      letterSpacing: '0.12em',
                    }}
                  >
                    ALIG<span style={{ color: 'var(--lemon)' }}>N</span>
                  </div>
                  <div
                    style={{
                      fontSize: '0.72rem',
                      color: 'var(--ink-secondary)',
                    }}
                  >
                    {user
                      ? 'Cloud Passport Active'
                      : mode === 'signup'
                      ? 'Claim your personal passport'
                      : mode === 'reset'
                      ? 'Lost your key? No stress.'
                      : 'Ready to roll?'}
                  </div>
                </div>
              </div>

              {variant === 'modal' && (
                <motion.button
                  whileTap={{ scale: 0.86 }}
                  type="button"
                  className="btn-icon"
                  onClick={onClose}
                  aria-label="Close authentication modal"
                >
                  <X size={16} />
                </motion.button>
              )}
            </div>

            {!isOnline && (
              <div
                style={{
                  marginBottom: 12,
                  padding: '9px 12px',
                  borderRadius: 12,
                  background: 'var(--lemon-tint)',
                  border: '1px solid var(--lemon-border)',
                  color: 'var(--lemon)',
                  fontSize: '0.78rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <WifiOff size={14} style={{ flexShrink: 0 }} />
                <span>No connection right now — continue as guest and sign in anytime.</span>
              </div>
            )}

            {user ? (
              /* Signed-In Profile Center */
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div
                  style={{
                    padding: 16,
                    borderRadius: 20,
                    background:
                      'linear-gradient(135deg, var(--lemon-tint-strong) 0%, var(--bg-elevated) 72%)',
                    border: '1px solid var(--lemon-border)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 14,
                  }}
                >
                  <div
                    style={{
                      width: 52,
                      height: 52,
                      borderRadius: 16,
                      background: 'var(--lemon)',
                      color: 'var(--ink-on-lemon)',
                      fontFamily: 'var(--font-display)',
                      fontWeight: 800,
                      fontSize: '1.15rem',
                      display: 'grid',
                      placeItems: 'center',
                      flexShrink: 0,
                      boxShadow: 'var(--lemon-glow)',
                    }}
                  >
                    {initials}
                  </div>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    {editingName ? (
                      <form
                        onSubmit={handleSaveName}
                        style={{ display: 'flex', gap: 6, alignItems: 'center' }}
                      >
                        <input
                          className="field-input"
                          style={{ padding: '6px 10px', fontSize: '0.85rem' }}
                          value={nameDraft}
                          onChange={(e) => setNameDraft(e.target.value)}
                          placeholder="Your nickname"
                          autoFocus
                        />
                        <button
                          type="submit"
                          className="btn-lemon"
                          style={{ padding: '6px 10px', fontSize: '0.75rem' }}
                          disabled={busy}
                        >
                          <Check size={13} />
                        </button>
                      </form>
                    ) : (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span
                          style={{
                            color: 'var(--ink-primary)',
                            fontWeight: 700,
                            fontSize: '1rem',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {user.displayName || 'VOLT Explorer'}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setNameDraft(user.displayName || '');
                            setEditingName(true);
                          }}
                          title="Edit display name"
                          style={{ color: 'var(--ink-muted)', padding: 2 }}
                        >
                          <Edit3 size={13} />
                        </button>
                        <ShieldCheck size={15} style={{ color: 'var(--lemon)', flexShrink: 0 }} />
                      </div>
                    )}

                    <div
                      style={{
                        fontSize: '0.78rem',
                        color: 'var(--ink-secondary)',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        marginTop: 2,
                      }}
                    >
                      {user.email}
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        marginTop: 6,
                        flexWrap: 'wrap',
                      }}
                    >
                      <span
                        style={{
                          fontSize: '0.68rem',
                          fontFamily: 'var(--font-mono)',
                          color: 'var(--lemon)',
                          background: 'var(--glass-chip-bg)',
                          padding: '2px 8px',
                          borderRadius: 999,
                          border: '1px solid var(--lemon-border)',
                        }}
                      >
                        {syncStatus.toUpperCase()}
                        {lastSyncedAt ? ` • ${lastSyncedAt}` : ''}
                      </span>
                      {user.emailVerified ? (
                        <span
                          style={{
                            fontSize: '0.68rem',
                            color: 'var(--accent-emerald)',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 3,
                          }}
                        >
                          <CheckCircle2 size={11} /> Verified
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={handleResendVerify}
                          disabled={busy || verifySent}
                          style={{
                            fontSize: '0.7rem',
                            color: 'var(--accent-amber)',
                            textDecoration: 'underline',
                          }}
                        >
                          {verifySent ? 'Verification sent ✓' : 'Verify email'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {syncError && (
                  <div
                    style={{
                      padding: '10px 13px',
                      borderRadius: 12,
                      background: 'rgba(255, 93, 93, 0.12)',
                      border: '1px solid rgba(255, 93, 93, 0.35)',
                      color: '#ff8a8a',
                      fontSize: '0.8rem',
                      display: 'flex',
                      gap: 8,
                      alignItems: 'flex-start',
                    }}
                  >
                    <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                    <span>{syncError}</span>
                  </div>
                )}

                <div style={{ display: 'flex', gap: 10 }}>
                  <motion.button
                    whileTap={{ scale: 0.95 }}
                    type="button"
                    className="btn-ghost"
                    style={{ flex: 1 }}
                    onClick={onSyncNow}
                    disabled={syncStatus === 'saving' || !isOnline}
                  >
                    <RefreshCw size={14} /> Sync Now
                  </motion.button>
                  <motion.button
                    whileTap={{ scale: 0.95 }}
                    type="button"
                    className="btn-lemon"
                    style={{ flex: 1 }}
                    onClick={handleSignOut}
                    disabled={busy}
                  >
                    <LogOut size={15} /> Sign Out
                  </motion.button>
                </div>
              </div>
            ) : (
              /* Unique Fun Live VOLT Passport Auth Flow */
              <div style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
                {/* Live Interactive Mini Boarding-Pass Identity Card */}
                <motion.div
                  layout
                  style={{
                    borderRadius: 18,
                    background:
                      'linear-gradient(135deg, var(--lemon-tint-strong) 0%, var(--bg-elevated) 72%)',
                    border: '1px solid var(--lemon-border)',
                    padding: '13px 15px',
                    position: 'relative',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                    }}
                  >
                    <div>
                      <div
                        style={{
                          fontFamily: 'var(--font-mono)',
                          fontSize: '0.62rem',
                          letterSpacing: '0.12em',
                          color: 'var(--lemon)',
                          textTransform: 'uppercase',
                        }}
                      >
                        ALIGN PASS • {activeVibe.label}
                      </div>
                      <div
                        style={{
                          fontFamily: 'var(--font-display)',
                          fontSize: '1.25rem',
                          fontWeight: 800,
                          marginTop: 2,
                          textTransform: 'uppercase',
                          letterSpacing: '0.02em',
                        }}
                      >
                        {previewName}
                      </div>
                      <div style={{ fontSize: '0.73rem', color: 'var(--ink-secondary)' }}>
                        {activeVibe.tagline}
                      </div>
                    </div>

                    <motion.div
                      key={selectedVibe}
                      initial={{ scale: 0.6, rotate: -18 }}
                      animate={{ scale: 1, rotate: 0 }}
                      transition={{ type: 'spring', stiffness: 450, damping: 20 }}
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: 14,
                        background: 'var(--lemon)',
                        color: 'var(--ink-on-lemon)',
                        display: 'grid',
                        placeItems: 'center',
                        boxShadow: 'var(--lemon-glow)',
                        flexShrink: 0,
                      }}
                    >
                      {activeVibe.icon}
                    </motion.div>
                  </div>

                  {/* Interactive Vibe Picker Chips on Sign Up */}
                  {mode === 'signup' && (
                    <div
                      className="scroll-chips"
                      style={{ marginTop: 11, gap: 6, paddingBottom: 0 }}
                    >
                      {VIBES.map((vibe) => {
                        const active = selectedVibe === vibe.id;
                        return (
                          <motion.button
                            key={vibe.id}
                            whileTap={{ scale: 0.9 }}
                            type="button"
                            onClick={() => setSelectedVibe(vibe.id)}
                            style={{
                              flexShrink: 0,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                              padding: '5px 10px',
                              borderRadius: 999,
                              fontSize: '0.7rem',
                              fontWeight: 700,
                              background: active ? 'var(--lemon)' : 'var(--glass-chip-bg)',
                              color: active ? 'var(--ink-on-lemon)' : 'var(--ink-secondary)',
                              border: `1px solid ${
                                active ? 'var(--lemon)' : 'var(--border-subtle)'
                              }`,
                            }}
                          >
                            {vibe.icon} {vibe.label}
                          </motion.button>
                        );
                      })}
                    </div>
                  )}
                </motion.div>

                {/* Animated Mode Switcher */}
                <div
                  className="sheet-switcher"
                  style={{ gridTemplateColumns: '1fr 1fr 1fr' }}
                  role="group"
                  aria-label="Authentication method"
                >
                  {(
                    [
                      { id: 'signin', label: 'Sign In' },
                      { id: 'signup', label: 'Join ALIGN' },
                      { id: 'reset', label: 'Reset' },
                    ] as { id: AuthMode; label: string }[]
                  ).map((tab) => {
                    const active = mode === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => switchMode(tab.id)}
                        style={{
                          position: 'relative',
                          padding: '9px 8px',
                          borderRadius: 10,
                          fontSize: '0.8rem',
                          fontWeight: 700,
                          color: active ? 'var(--ink-on-lemon)' : 'var(--ink-secondary)',
                          zIndex: 1,
                        }}
                      >
                        {active && (
                          <motion.div
                            layoutId="auth-mode-pill"
                            transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                            style={{
                              position: 'absolute',
                              inset: 0,
                              borderRadius: 10,
                              background: 'var(--lemon)',
                              boxShadow: 'var(--lemon-glow)',
                              zIndex: -1,
                            }}
                          />
                        )}
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                {/* One-Tap Google Sign-In */}
                {mode !== 'reset' && (
                  <>
                    <motion.button
                      whileHover={{ scale: 1.01 }}
                      whileTap={{ scale: 0.96 }}
                      type="button"
                      className="btn-lemon"
                      style={{ width: '100%', padding: '12px 18px' }}
                      onClick={handleGoogle}
                      disabled={busy || !isOnline}
                    >
                      {busy ? <Loader2 size={16} /> : <Cloud size={16} />}
                      One-Tap Google Sign In
                    </motion.button>

                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        color: 'var(--ink-muted)',
                        fontSize: '0.7rem',
                        fontFamily: 'var(--font-mono)',
                      }}
                    >
                      <div style={{ flex: 1, height: 1, background: 'var(--border-subtle)' }} />
                      OR QUICK EMAIL
                      <div style={{ flex: 1, height: 1, background: 'var(--border-subtle)' }} />
                    </div>
                  </>
                )}

                {/* Effortless Form */}
                <form
                  onSubmit={handleFormSubmit}
                  style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
                >
                  {mode === 'signup' && (
                    <div style={{ position: 'relative' }}>
                      <UserIcon
                        size={15}
                        style={{
                          position: 'absolute',
                          left: 13,
                          top: '50%',
                          transform: 'translateY(-50%)',
                          color: 'var(--lemon)',
                        }}
                      />
                      <input
                        type="text"
                        className="field-input"
                        style={{ paddingLeft: 38 }}
                        placeholder="What should we call you? (optional)"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        autoComplete="name"
                      />
                    </div>
                  )}

                  <div style={{ position: 'relative' }}>
                    <Mail
                      size={15}
                      style={{
                        position: 'absolute',
                        left: 13,
                        top: '50%',
                        transform: 'translateY(-50%)',
                        color: 'var(--ink-muted)',
                      }}
                    />
                    <input
                      type="email"
                      className="field-input"
                      style={{ paddingLeft: 38 }}
                      placeholder="Your email address"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      autoComplete="email"
                      required
                    />
                  </div>

                  {mode !== 'reset' && (
                    <div>
                      <div style={{ position: 'relative' }}>
                        <KeyRound
                          size={15}
                          style={{
                            position: 'absolute',
                            left: 13,
                            top: '50%',
                            transform: 'translateY(-50%)',
                            color: 'var(--ink-muted)',
                          }}
                        />
                        <input
                          id="auth-password"
                          type={showPassword ? 'text' : 'password'}
                          className="field-input"
                          style={{ paddingLeft: 38, paddingRight: 42 }}
                          placeholder={
                            mode === 'signup'
                              ? 'Pick a passkey (6+ chars)'
                              : 'Your password'
                          }
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                          minLength={6}
                          required
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((s) => !s)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          aria-controls="auth-password"
                          aria-pressed={showPassword}
                          className="password-visibility-toggle"
                        >
                          {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                        </button>
                      </div>

                      {/* Playful Volt Charge Bar on Sign Up */}
                      {mode === 'signup' && password.length > 0 && (
                        <div style={{ marginTop: 7 }}>
                          <div
                            style={{
                              display: 'grid',
                              gridTemplateColumns: 'repeat(4, 1fr)',
                              gap: 5,
                            }}
                          >
                            {[1, 2, 3, 4].map((bar) => (
                              <div
                                key={bar}
                                style={{
                                  height: 4,
                                  borderRadius: 999,
                                  background:
                                    charge.level >= bar
                                      ? charge.color
                                      : 'var(--glass-subtle-bg)',
                                  transition: 'background 0.25s ease',
                                }}
                              />
                            ))}
                          </div>
                          <div
                            style={{
                              textAlign: 'right',
                              fontSize: '0.7rem',
                              fontFamily: 'var(--font-mono)',
                              color: charge.color,
                              fontWeight: 700,
                              marginTop: 4,
                            }}
                          >
                            {charge.label}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {authError && (
                    <div
                      style={{
                        padding: '10px 12px',
                        borderRadius: 12,
                        background: 'rgba(255, 93, 93, 0.12)',
                        border: '1px solid rgba(255, 93, 93, 0.35)',
                        color: '#ff9494',
                        fontSize: '0.78rem',
                        display: 'flex',
                        gap: 8,
                        alignItems: 'flex-start',
                      }}
                    >
                      <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                      <span>{authError}</span>
                    </div>
                  )}

                  {authSuccess && (
                    <div
                      style={{
                        padding: '10px 12px',
                        borderRadius: 12,
                        background: 'var(--lemon-tint-strong)',
                        border: '1px solid var(--lemon-border)',
                        color: 'var(--lemon)',
                        fontSize: '0.8rem',
                        display: 'flex',
                        gap: 8,
                        alignItems: 'center',
                      }}
                    >
                      <CheckCircle2 size={15} style={{ flexShrink: 0 }} />
                      <span>{authSuccess}</span>
                    </div>
                  )}

                  <motion.button
                    whileTap={{ scale: 0.96 }}
                    type="submit"
                    className="btn-ghost"
                    style={{
                      width: '100%',
                      padding: '12px 16px',
                      borderColor: 'var(--lemon-border)',
                      color: 'var(--ink-primary)',
                    }}
                    disabled={busy || !isOnline}
                  >
                    {busy ? (
                      <Loader2 size={15} />
                    ) : mode === 'reset' ? (
                      <KeyRound size={15} />
                    ) : (
                      <Sparkles size={15} style={{ color: 'var(--lemon)' }} />
                    )}
                    {mode === 'signin'
                      ? 'Sign In'
                      : mode === 'signup'
                      ? 'Create Account'
                      : 'Send Reset Link'}
                  </motion.button>
                </form>

                {/* Instant Zero-Friction Guest Jump-In */}
                <motion.button
                  whileTap={{ scale: 0.96 }}
                  type="button"
                  onClick={() => {
                    if (onContinueAsGuest) onContinueAsGuest();
                    onClose();
                  }}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    fontSize: '0.8rem',
                    color: 'var(--lemon)',
                    padding: '6px 0 2px',
                    fontWeight: 700,
                  }}
                >
                  <Zap size={13} /> Skip for now — Jump straight in
                </motion.button>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { User } from 'firebase/auth';
import { fadeUpItem, staggerContainer } from '../lib/motion';
import {
  Award,
  Briefcase,
  Check,
  Cloud,
  CloudOff,
  Compass,
  Copy,
  Download,
  Edit3,
  Flame,
  LogOut,
  MapPin,
  Moon,
  Palette,
  Plane,
  RefreshCw,
  RotateCcw,
  Share,
  ShieldCheck,
  Sliders,
  Smartphone,
  Sparkles,
  Sun,
  Trash2,
  UserRound,
  WifiOff,
  Zap,
} from 'lucide-react';
import { DailyMovement, ExecutiveProfile, Trip, WeekdayItem } from '../types';
import { SyncStatus } from '../hooks/useCloudPlanner';
import type { InstallEnvironment } from '../hooks/usePwaInstall';
import {
  ACCENT_PRESETS,
  CornerStyle,
  SURFACE_PRESETS,
  ThemeSettings,
} from '../lib/theme';

interface ProfileViewProps {
  profile: ExecutiveProfile;
  onUpdateProfile: (patch: Partial<ExecutiveProfile>) => void;
  user: User | null;
  isOnline: boolean;
  hasPendingSync: boolean;
  syncStatus: SyncStatus;
  lastSyncedAt: string | null;
  onOpenAuth: () => void;
  onSyncNow: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onUpdateFirebaseName: (name: string) => Promise<void>;
  movements: DailyMovement[];
  weekItems: WeekdayItem[];
  trips: Trip[];
  canInstallPwa: boolean;
  isInstalledPwa: boolean;
  installEnv: InstallEnvironment;
  onInstallPwa: () => Promise<boolean>;
  onClearAllData: () => void;
  theme: ThemeSettings;
  onUpdateTheme: (patch: Partial<ThemeSettings>) => void;
  onResetTheme: () => void;
}

const VIBE_BADGES = [
  { id: 'Founder', icon: <Zap size={13} /> },
  { id: 'Global Jet', icon: <Plane size={13} /> },
  { id: 'Visionary', icon: <Compass size={13} /> },
  { id: 'Chairman', icon: <Flame size={13} /> },
  { id: 'Legend', icon: <Moon size={13} /> },
];

type SettingsSection = 'profile' | 'appearance' | 'app' | 'account';

const SETTINGS_SECTIONS: { id: SettingsSection; label: string; icon: React.ReactNode }[] = [
  { id: 'profile', label: 'Profile', icon: <UserRound size={15} /> },
  { id: 'appearance', label: 'Appearance', icon: <Palette size={15} /> },
  { id: 'app', label: 'Install App', icon: <Smartphone size={15} /> },
  { id: 'account', label: 'Account & Data', icon: <ShieldCheck size={15} /> },
];

const SECTION_STORAGE_KEY = 'align_settings_section_v1';

export const ProfileView: React.FC<ProfileViewProps> = ({
  profile,
  onUpdateProfile,
  user,
  isOnline,
  hasPendingSync,
  syncStatus,
  lastSyncedAt,
  onOpenAuth,
  onSyncNow,
  onSignOut,
  onUpdateFirebaseName,
  movements,
  weekItems,
  trips,
  canInstallPwa,
  isInstalledPwa,
  installEnv,
  onInstallPwa,
  onClearAllData,
  theme,
  onUpdateTheme,
  onResetTheme,
}) => {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(user?.displayName || profile.name);
  const [role, setRole] = useState(profile.role);
  const [homeHub, setHomeHub] = useState(profile.homeHub);
  const [motto, setMotto] = useState(profile.motto);
  const [saving, setSaving] = useState(false);
  const [showInstallGuide, setShowInstallGuide] = useState(false);
  const [installError, setInstallError] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [section, setSection] = useState<SettingsSection>(() => {
    try {
      const saved = window.localStorage.getItem(SECTION_STORAGE_KEY);
      if (saved === 'profile' || saved === 'appearance' || saved === 'app' || saved === 'account') {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'profile';
  });

  const changeSection = (next: SettingsSection) => {
    setSection(next);
    try {
      window.localStorage.setItem(SECTION_STORAGE_KEY, next);
    } catch {
      // ignore
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const isSecure = typeof window === 'undefined' ? true : window.isSecureContext;

  const handleInstallClick = async () => {
    // 1. Native one-tap install: Chrome, Edge, Samsung Internet, Opera, Brave (Android, Windows, Mac, Linux, ChromeOS)
    if (canInstallPwa) {
      try {
        const ok = await onInstallPwa();
        if (ok) return;
      } catch {
        setInstallError(true);
      }
    }
    // 2. iPhone / iPad (any browser): open the native share menu right away — one tap on "Add to Home Screen" finishes it
    if (
      installEnv.platform === 'ios' &&
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function'
    ) {
      setShowInstallGuide(true);
      try {
        await navigator.share({
          title: 'ALIGN — Daily & Travel Planner',
          url: window.location.origin,
        });
      } catch {
        // Share menu dismissed — the short hint stays visible
      }
      return;
    }
    // 3. Every other browser: show the one-line instruction for this exact browser
    setShowInstallGuide(true);
  };

  const handleCopyAppLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const displayName = user?.displayName || profile.name || 'Your Name';
  const initials = (user?.displayName || profile.name || 'V')
    .split(/[\s@]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  const completedToday = movements.filter((m) => m.completed).length;
  const executionPct = movements.length
    ? Math.round((completedToday / movements.length) * 100)
    : 0;
  const totalWeekHours =
    Math.round(
      (weekItems.reduce((sum, i) => sum + i.durationMin, 0) / 60) * 10
    ) / 10;
  const activeTripsCount = trips.filter((t) => t.status !== 'completed').length;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const cleanName = name.trim();
      onUpdateProfile({
        name: cleanName,
        role: role.trim(),
        homeHub: homeHub.trim(),
        motto: motto.trim(),
      });
      if (user && cleanName && cleanName !== user.displayName) {
        await onUpdateFirebaseName(cleanName);
      }
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <motion.div
      variants={staggerContainer}
      initial="hidden"
      animate="show"
      style={{ maxWidth: 880, margin: '0 auto' }}
    >
      {/* Settings Header & Section Navigation */}
      <motion.div variants={fadeUpItem} className="settings-head">
        <div>
          <span className="section-kicker">
            <Sliders size={12} /> Settings
          </span>
          <h1 className="hero-heading" style={{ marginTop: 4 }}>
            Make ALIGN <span style={{ color: 'var(--accent-text)' }}>yours.</span>
          </h1>
        </div>
      </motion.div>

      <div className="settings-layout">
      <nav className="settings-tabs" aria-label="Settings sections" role="tablist">
        {SETTINGS_SECTIONS.map((s) => {
          const active = section === s.id;
          return (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={active}
              className={`settings-tab ${active ? 'active' : ''}`}
              onClick={() => changeSection(s.id)}
            >
              {active && (
                <motion.span
                  layoutId="settings-tab-pill"
                  className="settings-tab-pill"
                  transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                />
              )}
              <span className="settings-tab-inner">
                {s.icon}
                {s.label}
              </span>
            </button>
          );
        })}
      </nav>

      <div className="settings-content">
      {section === 'profile' && (
      <>
      {/* Heroic Executive Identity Card */}
      <motion.section variants={fadeUpItem} className="hero-tech-stage" style={{ paddingBottom: 24 }}>
        <div className="hero-tech-grid" aria-hidden="true" />
        <span className="hero-hud-corner tl" aria-hidden="true" />
        <span className="hero-hud-corner tr" aria-hidden="true" />

        <div style={{ position: 'relative', zIndex: 1 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              justifyContent: 'space-between',
              gap: 16,
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <motion.div
                whileHover={{ scale: 1.04 }}
                style={{
                  width: 68,
                  height: 68,
                  borderRadius: 20,
                  background: 'linear-gradient(180deg, var(--lemon-bright) 0%, var(--lemon) 100%)',
                  color: 'var(--ink-on-lemon)',
                  fontFamily: 'var(--font-display)',
                  fontWeight: 800,
                  fontSize: '1.6rem',
                  display: 'grid',
                  placeItems: 'center',
                  flexShrink: 0,
                  boxShadow: 'var(--lemon-glow)',
                }}
              >
                {initials}
              </motion.div>

              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span className="section-kicker">
                    <Award size={12} /> {profile.vibe || 'Founder'} • ALIGN
                  </span>
                  {user && (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        fontSize: '0.68rem',
                        fontFamily: 'var(--font-mono)',
                        color: 'var(--accent-text)',
                        background: 'var(--glass-chip-bg)',
                        padding: '2px 8px',
                        borderRadius: 999,
                        border: '1px solid var(--lemon-border)',
                      }}
                    >
                      <ShieldCheck size={11} /> CLOUD VERIFIED
                    </span>
                  )}
                </div>

                <h1
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontSize: 'clamp(1.45rem, 3vw, 2rem)',
                    fontWeight: 800,
                    marginTop: 4,
                    lineHeight: 1.1,
                  }}
                >
                  {displayName}
                </h1>

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    marginTop: 6,
                    fontSize: '0.84rem',
                    color: 'var(--ink-secondary)',
                    flexWrap: 'wrap',
                  }}
                >
                  {profile.role && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <Briefcase size={13} style={{ color: 'var(--lemon)' }} />
                      {profile.role}
                    </span>
                  )}
                  {profile.homeHub && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <MapPin size={13} style={{ color: 'var(--lemon)' }} />
                      {profile.homeHub}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <motion.button
              whileTap={{ scale: 0.94 }}
              type="button"
              className="btn-ghost"
              onClick={() => {
                setName(displayName);
                setRole(profile.role);
                setHomeHub(profile.homeHub);
                setMotto(profile.motto);
                setEditing((v) => !v);
              }}
            >
              <Edit3 size={14} /> {editing ? 'Cancel' : 'Edit Profile'}
            </motion.button>
          </div>

          {/* North Star Motto */}
          {!editing && profile.motto && (
            <p
              style={{
                marginTop: 16,
                padding: '12px 15px',
                borderRadius: 14,
                background: 'var(--glass-chip-bg)',
                border: '1px solid var(--border-subtle)',
                fontSize: '0.88rem',
                color: 'var(--ink-secondary)',
                fontStyle: 'italic',
              }}
            >
              &ldquo;{profile.motto}&rdquo;
            </p>
          )}

          {/* Vibe Badge Picker */}
          <div className="scroll-chips" style={{ marginTop: 14 }}>
            {VIBE_BADGES.map((b) => {
              const active = profile.vibe === b.id;
              return (
                <motion.button
                  key={b.id}
                  whileTap={{ scale: 0.92 }}
                  type="button"
                  onClick={() => onUpdateProfile({ vibe: b.id })}
                  className={`mood-chip ${active ? 'active' : ''}`}
                >
                  {b.icon} {b.id}
                </motion.button>
              );
            })}
          </div>

          {/* Inline Edit Form */}
          <AnimatePresence>
            {editing && (
              <motion.form
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.24 }}
                onSubmit={handleSave}
                style={{
                  marginTop: 16,
                  padding: 16,
                  borderRadius: 16,
                  background: 'var(--glass-chip-bg)',
                  border: '1px solid var(--lemon-border)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                  overflow: 'hidden',
                }}
              >
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
                <div>
                  <label className="field-label">Full Name</label>
                  <input
                    className="field-input"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                    required
                  />
                </div>
                <div>
                  <label className="field-label">Executive Role / Title</label>
                  <input
                    className="field-input"
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    placeholder="e.g. Founder & CEO"
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
                <div>
                  <label className="field-label">Home Aviation Hub</label>
                  <input
                    className="field-input"
                    value={homeHub}
                    onChange={(e) => setHomeHub(e.target.value)}
                    placeholder="e.g. FAB • London"
                  />
                </div>
                <div>
                  <label className="field-label">Executive North Star</label>
                  <input
                    className="field-input"
                    value={motto}
                    onChange={(e) => setMotto(e.target.value)}
                    placeholder="Your personal standard"
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setEditing(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-lemon" disabled={saving}>
                  <Check size={15} /> Save Profile
                </button>
              </div>
              </motion.form>
            )}
          </AnimatePresence>
        </div>
      </motion.section>
      </>
      )}

      {/* Appearance & Theme Studio */}
      {section === 'appearance' && (
      <motion.section variants={fadeUpItem} className="surface-card" style={{ marginBottom: 18 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
            marginBottom: 16,
          }}
        >
          <div>
            <span className="section-kicker">
              <Palette size={12} /> Theme Studio
            </span>
            <h2
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: '1.2rem',
                fontWeight: 700,
                marginTop: 4,
              }}
            >
              Customize Your Look
            </h2>
            <p style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', marginTop: 2 }}>
              Tailor surfaces, accent color, corners, and glow to your taste. Saved automatically.
            </p>
          </div>
          <motion.button
            whileTap={{ scale: 0.94 }}
            type="button"
            className="btn-ghost"
            onClick={onResetTheme}
            style={{ padding: '7px 12px', fontSize: '0.78rem' }}
          >
            <RotateCcw size={13} /> Reset Theme
          </motion.button>
        </div>

        {/* 0. Appearance Mode (Dark Default / Light) */}
        <div style={{ marginBottom: 18 }}>
          <label className="field-label" style={{ marginBottom: 8 }}>
            Appearance Mode
          </label>
          <div className="sheet-switcher" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <button
              type="button"
              className={`sheet-switch-btn ${theme.mode === 'dark' ? 'active' : ''}`}
              onClick={() => onUpdateTheme({ mode: 'dark' })}
              aria-pressed={theme.mode === 'dark'}
            >
              <Moon size={14} /> Dark Mode
            </button>
            <button
              type="button"
              className={`sheet-switch-btn ${theme.mode === 'light' ? 'active' : ''}`}
              onClick={() => onUpdateTheme({ mode: 'light' })}
              aria-pressed={theme.mode === 'light'}
            >
              <Sun size={14} /> Light Mode
            </button>
          </div>
        </div>

        {/* 1. Surface / Backdrop Finish */}
        <div style={{ marginBottom: 18 }}>
          <label className="field-label" style={{ marginBottom: 8 }}>
            Surface Finish
          </label>
          <div className="surface-preset-grid">
            {SURFACE_PRESETS.map((preset) => {
              const active = theme.surface === preset.id;
              return (
                <motion.button
                  key={preset.id}
                  whileTap={{ scale: 0.97 }}
                  type="button"
                  onClick={() => onUpdateTheme({ surface: preset.id })}
                  className={`surface-preset-card ${active ? 'active' : ''}`}
                  aria-pressed={active}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      width: '100%',
                    }}
                  >
                    <div
                      style={{
                        width: 42,
                        height: 24,
                        borderRadius: 8,
                        background: preset.previewBg,
                        border: '1px solid rgba(128,128,128,0.3)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'flex-end',
                        padding: 4,
                      }}
                    >
                      <span
                        style={{
                          width: 14,
                          height: 14,
                          borderRadius: 4,
                          background: preset.previewCard,
                          border: `2px solid ${theme.accentHex}`,
                        }}
                      />
                    </div>
                    {active && <Check size={14} style={{ color: 'var(--lemon)' }} />}
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.84rem', color: 'var(--ink-primary)' }}>
                      {preset.name}
                    </div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--ink-secondary)', marginTop: 2 }}>
                      {preset.tagline}
                    </div>
                  </div>
                </motion.button>
              );
            })}
          </div>
        </div>

        {/* 2. Accent Color Presets + Custom Picker */}
        <div style={{ marginBottom: 18 }}>
          <label className="field-label" style={{ marginBottom: 8 }}>
            Accent Color
          </label>
          <div className="accent-swatch-row">
            {ACCENT_PRESETS.map((swatch) => {
              const active = theme.accentHex.toLowerCase() === swatch.hex.toLowerCase();
              return (
                <motion.button
                  key={swatch.id}
                  whileTap={{ scale: 0.9 }}
                  type="button"
                  className={`accent-swatch ${active ? 'active' : ''}`}
                  style={{ background: swatch.hex }}
                  onClick={() => onUpdateTheme({ accentHex: swatch.hex })}
                  title={swatch.name}
                  aria-label={`Accent color ${swatch.name}`}
                  aria-pressed={active}
                >
                  {active && <Check size={15} strokeWidth={3} style={{ color: '#050507' }} />}
                </motion.button>
              );
            })}

            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '6px 12px',
                borderRadius: 999,
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border-subtle)',
                fontSize: '0.78rem',
                fontWeight: 600,
                color: 'var(--ink-secondary)',
                cursor: 'pointer',
              }}
            >
              <input
                type="color"
                aria-label="Custom accent color"
                value={theme.accentHex}
                onChange={(e) => onUpdateTheme({ accentHex: e.target.value })}
                style={{
                  width: 22,
                  height: 22,
                  border: 'none',
                  background: 'transparent',
                  padding: 0,
                  cursor: 'pointer',
                }}
              />
              <span>Custom</span>
            </label>
          </div>
        </div>

        {/* 3. Corner Style & Ambient Glow */}
        <div className="form-grid-2">
          <div>
            <label className="field-label" style={{ marginBottom: 8 }}>
              <Sliders size={11} style={{ display: 'inline', marginRight: 4 }} />
              Corner Style
            </label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {(['sharp', 'balanced', 'plush'] as CornerStyle[]).map((style) => {
                const active = theme.cornerStyle === style;
                return (
                  <button
                    key={style}
                    type="button"
                    className={`filter-pill ${active ? 'active' : ''}`}
                    style={{ textTransform: 'capitalize' }}
                    onClick={() => onUpdateTheme({ cornerStyle: style })}
                    aria-pressed={active}
                  >
                    {style}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="field-label" style={{ marginBottom: 8 }}>
              Ambient Glow
            </label>
            <button
              type="button"
              className={`filter-pill ${theme.ambientGlow ? 'active' : ''}`}
              onClick={() => onUpdateTheme({ ambientGlow: !theme.ambientGlow })}
              aria-pressed={theme.ambientGlow}
            >
              <Sparkles size={13} style={{ display: 'inline', marginRight: 5 }} />
              {theme.ambientGlow ? 'Ambient Glow On' : 'Ambient Glow Off'}
            </button>
          </div>
        </div>
      </motion.section>
      )}

      {/* Executive Telemetry Stats */}
      {section === 'profile' && (
      <motion.section
        variants={fadeUpItem}
        className="settings-stats"
        style={{
          display: 'grid',
          gap: 14,
          marginBottom: 18,
        }}
      >
        <motion.div whileHover={{ y: -3 }} className="surface-card" style={{ padding: 18 }}>
          <span className="section-kicker">Done Today</span>
          <div
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: '2rem',
              fontWeight: 800,
              color: 'var(--accent-text)',
              marginTop: 6,
            }}
          >
            {executionPct}%
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)', marginTop: 2 }}>
            {completedToday} of {movements.length} tasks done
          </div>
        </motion.div>

        <motion.div whileHover={{ y: -3 }} className="surface-card" style={{ padding: 18 }}>
          <span className="section-kicker">This Week</span>
          <div
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: '2rem',
              fontWeight: 800,
              marginTop: 6,
            }}
          >
            {totalWeekHours}h
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)', marginTop: 2 }}>
            {weekItems.length} scheduled items
          </div>
        </motion.div>

        <motion.div whileHover={{ y: -3 }} className="surface-card" style={{ padding: 18 }}>
          <span className="section-kicker">Upcoming Trips</span>
          <div
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: '2rem',
              fontWeight: 800,
              marginTop: 6,
            }}
          >
            {activeTripsCount}
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)', marginTop: 2 }}>
            Planned trips
          </div>
        </motion.div>
      </motion.section>
      )}

      {/* Download & Install App on Any Device */}
      {section === 'app' && (
      <motion.section variants={fadeUpItem} className="surface-card" style={{ marginBottom: 18 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <div>
            <span className="section-kicker">
              <Smartphone size={12} /> Mobile App
            </span>
            <h2
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: '1.15rem',
                fontWeight: 700,
                marginTop: 4,
              }}
            >
              Install ALIGN on This Device
            </h2>
            <p style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', marginTop: 2 }}>
              {isInstalledPwa
                ? 'ALIGN is installed and opens full-screen like a regular app.'
                : 'ALIGN works in any modern browser on iPhone, Android, Windows, Mac and Chromebook. Install options depend on your browser; you can always open or bookmark this link.'}
            </p>
            <span className="install-device-chip">
              <Smartphone size={12} /> Detected: {installEnv.label}
            </span>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {isInstalledPwa ? (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '8px 14px',
                  borderRadius: 999,
                  background: 'var(--lemon-tint-strong)',
                  border: '1px solid var(--lemon-border)',
                    color: 'var(--accent-text)',
                  fontSize: '0.8rem',
                  fontWeight: 700,
                }}
              >
                <Check size={14} /> Installed on Device
              </span>
            ) : (
              <>
                <motion.button
                  whileTap={{ scale: 0.95 }}
                  type="button"
                  className="btn-lemon"
                  onClick={handleInstallClick}
                >
                  <Download size={15} />
                  {canInstallPwa
                    ? 'Install App'
                    : installEnv.platform === 'ios'
                    ? 'Add to Home Screen'
                    : installEnv.platform === 'mac-safari'
                    ? 'Add to Dock'
                    : 'Install App'}
                </motion.button>
                <motion.button
                  whileTap={{ scale: 0.95 }}
                  type="button"
                  className="btn-ghost"
                  onClick={handleCopyAppLink}
                >
                  <Copy size={14} /> {copiedLink ? 'Link Copied!' : 'Copy App Link'}
                </motion.button>
              </>
            )}
          </div>
        </div>

        <AnimatePresence>
          {showInstallGuide && !isInstalledPwa && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.22 }}
              style={{ overflow: 'hidden' }}
            >
              <div
                style={{
                  marginTop: 12,
                  padding: '12px 14px',
                  borderRadius: 14,
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--lemon-border)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  fontSize: '0.82rem',
                  color: 'var(--ink-secondary)',
                  lineHeight: 1.4,
                }}
              >
                <Share size={16} style={{ color: 'var(--accent-text)', flexShrink: 0 }} />
                <span>
                  {installError
                    ? `The install prompt could not be opened. ${installEnv.hint}`
                    : installEnv.hint}
                </span>
              </div>
              {!isSecure && installEnv.platform !== 'ios' && (
                <div className="install-note">
                  Tip: one-tap install needs a secure <strong>https://</strong> link. Open your
                  published ALIGN address for the fastest install.
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {!isInstalledPwa && (
          <details className="install-other-devices">
            <summary>Installing on a different device?</summary>
            <ul>
              <li>
                <strong>iPhone / iPad</strong> — Safari, Chrome or Edge: tap Share → “Add to Home
                Screen”.
              </li>
              <li>
                <strong>Android</strong> — Chrome, Edge, Samsung Internet, Opera or Firefox: tap
                “Install App” above, or menu → “Install app / Add to Home screen”.
              </li>
              <li>
                <strong>Windows, Mac, Linux, Chromebook</strong> — Chrome, Edge, Brave or Opera:
                click “Install App” above or the ⊕ icon in the address bar.
              </li>
              <li>
                <strong>Mac Safari</strong> — File → “Add to Dock”.
              </li>
              <li>
                <strong>Other browsers</strong> — ALIGN still works in the browser. Bookmark this
                page if your browser does not offer app installation.
              </li>
            </ul>
          </details>
        )}
      </motion.section>
      )}

      {/* Account & Sync Controls */}
      {section === 'account' && (
      <motion.section variants={fadeUpItem} className="surface-card">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <div>
            <span className="section-kicker">
              {!isOnline ? (
                <>
                  <WifiOff size={12} /> Connection Paused
                </>
              ) : user ? (
                <>
                  <Cloud size={12} /> Account Connected
                </>
              ) : (
                <>
                  <CloudOff size={12} /> Guest Access
                </>
              )}
            </span>
            <h2
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: '1.15rem',
                fontWeight: 700,
                marginTop: 4,
              }}
            >
              {user ? user.email : 'Sync Across Your Devices'}
            </h2>
            <p style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', marginTop: 2 }}>
              {user
                ? `${
                    syncStatus === 'synced'
                      ? 'Up to date'
                      : syncStatus === 'saving'
                      ? 'Updating…'
                      : 'Saved'
                  }${lastSyncedAt ? ` • ${lastSyncedAt}` : ''}${
                    hasPendingSync ? ' • Waiting to reconnect' : ''
                  }`
                : 'Sign in with Google or Email to keep your schedule and travels in sync everywhere.'}
            </p>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <motion.button
              whileTap={{ scale: 0.95 }}
              type="button"
              className="btn-ghost"
              onClick={onClearAllData}
            >
              <Trash2 size={14} /> Clear All Data
            </motion.button>
            {canInstallPwa && (
              <motion.button
                whileTap={{ scale: 0.95 }}
                type="button"
                className="btn-ghost"
                onClick={onInstallPwa}
              >
                <Download size={14} /> Add to Home Screen
              </motion.button>
            )}
            {user ? (
              <>
                <motion.button
                  whileTap={{ scale: 0.95 }}
                  type="button"
                  className="btn-ghost"
                  onClick={onSyncNow}
                  disabled={!isOnline || syncStatus === 'saving'}
                >
                  <RefreshCw size={14} /> Sync Now
                </motion.button>
                <motion.button
                  whileTap={{ scale: 0.95 }}
                  type="button"
                  className="btn-lemon"
                  onClick={onSignOut}
                >
                  <LogOut size={14} /> Sign Out
                </motion.button>
              </>
            ) : (
              <motion.button
                whileTap={{ scale: 0.95 }}
                type="button"
                className="btn-lemon"
                onClick={onOpenAuth}
              >
                <Sparkles size={15} /> Sign In / Join ALIGN
              </motion.button>
            )}
          </div>
        </div>
      </motion.section>
      )}
      </div>
      </div>
    </motion.div>
  );
};

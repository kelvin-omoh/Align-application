import React from 'react';
import { motion } from 'framer-motion';
import {
  AirplaneTilt,
  ArrowRight,
  BellRinging,
  CalendarDots,
  CheckCircle,
  ClockCountdown,
  Compass,
  DeviceMobile,
  Palette,
  Sparkle,
} from '@phosphor-icons/react';
import { AlignLogo } from './AlignLogo';
import { fadeUpItem, staggerContainer } from '../lib/motion';

interface LandingPageProps {
  onEnterApp: () => void;
  onOpenSignIn: () => void;
}

const FEATURES = [
  {
    icon: <Compass size={22} weight="duotone" />,
    title: 'Today & Live Timer',
    desc: 'Organize your day, set custom durations, and run a wall-clock countdown that stays accurate even after a refresh.',
  },
  {
    icon: <CalendarDots size={22} weight="duotone" />,
    title: 'Smart Weekdays',
    desc: 'Map out Monday through Sunday, see daily load at a glance, and auto-balance busy days in one tap.',
  },
  {
    icon: <AirplaneTilt size={22} weight="duotone" />,
    title: 'Travel Cockpit',
    desc: 'Keep boarding passes, itineraries, confirmation codes, notes, and packing checklists in one sleek view.',
  },
  {
    icon: <Palette size={22} weight="duotone" />,
    title: 'Tailored to Your Taste',
    desc: 'Switch between Dark & Light modes, pick any accent color, and install ALIGN full-screen on your iPhone.',
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  onEnterApp,
  onOpenSignIn,
}) => {
  return (
    <div className="landing-shell">
      {/* Ambient Aurora */}
      <div className="aurora-layer" aria-hidden="true">
        <div className="aurora-orb orb-1" />
        <div className="aurora-orb orb-2" />
      </div>

      <div className="landing-container">
        {/* Top Bar */}
        <header className="landing-header">
          <div className="brand">
            <div className="brand-mark">
              <AlignLogo size={22} variant="on-lemon" />
            </div>
            <div className="brand-text">
              <span className="brand-title" style={{ letterSpacing: '0.12em' }}>
                ALIG<span>N</span>
              </span>
              <span className="brand-sub">Daily &amp; Travel Planner</span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <motion.button
              whileTap={{ scale: 0.95 }}
              type="button"
              className="btn-ghost"
              onClick={onOpenSignIn}
              style={{ padding: '8px 14px', fontSize: '0.82rem' }}
            >
              Sign In
            </motion.button>
            <motion.button
              whileTap={{ scale: 0.95 }}
              type="button"
              className="btn-lemon"
              onClick={onEnterApp}
              style={{ padding: '8px 16px', fontSize: '0.82rem' }}
            >
              Open App <ArrowRight size={14} weight="bold" />
            </motion.button>
          </div>
        </header>

        {/* Hero Stage */}
        <motion.main
          variants={staggerContainer}
          initial="hidden"
          animate="show"
          className="landing-main"
        >
          <motion.section variants={fadeUpItem} className="landing-hero">
            <div className="hero-tech-grid" aria-hidden="true" />
            <div className="hero-scan-beam" aria-hidden="true" />

            <div className="landing-hero-copy">
              <span className="section-kicker">
                <Sparkle size={13} weight="duotone" /> Daily • Weekdays • Travels
              </span>

              <h1 className="landing-title">
                Own every hour.
                <br />
                Move with <span style={{ color: 'var(--accent-text)' }}>precision.</span>
              </h1>

              <p className="landing-subtitle">
                A calm, high-speed personal planner for your daily focus, weekly rhythm,
                reminders, and trips — ready on desktop and your iPhone Home Screen.
              </p>

              <div className="landing-cta-row">
                <motion.button
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.96 }}
                  type="button"
                  className="btn-lemon landing-cta-primary"
                  onClick={onEnterApp}
                >
                  Start Using ALIGN <ArrowRight size={17} weight="bold" />
                </motion.button>
                <motion.button
                  whileTap={{ scale: 0.96 }}
                  type="button"
                  className="btn-ghost landing-cta-secondary"
                  onClick={onOpenSignIn}
                >
                  Sign In / Sync Account
                </motion.button>
              </div>

              <div className="landing-trust-row">
                <span>
                  <CheckCircle size={14} weight="duotone" style={{ color: 'var(--lemon)' }} />
                  Starts 100% clean
                </span>
                <span>
                  <DeviceMobile size={14} weight="duotone" style={{ color: 'var(--lemon)' }} />
                  iPhone &amp; mobile ready
                </span>
                <span>
                  <BellRinging size={14} weight="duotone" style={{ color: 'var(--lemon)' }} />
                  Live timer &amp; reminders
                </span>
              </div>
            </div>

            {/* Sleek Live Cockpit Visual Showcase */}
            <motion.div
              variants={fadeUpItem}
              className="landing-preview-card"
              aria-hidden="true"
            >
              <div className="landing-preview-top">
                <span className="landing-preview-pill">
                  <span className="pulse-dot" style={{ width: 6, height: 6 }} />
                  UP NEXT • 09:30
                </span>
                <span className="landing-preview-timer">
                  <ClockCountdown size={13} weight="duotone" /> 45:00
                </span>
              </div>

              <div className="landing-preview-title">Product Strategy &amp; Review</div>
              <div className="landing-preview-meta">Studio Loft • 45m • Deep Focus</div>

              <div className="landing-preview-progress">
                <div className="landing-preview-bar" />
              </div>

              <div className="landing-preview-mini-grid">
                <div className="landing-mini-tile">
                  <span className="landing-mini-label">WEEK LOAD</span>
                  <strong>Balanced</strong>
                </div>
                <div className="landing-mini-tile">
                  <span className="landing-mini-label">NEXT TRIP</span>
                  <strong style={{ color: 'var(--accent-text)' }}>LHR → HND</strong>
                </div>
              </div>
            </motion.div>
          </motion.section>

          {/* 4-Pillar Feature Grid */}
          <motion.section variants={fadeUpItem} className="landing-features">
            {FEATURES.map((feat) => (
              <motion.div
                key={feat.title}
                whileHover={{ y: -3 }}
                className="surface-card landing-feature-card"
              >
                <div className="landing-feature-icon">{feat.icon}</div>
                <h2 className="landing-feature-title">{feat.title}</h2>
                <p className="landing-feature-desc">{feat.desc}</p>
              </motion.div>
            ))}
          </motion.section>

          {/* Bottom Launch Strip */}
          <motion.section variants={fadeUpItem} className="surface-card landing-bottom-cta">
            <div>
              <span className="section-kicker">Ready when you are</span>
              <h2
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: 'clamp(1.25rem, 3vw, 1.65rem)',
                  fontWeight: 800,
                  marginTop: 4,
                }}
              >
                Step into your workspace.
              </h2>
            </div>
            <motion.button
              whileTap={{ scale: 0.96 }}
              type="button"
              className="btn-lemon"
              style={{ padding: '12px 22px', fontSize: '0.92rem' }}
              onClick={onEnterApp}
            >
              Launch ALIGN <ArrowRight size={16} weight="bold" />
            </motion.button>
          </motion.section>
        </motion.main>

        <footer className="landing-footer">
          <span>ALIGN — Personal Daily, Weekday &amp; Travel Planner</span>
        </footer>
      </div>
    </div>
  );
};

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AirplaneTilt,
  ArrowRight,
  BatteryMedium,
  Bicycle,
  CarProfile,
  Check,
  CalendarDots,
  ClockCountdown,
  Compass,
  Fire,
  Footprints,
  Laptop,
  MapPinArea,
  NavigationArrow,
  PencilSimpleLine,
  Play,
  Plus,
  SlidersHorizontal,
  Sparkle,
  SunHorizon,
  Train,
  Trash,
  X,
} from '@phosphor-icons/react';
import { DailyMovement, EnergyMood, MovementCategory, Reminder, TransitMode } from '../types';
import { fadeUpItem, staggerContainer } from '../lib/motion';
import { RemindersCard } from './RemindersCard';
import { DurationInput } from './DurationInput';
import { formatDuration, normalizeDuration } from '../lib/duration';
import { formatDateLabel, getLocalDateIso } from '../lib/dates';

interface TodayViewProps {
  userName?: string | null;
  movements: DailyMovement[];
  reminders: Reminder[];
  onOpenAddTask: (date: string) => void;
  onOpenAddReminder: () => void;
  onToggleReminder: (id: string) => void;
  onSnoozeReminder: (id: string, minutes?: number) => void;
  onUpdateReminder: (id: string, patch: Partial<Reminder>) => void;
  onDeleteReminder: (id: string) => void;
  mood: EnergyMood;
  onMoodChange: (m: EnergyMood) => void;
  onToggle: (id: string) => void;
  onUpdate: (id: string, patch: Partial<DailyMovement>) => void;
  onDelete: (id: string) => void;
  onTogglePriority: (id: string) => void;
  onStartTimerFor: (label: string, durationMin: number, taskId?: string) => void;
  nextTripSummary?: {
    origin: string;
    destination: string;
    daysUntil: number;
    destCode: string;
  } | null;
  onJumpToTravel: () => void;
}

const MOODS: { id: EnergyMood; label: string; icon: React.ReactNode }[] = [
  { id: 'charged', label: 'Focused', icon: <Fire size={14} weight="duotone" /> },
  { id: 'steady', label: 'Steady', icon: <SunHorizon size={14} weight="duotone" /> },
  { id: 'low', label: 'Light', icon: <BatteryMedium size={14} weight="duotone" /> },
  { id: 'wanderlust', label: 'Traveling', icon: <Compass size={14} weight="duotone" /> },
];

const FILTERS: { id: MovementCategory | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'work', label: 'Work' },
  { id: 'transit', label: 'Travel' },
  { id: 'wellness', label: 'Health' },
  { id: 'errand', label: 'Personal' },
  { id: 'social', label: 'Meetings' },
];

export function TransitIcon({ mode, size = 14 }: { mode?: TransitMode; size?: number }) {
  switch (mode) {
    case 'walk':
      return <Footprints size={size} weight="duotone" />;
    case 'car':
      return <CarProfile size={size} weight="duotone" />;
    case 'train':
      return <Train size={size} weight="duotone" />;
    case 'flight':
      return <AirplaneTilt size={size} weight="duotone" />;
    case 'bike':
      return <Bicycle size={size} weight="duotone" />;
    default:
      return <Laptop size={size} weight="duotone" />;
  }
}

const HERO_WORDS = ['focus.', 'control.', 'motion.', 'flow.'];

export const TodayView: React.FC<TodayViewProps> = ({
  userName,
  movements,
  reminders,
  onOpenAddTask,
  onOpenAddReminder,
  onToggleReminder,
  onSnoozeReminder,
  onUpdateReminder,
  onDeleteReminder,
  mood,
  onMoodChange,
  onToggle,
  onUpdate,
  onDelete,
  onStartTimerFor,
  nextTripSummary,
  onJumpToTravel,
}) => {
  const [filter, setFilter] = useState<MovementCategory | 'all'>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDate, setEditDate] = useState(getLocalDateIso());
  const [editTime, setEditTime] = useState('14:00');
  const [editLocation, setEditLocation] = useState('');
  const [editCategory, setEditCategory] = useState<MovementCategory>('work');
  const [editDurationInput, setEditDurationInput] = useState(30);
  const [wordIndex, setWordIndex] = useState(0);

  const startEditTask = (item: DailyMovement) => {
    setEditingId(item.id);
    setEditTitle(item.title);
    setEditDate(item.date);
    setEditTime(item.time);
    setEditLocation(item.location || '');
    setEditCategory(item.category);
    setEditDurationInput(item.durationMin);
  };

  const saveEditTask = (e: React.FormEvent, id: string) => {
    e.preventDefault();
    if (!editTitle.trim()) return;
    const parsedDuration = normalizeDuration(editDurationInput, 30);
    onUpdate(id, {
      title: editTitle.trim(),
      date: editDate,
      time: editTime,
      location: editLocation.trim() || undefined,
      category: editCategory,
      durationMin: parsedDuration,
    });
    setEditingId(null);
  };
  const [liveTime, setLiveTime] = useState(() =>
    new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
  );

  useEffect(() => {
    const wordTimer = window.setInterval(() => {
      setWordIndex((i) => (i + 1) % HERO_WORDS.length);
    }, 2600);
    const clockTimer = window.setInterval(() => {
      setLiveTime(
        new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      );
    }, 1000);
    return () => {
      window.clearInterval(wordTimer);
      window.clearInterval(clockTimer);
    };
  }, []);

  const sorted = useMemo(
    () =>
      [...movements].sort((a, b) =>
        `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`)
      ),
    [movements]
  );

  const filtered = useMemo(
    () => (filter === 'all' ? sorted : sorted.filter((m) => m.category === filter)),
    [sorted, filter]
  );

  const completedCount = movements.filter((m) => m.completed).length;
  const totalCount = movements.length;
  const pct = totalCount === 0 ? 0 : Math.round((completedCount / totalCount) * 100);
  const todayIso = getLocalDateIso();
  const nextMove = sorted.find((m) => !m.completed && m.date >= todayIso) || null;

  const greeting = useMemo(() => {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
  }, []);

  const todayFormatted = useMemo(
    () =>
      new Date().toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'short',
        day: 'numeric',
      }),
    []
  );

  return (
    <motion.div
      variants={staggerContainer}
      initial="hidden"
      animate="show"
      style={{ maxWidth: 880, margin: '0 auto' }}
    >
      {/* Heroic Kinetic Tech Stage */}
      <motion.section variants={fadeUpItem} className="hero-tech-stage">
        <div className="hero-tech-grid" aria-hidden="true" />
        <div className="hero-scan-beam" aria-hidden="true" />
        <span className="hero-hud-corner tl" aria-hidden="true" />
        <span className="hero-hud-corner tr" aria-hidden="true" />

        <div style={{ position: 'relative', zIndex: 1 }}>
          {/* Live HUD Row */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              flexWrap: 'wrap',
            }}
          >
            <span className="section-kicker">
              <span className="pulse-dot" style={{ width: 6, height: 6 }} />
              {todayFormatted}
            </span>
            <span
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: '0.72rem',
                color: 'var(--accent-text)',
                background: 'var(--glass-chip-bg)',
                border: '1px solid var(--lemon-border)',
                padding: '3px 10px',
                borderRadius: 999,
                fontWeight: 700,
              }}
            >
              LIVE {liveTime} • {pct}%
            </span>
          </div>

          {/* Kinetic Morphing Headline */}
          <h1 className="hero-heading" style={{ marginTop: 14 }}>
            {greeting}
            {userName ? `, ${userName.split(' ')[0]}` : ''}.
            <br />
            Stay in{' '}
            <span
              style={{
                display: 'inline-block',
                position: 'relative',
                minWidth: '4.8ch',
                color: 'var(--accent-text)',
                verticalAlign: 'bottom',
              }}
            >
              <AnimatePresence mode="wait">
                <motion.span
                  key={HERO_WORDS[wordIndex]}
                  initial={{ opacity: 0, y: 14, filter: 'blur(4px)' }}
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, y: -14, filter: 'blur(4px)' }}
                  transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                  style={{ display: 'inline-block' }}
                >
                  {HERO_WORDS[wordIndex]}
                </motion.span>
              </AnimatePresence>
            </span>
          </h1>

          {/* Slim Laser Progress Line */}
          <div className="load-bar-track" style={{ marginTop: 18, height: 4 }}>
            <motion.div
              className="load-bar-fill"
              initial={{ width: 0 }}
              animate={{ width: `${pct}%` }}
              transition={{ duration: 0.55, ease: 'easeOut' }}
              style={{ boxShadow: '0 0 12px var(--lemon)' }}
            />
          </div>

          {/* Subtle Mood Selector */}
          <div className="mood-row" style={{ marginTop: 14 }} aria-label="Energy mood">
            {MOODS.map((m) => (
              <motion.button
                key={m.id}
                whileTap={{ scale: 0.93 }}
                type="button"
                onClick={() => onMoodChange(m.id)}
                className={`mood-chip ${mood === m.id ? 'active' : ''}`}
              >
                {m.icon} {m.label}
              </motion.button>
            ))}
          </div>
        </div>

        {/* Continuous Moving Tech Ticker */}
        <div className="hero-marquee-wrap" aria-hidden="true">
          <div className="hero-marquee-track">
            <span className="lit">ALIGN</span>
            <span>•</span>
            <span>TODAY&apos;S PLAN</span>
            <span>•</span>
            <span>{completedCount}/{totalCount} TASKS DONE</span>
            <span>•</span>
            <span className="lit">WEEKLY SCHEDULE</span>
            <span>•</span>
            <span>TRIPS &amp; TRAVEL</span>
            <span>•</span>
            <span>STAY ORGANIZED</span>
            <span>•</span>
            <span className="lit">ALIGN</span>
            <span>•</span>
            <span>TODAY&apos;S PLAN</span>
            <span>•</span>
            <span>{completedCount}/{totalCount} TASKS DONE</span>
            <span>•</span>
            <span className="lit">WEEKLY SCHEDULE</span>
            <span>•</span>
            <span>TRIPS &amp; TRAVEL</span>
            <span>•</span>
            <span>STAY ORGANIZED</span>
            <span>•</span>
          </div>
        </div>
      </motion.section>

      {/* Single Clean "Up Next" Spotlight Card */}
      <motion.section
        variants={fadeUpItem}
        whileHover={{ y: -2 }}
        className="surface-card lemon-accent"
        style={{ marginBottom: 20 }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
          }}
        >
          <span className="section-kicker">
            <NavigationArrow size={13} weight="duotone" /> Up Next
          </span>
          {nextMove && (
            <span
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: '0.92rem',
                fontWeight: 700,
                color: 'var(--accent-text)',
              }}
            >
              {nextMove.time}
            </span>
          )}
        </div>

        {nextMove ? (
          <div style={{ marginTop: 10 }}>
            <h2
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: '1.35rem',
                fontWeight: 700,
                lineHeight: 1.2,
              }}
            >
              {nextMove.title}
            </h2>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 14,
                marginTop: 8,
                fontSize: '0.84rem',
                color: 'var(--ink-secondary)',
                flexWrap: 'wrap',
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <CalendarDots size={14} weight="duotone" style={{ color: 'var(--lemon)' }} />
                {formatDateLabel(nextMove.date)}
              </span>
              {nextMove.location && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <MapPinArea size={14} weight="duotone" style={{ color: 'var(--lemon)' }} />
                  {nextMove.location}
                </span>
              )}
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  textTransform: 'capitalize',
                }}
              >
                <TransitIcon mode={nextMove.transitMode} size={13} />
                {nextMove.transitMode || 'remote'} • {formatDuration(nextMove.durationMin)}
              </span>
            </div>

            <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
              <motion.button
                whileTap={{ scale: 0.96 }}
                type="button"
                className="btn-lemon"
                style={{ flex: 1 }}
                onClick={() => onToggle(nextMove.id)}
              >
                <Check size={16} strokeWidth={3} /> Mark Done
              </motion.button>
              <motion.button
                whileTap={{ scale: 0.96 }}
                type="button"
                className="btn-ghost"
                onClick={() => onStartTimerFor(nextMove.title, nextMove.durationMin, nextMove.id)}
              >
                <Play size={14} /> Timer
              </motion.button>
            </div>
          </div>
        ) : (
          <div
            style={{
              marginTop: 12,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Sparkle size={18} weight="duotone" style={{ color: 'var(--lemon)' }} />
              <span style={{ fontWeight: 600, color: 'var(--ink-primary)' }}>
                Nothing scheduled yet.
              </span>
            </div>
            <button
              type="button"
              className="btn-lemon"
              style={{ padding: '8px 15px' }}
              onClick={() => onOpenAddTask(getLocalDateIso())}
            >
              <Plus size={15} /> Plan First Task
            </button>
          </div>
        )}
      </motion.section>

      {/* Clean Today's Plan Card with Guided Add Task Button */}
      <motion.section variants={fadeUpItem} className="surface-card">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            marginBottom: 14,
            flexWrap: 'wrap',
          }}
        >
          <div>
            <h2
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: '1.15rem',
                fontWeight: 700,
              }}
            >
              Task Schedule
            </h2>
            <p style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', marginTop: 2 }}>
              Add a task with its date, time, place, and category.
            </p>
          </div>
          <button
            type="button"
            className="btn-lemon"
            style={{ padding: '9px 16px' }}
            onClick={() => onOpenAddTask(getLocalDateIso())}
          >
            <Plus size={16} /> Add Task
          </button>
        </div>

        {/* Minimal Filter Row */}
        <div className="scroll-chips" style={{ marginBottom: 14 }}>
          {FILTERS.map((cat) => (
            <motion.button
              key={cat.id}
              whileTap={{ scale: 0.92 }}
              type="button"
              onClick={() => setFilter(cat.id)}
              style={{
                flexShrink: 0,
                padding: '6px 14px',
                borderRadius: 999,
                fontSize: '0.76rem',
                fontWeight: 600,
                background: filter === cat.id ? 'var(--lemon)' : 'var(--glass-subtle-bg)',
                color: filter === cat.id ? 'var(--ink-on-lemon)' : 'var(--ink-secondary)',
                border: '1px solid var(--border-subtle)',
                transition: 'all 0.16s ease',
              }}
            >
              {cat.label}
            </motion.button>
          ))}
        </div>

        {/* Clean Timeline Items */}
        <div className="timeline-list" style={{ marginTop: 0 }}>
          <AnimatePresence initial={false}>
            {filtered.length === 0 ? (
              <div
                style={{
                  textAlign: 'center',
                  padding: '28px 12px',
                  color: 'var(--ink-muted)',
                  fontSize: '0.88rem',
                }}
              >
                Nothing scheduled here yet.
              </div>
            ) : (
              filtered.map((item) => (
                <motion.div
                  key={item.id}
                  layout
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className={`movement-card ${item.completed && editingId !== item.id ? 'completed' : ''}`}
                  style={
                    editingId === item.id
                      ? {
                          flexDirection: 'column',
                          alignItems: 'stretch',
                          gap: 10,
                          borderColor: 'var(--lemon-border)',
                        }
                      : undefined
                  }
                >
                  {editingId === item.id ? (
                    <form
                      onSubmit={(e) => saveEditTask(e, item.id)}
                      style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
                    >
                      <input
                        className="field-input"
                        style={{ padding: '8px 11px', fontSize: '0.9rem' }}
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        placeholder="Task title"
                        autoFocus
                        required
                      />
                      <div className="form-grid-2">
                        <input
                          type="date"
                          className="field-input"
                          aria-label="Task date"
                          style={{ padding: '7px 10px', fontSize: '0.82rem' }}
                          value={editDate}
                          onChange={(e) => setEditDate(e.target.value)}
                          required
                        />
                        <input
                          type="time"
                          className="field-input"
                          style={{ padding: '7px 10px', fontSize: '0.82rem' }}
                          value={editTime}
                          onChange={(e) => setEditTime(e.target.value)}
                        />
                        <input
                          className="field-input"
                          style={{ padding: '7px 10px', fontSize: '0.82rem' }}
                          value={editLocation}
                          onChange={(e) => setEditLocation(e.target.value)}
                          placeholder="Location"
                        />
                        <select
                          className="field-input"
                          style={{ padding: '7px 10px', fontSize: '0.82rem' }}
                          value={editCategory}
                          onChange={(e) => setEditCategory(e.target.value as MovementCategory)}
                        >
                          <option value="work">Work</option>
                          <option value="transit">Travel</option>
                          <option value="wellness">Health</option>
                          <option value="errand">Personal</option>
                          <option value="social">Meetings</option>
                        </select>
                      </div>
                      <DurationInput
                        key={item.id}
                        value={editDurationInput}
                        onChange={setEditDurationInput}
                      />
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                        <button
                          type="button"
                          className="btn-ghost"
                          style={{ padding: '6px 12px', fontSize: '0.78rem' }}
                          onClick={() => setEditingId(null)}
                        >
                          <X size={13} /> Cancel
                        </button>
                        <button
                          type="submit"
                          className="btn-lemon"
                          style={{ padding: '6px 14px', fontSize: '0.78rem' }}
                        >
                          <Check size={13} /> Save Task
                        </button>
                      </div>
                    </form>
                  ) : (
                    <>
                      <motion.button
                        whileTap={{ scale: 0.78 }}
                        type="button"
                        className={`check-circle ${item.completed ? 'checked' : ''}`}
                        onClick={() => onToggle(item.id)}
                        style={{ position: 'relative' }}
                        aria-label={`Mark ${item.title} as ${
                          item.completed ? 'incomplete' : 'complete'
                        }`}
                      >
                        {item.completed && (
                          <motion.span
                            key={`burst-${item.id}`}
                            className="burst-ring"
                            initial={{ scale: 0.5, opacity: 0.9 }}
                            animate={{ scale: 1.8, opacity: 0 }}
                            transition={{ duration: 0.45, ease: 'easeOut' }}
                          />
                        )}
                        {item.completed && <Check size={14} strokeWidth={3} />}
                      </motion.button>

                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div
                          style={{
                            fontWeight: 600,
                            fontSize: '0.95rem',
                            textDecoration: item.completed ? 'line-through' : 'none',
                            color: item.completed ? 'var(--ink-muted)' : 'var(--ink-primary)',
                          }}
                        >
                          {item.title}
                        </div>
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 10,
                            marginTop: 4,
                            fontSize: '0.76rem',
                            color: 'var(--ink-secondary)',
                            flexWrap: 'wrap',
                          }}
                        >
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                              <CalendarDots size={12} weight="duotone" />
                              {formatDateLabel(item.date)}
                            </span>
                          <span
                            style={{
                              fontFamily: 'var(--font-mono)',
                              color: 'var(--accent-text)',
                              fontWeight: 600,
                            }}
                          >
                            {item.time}
                          </span>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                            <ClockCountdown size={12} weight="duotone" />{' '}
                            {formatDuration(item.durationMin)}
                          </span>
                          {item.location && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                              <MapPinArea size={12} weight="duotone" /> {item.location}
                            </span>
                          )}
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                        <button
                          type="button"
                          className="btn-icon"
                          title="Edit task"
                          aria-label={`Edit ${item.title}`}
                          onClick={() => startEditTask(item)}
                          style={{ width: 32, height: 32 }}
                        >
                          <PencilSimpleLine size={14} weight="duotone" />
                        </button>
                        <button
                          type="button"
                          className="btn-icon"
                          title="Delete movement"
                          onClick={() => onDelete(item.id)}
                          style={{ width: 32, height: 32 }}
                        >
                          <Trash size={14} weight="duotone" />
                        </button>
                      </div>
                    </>
                  )}
                </motion.div>
              ))
            )}
          </AnimatePresence>
        </div>
      </motion.section>

      {/* Reminders Section */}
      <RemindersCard
        reminders={reminders}
        onOpenAdd={onOpenAddReminder}
        onToggle={onToggleReminder}
        onSnooze={onSnoozeReminder}
        onUpdate={onUpdateReminder}
        onDelete={onDeleteReminder}
      />

      {/* Sleek Single-Line Upcoming Trip Strip */}
      {nextTripSummary && (
        <motion.button
          whileTap={{ scale: 0.98 }}
          type="button"
          onClick={onJumpToTravel}
          className="surface-card"
          style={{
            width: '100%',
            marginTop: 16,
            padding: '14px 18px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            textAlign: 'left',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <AirplaneTilt size={17} weight="duotone" style={{ color: 'var(--lemon)' }} />
            <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>
              Next Trip: {nextTripSummary.origin} → {nextTripSummary.destination}{' '}
              <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--lemon)' }}>
                ({nextTripSummary.destCode})
              </span>
            </span>
          </div>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontFamily: 'var(--font-mono)',
              fontSize: '0.75rem',
              color: 'var(--ink-secondary)',
            }}
          >
            {nextTripSummary.daysUntil <= 0 ? 'TODAY' : `IN ${nextTripSummary.daysUntil}D`}
            <ArrowRight size={14} style={{ color: 'var(--lemon)' }} />
          </span>
        </motion.button>
      )}
    </motion.div>
  );
};

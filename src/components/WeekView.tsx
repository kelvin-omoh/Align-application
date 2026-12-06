import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Calendar,
  Check,
  Clock,
  Plus,
  Sparkles,
  Trash2,
  ArrowUpRight,
  GripVertical,
} from 'lucide-react';
import { DAYS_ORDER, DAY_FULL_NAMES } from '../data/seedData';
import { DayKey, MovementCategory, WeekdayItem } from '../types';

interface WeekViewProps {
  items: WeekdayItem[];
  onToggle: (id: string) => void;
  onAdd: (item: Omit<WeekdayItem, 'id' | 'completed'>) => void;
  onDelete: (id: string) => void;
  onMoveDay: (id: string, targetDay: DayKey) => void;
  onAutoBalance: () => string;
  onSendToToday: (item: WeekdayItem) => void;
}

function getTodayKey(): DayKey {
  const map: DayKey[] = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return map[new Date().getDay()];
}

export const WeekView: React.FC<WeekViewProps> = ({
  items,
  onToggle,
  onAdd,
  onDelete,
  onMoveDay,
  onAutoBalance,
  onSendToToday,
}) => {
  const todayKey = useMemo(() => getTodayKey(), []);
  const [mobileDay, setMobileDay] = useState<DayKey>(todayKey);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverDay, setDragOverDay] = useState<DayKey | null>(null);
  const [balanceNotice, setBalanceNotice] = useState<string | null>(null);

  // Quick add form state
  const [title, setTitle] = useState('');
  const [selectedDay, setSelectedDay] = useState<DayKey>(todayKey);
  const [time, setTime] = useState('10:00');
  const [category, setCategory] = useState<MovementCategory>('work');
  const [durationInput, setDurationInput] = useState('60');
  const [flexible, setFlexible] = useState(true);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const parsedDuration = Math.min(1440, Math.max(1, parseInt(durationInput, 10) || 60));
    onAdd({
      day: selectedDay,
      title: title.trim(),
      time,
      category,
      durationMin: parsedDuration,
      flexible,
    });
    setTitle('');
  };

  const handleBalance = () => {
    const msg = onAutoBalance();
    setBalanceNotice(msg);
    setTimeout(() => setBalanceNotice(null), 3500);
  };

  const totalWeekDone = items.filter((i) => i.completed).length;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.28 }}
    >
      {/* Header Row */}
      <div className="hero-banner">
        <div>
          <span className="section-kicker">
            <Calendar size={13} /> Weekly Schedule
          </span>
          <h1 className="hero-heading" style={{ marginTop: 6 }}>
            Plan your <span style={{ color: 'var(--accent-text)' }}>week.</span>
          </h1>
          <p style={{ color: 'var(--ink-secondary)', marginTop: 6, fontSize: '0.9rem' }}>
            Drag items to another day, or tap Auto-Balance to even out busy days.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: '0.78rem',
              color: 'var(--ink-secondary)',
              background: 'var(--bg-elevated)',
              padding: '9px 14px',
              borderRadius: 999,
              border: '1px solid var(--border-subtle)',
            }}
          >
            {totalWeekDone}/{items.length} Completed
          </span>
          <button type="button" className="btn-lemon" onClick={handleBalance}>
            <Sparkles size={15} /> Auto-Balance Week
          </button>
        </div>
      </div>

      {/* Auto-balance feedback banner */}
      <AnimatePresence>
        {balanceNotice && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            style={{
              marginTop: 14,
              padding: '11px 16px',
              borderRadius: 14,
              background: 'var(--lemon-tint-strong)',
              border: '1px solid var(--lemon-border)',
              color: 'var(--lemon)',
              fontSize: '0.86rem',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <Sparkles size={15} /> {balanceNotice}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Quick-Add Bar for Any Weekday */}
      <form
        onSubmit={handleAdd}
        className="surface-card"
        style={{ marginTop: 18, padding: '14px 16px' }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            flexWrap: 'wrap',
          }}
        >
          <select
            className="compact-select"
            value={selectedDay}
            onChange={(e) => setSelectedDay(e.target.value as DayKey)}
            aria-label="Weekday"
            style={{ fontWeight: 700, color: 'var(--lemon)' }}
          >
            {DAYS_ORDER.map((d) => (
              <option key={d} value={d}>
                {DAY_FULL_NAMES[d]}
              </option>
            ))}
          </select>
          <input
            className="quick-input"
            style={{
              background: 'var(--bg-void)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 10,
              flex: '1 1 220px',
            }}
            placeholder="Add a task for this day..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <input
            type="time"
            className="compact-select"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            aria-label="Time"
          />
          <select
            className="compact-select"
            value={category}
            onChange={(e) => setCategory(e.target.value as MovementCategory)}
            aria-label="Category"
          >
            <option value="work">Work</option>
            <option value="transit">Travel</option>
            <option value="wellness">Health</option>
            <option value="errand">Personal</option>
            <option value="social">Meetings</option>
          </select>
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={1440}
            className="compact-select"
            style={{ width: 84 }}
            placeholder="Mins"
            value={durationInput}
            onChange={(e) => setDurationInput(e.target.value)}
            onBlur={() => {
              if (durationInput.trim() === '') return;
              const n = Math.min(1440, Math.max(1, parseInt(durationInput, 10) || 1));
              setDurationInput(String(n));
            }}
            aria-label="Duration in minutes"
          />
          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontSize: '0.78rem',
              color: 'var(--ink-secondary)',
              cursor: 'pointer',
              padding: '0 6px',
            }}
          >
            <input
              type="checkbox"
              checked={flexible}
              onChange={(e) => setFlexible(e.target.checked)}
              style={{ accentColor: 'var(--lemon)' }}
            />
            Flexible
          </label>
          <button type="submit" className="btn-lemon" style={{ padding: '8px 16px' }}>
            <Plus size={15} /> Add
          </button>
        </div>
      </form>

      {/* Mobile Touch Day Strip & Focused Day Card */}
      <div className="mobile-day-strip" role="tablist" aria-label="Select weekday">
        {DAYS_ORDER.map((d) => {
          const isActive = mobileDay === d;
          const count = items.filter((i) => i.day === d && !i.completed).length;
          return (
            <motion.button
              key={d}
              whileTap={{ scale: 0.9 }}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={`mobile-day-pill ${isActive ? 'active' : ''}`}
              onClick={() => {
                setMobileDay(d);
                setSelectedDay(d);
              }}
            >
              {isActive && (
                <motion.div
                  layoutId="mobile-week-pill"
                  className="mobile-day-pill-bg"
                  transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                />
              )}
              <span>{d}</span>
              <span
                style={{
                  width: 5,
                  height: 5,
                  borderRadius: '50%',
                  background: isActive
                    ? 'var(--ink-on-lemon)'
                    : count > 0
                    ? 'var(--lemon)'
                    : 'var(--border-strong)',
                }}
              />
            </motion.button>
          );
        })}
      </div>

      <div className="mobile-day-panel">
          <motion.div
            key={mobileDay}
            initial={{ opacity: 0, x: 14 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.2 }}
            className="surface-card"
          >
            {(() => {
              const dayItems = items
                .filter((i) => i.day === mobileDay)
                .sort((a, b) => (a.time || '').localeCompare(b.time || ''));
              const totalMins = dayItems.reduce((sum, i) => sum + i.durationMin, 0);
              const loadPct = Math.min(100, Math.round((totalMins / 300) * 100));
              const isHeavy = totalMins >= 240;

              return (
                <>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginBottom: 10,
                    }}
                  >
                    <div>
                      <span className="section-kicker">
                        {mobileDay === todayKey ? 'Today' : 'Weekday Focus'}
                      </span>
                      <h3
                        style={{
                          fontFamily: 'var(--font-display)',
                          fontSize: '1.25rem',
                          fontWeight: 700,
                          marginTop: 2,
                        }}
                      >
                        {DAY_FULL_NAMES[mobileDay]}
                      </h3>
                    </div>
                    <span
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: '0.82rem',
                        color: isHeavy ? 'var(--accent-coral)' : 'var(--lemon)',
                        fontWeight: 700,
                      }}
                    >
                      {Math.round((totalMins / 60) * 10) / 10}h load
                    </span>
                  </div>

                  <div className="load-bar-track" style={{ marginBottom: 14, height: 6 }}>
                    <div
                      className="load-bar-fill"
                      style={{
                        width: `${loadPct}%`,
                        background: isHeavy ? 'var(--accent-coral)' : 'var(--lemon)',
                      }}
                    />
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {dayItems.length === 0 ? (
                      <div
                        style={{
                          textAlign: 'center',
                          padding: '28px 12px',
                          color: 'var(--ink-muted)',
                          fontSize: '0.86rem',
                          border: '1px dashed var(--border-subtle)',
                          borderRadius: 14,
                        }}
                      >
                        Open day! Tap the + button below to add a block.
                      </div>
                    ) : (
                      dayItems.map((task) => (
                        <motion.div
                          key={task.id}
                          layout
                          whileTap={{ scale: 0.98 }}
                          className={`movement-card ${task.completed ? 'completed' : ''}`}
                        >
                          <motion.button
                            whileTap={{ scale: 0.8 }}
                            type="button"
                            className={`check-circle ${task.completed ? 'checked' : ''}`}
                            onClick={() => onToggle(task.id)}
                          >
                            {task.completed && <Check size={13} strokeWidth={3} />}
                          </motion.button>

                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              <span className="time-badge">{task.time || 'Any'}</span>
                              <span className="cat-tag">{task.category}</span>
                            </div>
                            <div
                              style={{
                                fontWeight: 600,
                                fontSize: '0.92rem',
                                marginTop: 6,
                                textDecoration: task.completed ? 'line-through' : 'none',
                              }}
                            >
                              {task.title}
                            </div>
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 8,
                                marginTop: 6,
                              }}
                            >
                              <select
                                className="compact-select"
                                style={{ padding: '4px 8px', fontSize: '0.72rem' }}
                                value={task.day}
                                onChange={(e) =>
                                  onMoveDay(task.id, e.target.value as DayKey)
                                }
                                aria-label="Move to another day"
                              >
                                {DAYS_ORDER.map((d) => (
                                  <option key={d} value={d}>
                                    Move → {d}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                className="btn-ghost"
                                style={{ padding: '4px 9px', fontSize: '0.72rem' }}
                                onClick={() => onSendToToday(task)}
                              >
                                <ArrowUpRight size={12} /> Today
                              </button>
                            </div>
                          </div>

                          <button
                            type="button"
                            className="btn-icon"
                            onClick={() => onDelete(task.id)}
                            aria-label="Delete task"
                          >
                            <Trash2 size={13} />
                          </button>
                        </motion.div>
                      ))
                    )}
                  </div>
                </>
              );
            })()}
          </motion.div>
      </div>

      {/* 7-Day Interactive Grid (Desktop) */}
      <div className="week-grid">
        {DAYS_ORDER.map((day) => {
          const dayItems = items
            .filter((i) => i.day === day)
            .sort((a, b) => (a.time || '').localeCompare(b.time || ''));
          const totalMins = dayItems.reduce((sum, i) => sum + i.durationMin, 0);
          const loadPct = Math.min(100, Math.round((totalMins / 300) * 100));
          const isHeavy = totalMins >= 240;
          const isToday = day === todayKey;

          return (
            <div
              key={day}
              className={`day-column ${isToday ? 'is-today' : ''} ${
                dragOverDay === day ? 'drag-over' : ''
              }`}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverDay(day);
              }}
              onDragLeave={() => setDragOverDay(null)}
              onDrop={(e) => {
                e.preventDefault();
                if (draggedId) {
                  onMoveDay(draggedId, day);
                }
                setDraggedId(null);
                setDragOverDay(null);
              }}
            >
              {/* Column Header */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span
                    style={{
                      fontFamily: 'var(--font-display)',
                      fontWeight: 700,
                      fontSize: '1.02rem',
                      color: isToday ? 'var(--lemon)' : 'var(--ink-primary)',
                    }}
                  >
                    {day}
                  </span>
                  {isToday && (
                    <span
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: '0.62rem',
                        fontWeight: 700,
                        background: 'var(--lemon)',
                        color: 'var(--ink-on-lemon)',
                        padding: '2px 6px',
                        borderRadius: 999,
                      }}
                    >
                      NOW
                    </span>
                  )}
                </div>
                <span
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: '0.72rem',
                    color: isHeavy ? 'var(--accent-coral)' : 'var(--ink-muted)',
                  }}
                >
                  {Math.round((totalMins / 60) * 10) / 10}h
                </span>
              </div>

              {/* Load Meter */}
              <div className="load-bar-track" title={`Scheduled load: ${totalMins} mins`}>
                <div
                  className="load-bar-fill"
                  style={{
                    width: `${loadPct}%`,
                    background: isHeavy ? 'var(--accent-coral)' : 'var(--lemon)',
                  }}
                />
              </div>

              {/* Tasks */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
                <AnimatePresence initial={false}>
                  {dayItems.map((task) => (
                    <motion.div
                      key={task.id}
                      layout
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.9 }}
                      draggable
                      onDragStart={() => setDraggedId(task.id)}
                      onDragEnd={() => {
                        setDraggedId(null);
                        setDragOverDay(null);
                      }}
                      className={`week-task-card ${task.completed ? 'done' : ''}`}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 4,
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                          <GripVertical size={12} style={{ color: 'var(--ink-muted)' }} />
                          <span
                            style={{
                              fontFamily: 'var(--font-mono)',
                              fontSize: '0.7rem',
                              color: 'var(--lemon)',
                              fontWeight: 600,
                            }}
                          >
                            {task.time || 'Any'}
                          </span>
                        </div>
                        <span
                          style={{
                            fontSize: '0.64rem',
                            fontFamily: 'var(--font-mono)',
                            textTransform: 'uppercase',
                            color: 'var(--ink-muted)',
                          }}
                        >
                          {task.category}
                        </span>
                      </div>

                      <div
                        style={{
                          fontSize: '0.84rem',
                          fontWeight: 600,
                          lineHeight: 1.3,
                          textDecoration: task.completed ? 'line-through' : 'none',
                        }}
                      >
                        {task.title}
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          marginTop: 2,
                        }}
                      >
                        <span
                          style={{
                            fontSize: '0.68rem',
                            color: 'var(--ink-muted)',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 3,
                          }}
                        >
                          <Clock size={10} /> {task.durationMin}m
                          {task.flexible ? ' • Flex' : ''}
                        </span>

                        <div style={{ display: 'flex', gap: 4 }}>
                          <button
                            type="button"
                            title="Send to Today's Timeline"
                            onClick={() => onSendToToday(task)}
                            style={{
                              color: 'var(--ink-muted)',
                              padding: 3,
                            }}
                          >
                            <ArrowUpRight size={13} />
                          </button>
                          <button
                            type="button"
                            title="Toggle complete"
                            onClick={() => onToggle(task.id)}
                            style={{
                              color: task.completed ? 'var(--lemon)' : 'var(--ink-muted)',
                              padding: 3,
                            }}
                          >
                            <Check size={13} />
                          </button>
                          <button
                            type="button"
                            title="Delete"
                            onClick={() => onDelete(task.id)}
                            style={{ color: 'var(--ink-muted)', padding: 3 }}
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>

                {dayItems.length === 0 && (
                  <div
                    style={{
                      border: '1px dashed var(--border-subtle)',
                      borderRadius: 12,
                      padding: '20px 10px',
                      textAlign: 'center',
                      fontSize: '0.75rem',
                      color: 'var(--ink-muted)',
                      marginTop: 4,
                    }}
                  >
                    Open day — drop a task here
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </motion.div>
  );
};

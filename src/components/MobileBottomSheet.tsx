import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Bell, CalendarDays, Compass, Plus, Sparkles, X } from 'lucide-react';
import { DAYS_ORDER, DAY_FULL_NAMES } from '../data/seedData';
import {
  DailyMovement,
  DayKey,
  MovementCategory,
  Reminder,
  TransitMode,
  WeekdayItem,
} from '../types';

interface MobileBottomSheetProps {
  open: boolean;
  initialKind?: 'movement' | 'weekday' | 'reminder';
  onClose: () => void;
  onAddMovement: (m: Omit<DailyMovement, 'id' | 'completed'>) => void;
  onAddWeekItem: (item: Omit<WeekdayItem, 'id' | 'completed'>) => void;
  onAddReminder: (r: Omit<Reminder, 'id' | 'completed' | 'fired'>) => void;
}

export const MobileBottomSheet: React.FC<MobileBottomSheetProps> = ({
  open,
  initialKind = 'movement',
  onClose,
  onAddMovement,
  onAddWeekItem,
  onAddReminder,
}) => {
  const [kind, setKind] = useState<'movement' | 'weekday' | 'reminder'>(initialKind);

  useEffect(() => {
    if (open) {
      setKind(initialKind);
    }
  }, [open, initialKind]);
  const [title, setTitle] = useState('');
  const [time, setTime] = useState('14:00');
  const [location, setLocation] = useState('');
  const [category, setCategory] = useState<MovementCategory>('transit');
  const [transitMode, setTransitMode] = useState<TransitMode>('walk');
  const [durationInput, setDurationInput] = useState('30');
  const [day, setDay] = useState<DayKey>('Mon');
  const [repeat, setRepeat] = useState<Reminder['repeat']>('none');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const parsedDuration = Math.min(1440, Math.max(1, parseInt(durationInput, 10) || 30));

    if (kind === 'movement') {
      onAddMovement({
        title: title.trim(),
        time,
        durationMin: parsedDuration,
        category,
        location: location.trim() || undefined,
        transitMode,
        priority: 'normal',
      });
    } else if (kind === 'weekday') {
      onAddWeekItem({
        day,
        title: title.trim(),
        time,
        category,
        durationMin: parsedDuration,
        flexible: true,
      });
    } else {
      const d = new Date();
      const todayIso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
      onAddReminder({
        title: title.trim(),
        time,
        date: todayIso,
        repeat,
      });
    }

    setTitle('');
    setLocation('');
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="sheet-backdrop"
          onClick={onClose}
        >
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 32 }}
            className="glass-sheet"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sheet-handle" />

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 14,
              }}
            >
              <div>
                <span className="section-kicker">
                  <Sparkles size={12} /> Quick Add
                </span>
                <h3
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontSize: '1.25rem',
                    fontWeight: 700,
                    marginTop: 2,
                  }}
                >
                  Add a Plan
                </h3>
              </div>
              <motion.button
                whileTap={{ scale: 0.88 }}
                type="button"
                className="btn-icon"
                onClick={onClose}
                aria-label="Close quick capture"
              >
                <X size={16} />
              </motion.button>
            </div>

            {/* Kind Switcher */}
            <div className="sheet-switcher" style={{ gridTemplateColumns: '1fr 1fr 1fr' }}>
              <button
                type="button"
                className={`sheet-switch-btn ${kind === 'movement' ? 'active' : ''}`}
                onClick={() => setKind('movement')}
              >
                <Compass size={14} /> Today
              </button>
              <button
                type="button"
                className={`sheet-switch-btn ${kind === 'weekday' ? 'active' : ''}`}
                onClick={() => setKind('weekday')}
              >
                <CalendarDays size={14} /> Week
              </button>
              <button
                type="button"
                className={`sheet-switch-btn ${kind === 'reminder' ? 'active' : ''}`}
                onClick={() => setKind('reminder')}
              >
                <Bell size={14} /> Reminder
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 14 }}
            >
              <div>
                <label className="field-label">What&apos;s the move?</label>
                <input
                  className="field-input"
                  placeholder="What do you want to plan?"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>

              <div className="form-grid-2">
                <div>
                  <label className="field-label">Time</label>
                  <input
                    type="time"
                    className="field-input"
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                  />
                </div>
                <div>
                  <label className="field-label">
                    {kind === 'movement'
                      ? 'Transit'
                      : kind === 'weekday'
                      ? 'Weekday'
                      : 'Repeat'}
                  </label>
                  {kind === 'movement' ? (
                    <select
                      className="field-input"
                      value={transitMode}
                      onChange={(e) => setTransitMode(e.target.value as TransitMode)}
                    >
                      <option value="walk">Walk</option>
                      <option value="car">Drive</option>
                      <option value="train">Train</option>
                      <option value="bike">Bike</option>
                      <option value="flight">Flight</option>
                      <option value="remote">Remote</option>
                    </select>
                  ) : kind === 'weekday' ? (
                    <select
                      className="field-input"
                      value={day}
                      onChange={(e) => setDay(e.target.value as DayKey)}
                    >
                      {DAYS_ORDER.map((d) => (
                        <option key={d} value={d}>
                          {DAY_FULL_NAMES[d]}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <select
                      className="field-input"
                      value={repeat}
                      onChange={(e) => setRepeat(e.target.value as Reminder['repeat'])}
                    >
                      <option value="none">Once</option>
                      <option value="daily">Daily</option>
                      <option value="weekdays">Weekdays</option>
                    </select>
                  )}
                </div>
              </div>

              {kind !== 'reminder' && (
                <div className="form-grid-2">
                  <div>
                    <label className="field-label">Category</label>
                    <select
                      className="field-input"
                      value={category}
                      onChange={(e) => setCategory(e.target.value as MovementCategory)}
                    >
                      <option value="work">Work</option>
                      <option value="transit">Travel</option>
                      <option value="wellness">Health</option>
                      <option value="errand">Personal</option>
                      <option value="social">Meetings</option>
                    </select>
                  </div>
                  <div>
                    <label className="field-label">Duration (mins)</label>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={1440}
                      className="field-input"
                      placeholder="e.g. 25"
                      aria-label="Duration in minutes"
                      value={durationInput}
                      onChange={(e) => setDurationInput(e.target.value)}
                      onBlur={() => {
                        if (durationInput.trim() === '') return;
                        const n = Math.min(1440, Math.max(1, parseInt(durationInput, 10) || 1));
                        setDurationInput(String(n));
                      }}
                    />
                  </div>
                </div>
              )}

              {kind === 'movement' && (
                <div>
                  <label className="field-label">Location (Optional)</label>
                  <input
                    className="field-input"
                    placeholder="e.g. Terminal 2, Downtown Studio..."
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                  />
                </div>
              )}

              <motion.button
                whileTap={{ scale: 0.96 }}
                type="submit"
                className="btn-lemon"
                style={{ width: '100%', padding: '13px 18px', marginTop: 4 }}
              >
                <Plus size={17} strokeWidth={2.8} />
                {kind === 'movement'
                  ? 'Add to Today'
                  : kind === 'weekday'
                  ? `Add to ${day}`
                  : 'Set Reminder'}
              </motion.button>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

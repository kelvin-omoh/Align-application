import React, { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Alarm,
  BellRinging,
  CalendarDots,
  Check,
  PencilSimpleLine,
  Plus,
  Repeat,
  SlidersHorizontal,
  Trash,
  X,
} from '@phosphor-icons/react';
import { Reminder } from '../types';
import { fadeUpItem } from '../lib/motion';
import { formatDateLabel } from '../lib/dates';

interface RemindersCardProps {
  reminders: Reminder[];
  onOpenAdd: () => void;
  onToggle: (id: string) => void;
  onSnooze: (id: string, minutes?: number) => void;
  onUpdate: (id: string, patch: Partial<Reminder>) => void;
  onDelete: (id: string) => void;
}

export const RemindersCard: React.FC<RemindersCardProps> = ({
  reminders,
  onOpenAdd,
  onToggle,
  onSnooze,
  onUpdate,
  onDelete,
}) => {
  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editTime, setEditTime] = useState('14:00');
  const [editRepeat, setEditRepeat] = useState<Reminder['repeat']>('none');

  const sorted = useMemo(
    () =>
      [...reminders].sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        return `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`);
      }),
    [reminders]
  );

  const activeCount = reminders.filter((r) => !r.completed).length;

  const startEdit = (rem: Reminder) => {
    setEditingId(rem.id);
    setEditTitle(rem.title);
    setEditDate(rem.date);
    setEditTime(rem.time);
    setEditRepeat(rem.repeat);
  };

  const saveEdit = (e: React.FormEvent, id: string) => {
    e.preventDefault();
    if (!editTitle.trim()) return;
    onUpdate(id, {
      title: editTitle.trim(),
      date: editDate,
      time: editTime,
      repeat: editRepeat,
    });
    setEditingId(null);
  };

  return (
    <motion.section variants={fadeUpItem} className="surface-card" style={{ marginTop: 18 }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          marginBottom: 14,
          flexWrap: 'wrap',
        }}
      >
        <div>
          <span className="section-kicker">
            <BellRinging size={14} weight="duotone" /> Reminders ({activeCount})
          </span>
        </div>
        <button
          type="button"
          className="btn-lemon"
          style={{ padding: '8px 14px', fontSize: '0.82rem' }}
          onClick={onOpenAdd}
        >
          <Plus size={15} /> Add Reminder
        </button>
      </div>

      {/* Reminders List */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
        <AnimatePresence initial={false}>
          {sorted.length === 0 ? (
            <div
              style={{
                textAlign: 'center',
                padding: '18px 12px',
                color: 'var(--ink-muted)',
                fontSize: '0.84rem',
              }}
            >
              No reminders set yet.
            </div>
          ) : (
            sorted.map((rem) => (
              <motion.div
                key={rem.id}
                layout
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                className={`movement-card ${rem.completed && editingId !== rem.id ? 'completed' : ''}`}
                style={
                  editingId === rem.id
                    ? {
                        flexDirection: 'column',
                        alignItems: 'stretch',
                        gap: 10,
                        padding: '12px 14px',
                        borderColor: 'var(--lemon-border)',
                      }
                    : { padding: '12px 14px' }
                }
              >
                {editingId === rem.id ? (
                  <form
                    onSubmit={(e) => saveEdit(e, rem.id)}
                    style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
                  >
                    <input
                      className="field-input"
                      style={{ padding: '8px 11px', fontSize: '0.9rem' }}
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      placeholder="Reminder title"
                      autoFocus
                      required
                    />
                    <div className="form-grid-2">
                      <input
                        type="date"
                        className="field-input"
                        aria-label="Reminder date"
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
                      <select
                        className="field-input"
                        style={{ padding: '7px 10px', fontSize: '0.82rem' }}
                        value={editRepeat}
                        onChange={(e) => setEditRepeat(e.target.value as Reminder['repeat'])}
                      >
                        <option value="none">Once</option>
                        <option value="daily">Daily</option>
                        <option value="weekdays">Weekdays</option>
                      </select>
                    </div>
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
                        <Check size={13} /> Save Reminder
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <motion.button
                      whileTap={{ scale: 0.8 }}
                      type="button"
                      className={`check-circle ${rem.completed ? 'checked' : ''}`}
                      onClick={() => onToggle(rem.id)}
                      aria-label={`Mark reminder ${rem.title} ${rem.completed ? 'active' : 'done'}`}
                    >
                      {rem.completed && <Check size={13} strokeWidth={3} />}
                    </motion.button>

                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          fontWeight: 600,
                          fontSize: '0.92rem',
                          textDecoration: rem.completed ? 'line-through' : 'none',
                          color: rem.completed ? 'var(--ink-muted)' : 'var(--ink-primary)',
                        }}
                      >
                        {rem.title}
                      </div>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 10,
                          marginTop: 4,
                          fontSize: '0.74rem',
                          color: 'var(--ink-secondary)',
                          flexWrap: 'wrap',
                        }}
                      >
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                          <CalendarDots size={11} /> {formatDateLabel(rem.date)}
                        </span>
                        <span
                          style={{
                            fontFamily: 'var(--font-mono)',
                            color: 'var(--accent-text)',
                            fontWeight: 700,
                          }}
                        >
                          {rem.time}
                        </span>
                        {rem.repeat !== 'none' && (
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 3,
                              textTransform: 'capitalize',
                            }}
                          >
                            <Repeat size={11} /> {rem.repeat}
                          </span>
                        )}
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                      {!rem.completed && (
                        <motion.button
                          whileTap={{ scale: 0.9 }}
                          type="button"
                          className="btn-ghost"
                          style={{ padding: '5px 8px', fontSize: '0.7rem' }}
                          onClick={() => onSnooze(rem.id, 10)}
                          title="Snooze 10 minutes"
                        >
                          <Alarm size={13} weight="duotone" /> +10m
                        </motion.button>
                      )}
                      <button
                        type="button"
                        className="btn-icon"
                        style={{ width: 30, height: 30 }}
                        onClick={() => startEdit(rem)}
                        title="Edit reminder"
                        aria-label={`Edit reminder ${rem.title}`}
                      >
                        <PencilSimpleLine size={14} weight="duotone" />
                      </button>
                      <button
                        type="button"
                        className="btn-icon"
                        style={{ width: 30, height: 30 }}
                        onClick={() => onDelete(rem.id)}
                        title="Delete reminder"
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
  );
};

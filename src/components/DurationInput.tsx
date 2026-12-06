import React, { useId, useState } from 'react';
import { clampDuration, MAX_DURATION_MINUTES } from '../lib/duration';

interface DurationInputProps {
  value: number;
  onChange: (value: number) => void;
  compact?: boolean;
}

function splitDuration(value: number): [string, string] {
  const total = clampDuration(value);
  return [String(Math.floor(total / 60)), String(total % 60)];
}

export const DurationInput: React.FC<DurationInputProps> = ({
  value,
  onChange,
  compact = false,
}) => {
  const id = useId();
  const [hours, setHours] = useState(() => splitDuration(value)[0]);
  const [minutes, setMinutes] = useState(() => splitDuration(value)[1]);
  const fieldClass = compact ? 'compact-select' : 'field-input';
  const labelStyle: React.CSSProperties = {
    display: 'block',
    fontSize: compact ? '0.66rem' : '0.72rem',
    color: 'var(--ink-secondary)',
    marginBottom: 3,
  };
  const inputStyle: React.CSSProperties = compact
    ? { width: '100%', minWidth: 0, padding: '7px 8px' }
    : { width: '100%', minWidth: 0, padding: '7px 10px', fontSize: '0.82rem' };

  const update = (nextHours: string, nextMinutes: string) => {
    const parsedHours = Math.min(24, Math.max(0, Number.parseInt(nextHours, 10) || 0));
    const parsedMinutes = Math.min(59, Math.max(0, Number.parseInt(nextMinutes, 10) || 0));
    onChange(parsedHours === 24 ? MAX_DURATION_MINUTES : parsedHours * 60 + parsedMinutes);
  };

  const commit = () => {
    const [nextHours, nextMinutes] = splitDuration(
      Number.parseInt(hours, 10) * 60 + Number.parseInt(minutes, 10)
    );
    setHours(nextHours);
    setMinutes(nextMinutes);
    update(nextHours, nextMinutes);
  };

  const handleHoursChange = (nextHours: string) => {
    const safeHours =
      nextHours !== '' && Number.parseInt(nextHours, 10) > 24 ? '24' : nextHours;
    const nextMinutes = safeHours === '24' ? '0' : minutes;
    setHours(safeHours);
    if (safeHours === '24') setMinutes('0');
    update(safeHours, nextMinutes);
  };

  const handleMinutesChange = (nextMinutes: string) => {
    const safeMinutes =
      nextMinutes !== '' && Number.parseInt(nextMinutes, 10) > 59 ? '59' : nextMinutes;
    setMinutes(hours === '24' ? '0' : safeMinutes);
    update(hours, hours === '24' ? '0' : safeMinutes);
  };

  return (
    <div style={{ minWidth: 0, flex: compact ? '1 1 150px' : undefined }}>
      <span className="field-label" style={{ display: 'block' }}>
        Duration
      </span>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        <div>
          <label htmlFor={`${id}-hours`} style={labelStyle}>
            Hours
          </label>
          <input
            id={`${id}-hours`}
            type="number"
            inputMode="numeric"
            min={0}
            max={24}
            step={1}
            className={fieldClass}
            style={inputStyle}
            aria-label="Duration hours"
            value={hours}
            onChange={(event) => handleHoursChange(event.target.value)}
            onBlur={commit}
          />
        </div>
        <div>
          <label htmlFor={`${id}-minutes`} style={labelStyle}>
            Minutes
          </label>
          <input
            id={`${id}-minutes`}
            type="number"
            inputMode="numeric"
            min={0}
            max={59}
            step={1}
            className={fieldClass}
            style={inputStyle}
            aria-label="Duration minutes"
            value={minutes}
            onChange={(event) => handleMinutesChange(event.target.value)}
            onBlur={commit}
          />
        </div>
      </div>
    </div>
  );
};

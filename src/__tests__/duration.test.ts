import { describe, expect, it } from 'vitest';
import { clampDuration, formatDuration, normalizeDuration } from '../lib/duration';

describe('duration helpers', () => {
  it('formats minute values as hours and minutes', () => {
    expect(formatDuration(45)).toBe('45m');
    expect(formatDuration(60)).toBe('1h');
    expect(formatDuration(90)).toBe('1h 30m');
  });

  it('clamps durations to the supported 24-hour range', () => {
    expect(clampDuration(1500)).toBe(1440);
    expect(normalizeDuration(0, 60)).toBe(60);
    expect(normalizeDuration(90, 60)).toBe(90);
  });
});

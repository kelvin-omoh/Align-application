import { describe, expect, it } from 'vitest';
import { isReminderDue, matchesCronSecret } from '../_lib/reminders';

const reminder = {
  id: 'reminder-1',
  title: 'Leave for the airport',
  date: '2030-01-01',
  time: '12:00',
  completed: false,
};

describe('background reminder scheduling', () => {
  it('accepts a reminder within the dispatch grace window in the device time zone', () => {
    expect(
      isReminderDue(reminder, 'America/Los_Angeles', new Date('2030-01-01T20:05:00.000Z'))
    ).toBe(true);
  });

  it('does not send reminders before their time or after the grace window', () => {
    expect(
      isReminderDue(reminder, 'UTC', new Date('2030-01-01T11:59:00.000Z'))
    ).toBe(false);
    expect(
      isReminderDue(reminder, 'UTC', new Date('2030-01-01T12:11:00.000Z'))
    ).toBe(false);
  });

  it('rejects completed and already-fired reminders', () => {
    expect(
      isReminderDue({ ...reminder, completed: true }, 'UTC', new Date('2030-01-01T12:01:00Z'))
    ).toBe(false);
    expect(
      isReminderDue({ ...reminder, fired: true }, 'UTC', new Date('2030-01-01T12:01:00Z'))
    ).toBe(false);
  });

  it('requires an exact cron secret match', () => {
    expect(matchesCronSecret('secret-value', 'secret-value')).toBe(true);
    expect(matchesCronSecret('wrong-value', 'secret-value')).toBe(false);
    expect(matchesCronSecret(undefined, 'secret-value')).toBe(false);
  });
});

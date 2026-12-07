import { createHash, timingSafeEqual } from 'node:crypto';

export interface PushSubscriptionData {
  endpoint: string;
  expirationTime?: number | null;
  keys: {
    p256dh: string;
    auth: string;
  };
}

export interface ReminderData {
  id: string;
  title: string;
  date: string;
  time: string;
  completed: boolean;
  fired?: boolean;
}

export function isPushSubscriptionData(value: unknown): value is PushSubscriptionData {
  if (typeof value !== 'object' || value === null) return false;
  const subscription = value as Record<string, unknown>;
  if (typeof subscription.endpoint !== 'string') return false;
  if (typeof subscription.keys !== 'object' || subscription.keys === null) return false;
  const keys = subscription.keys as Record<string, unknown>;
  return typeof keys.p256dh === 'string' && typeof keys.auth === 'string';
}

export function stableId(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

export function isReminderDue(
  reminder: ReminderData,
  timeZone: string,
  now: Date,
  graceMinutes = 10
): boolean {
  if (reminder.completed || reminder.fired) return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(reminder.date)) return false;
  const timeMatch = reminder.time.match(/^([01]\d|2[0-3]):([0-5]\d)$/);
  if (!timeMatch) return false;

  let parts: Record<string, string>;
  try {
    parts = Object.fromEntries(
      new Intl.DateTimeFormat('en-CA', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      })
        .formatToParts(now)
        .map(({ type, value }) => [type, value])
    );
  } catch {
    return false;
  }

  const localDate = `${parts.year}-${parts.month}-${parts.day}`;
  if (localDate !== reminder.date) return false;

  const reminderMinutes = Number(timeMatch[1]) * 60 + Number(timeMatch[2]);
  const currentMinutes = Number(parts.hour) * 60 + Number(parts.minute);
  const minutesLate = currentMinutes - reminderMinutes;
  return minutesLate >= 0 && minutesLate <= graceMinutes;
}

export function matchesCronSecret(provided: string | undefined, expected: string | undefined) {
  if (!provided || !expected) return false;
  const providedBuffer = Buffer.from(provided);
  const expectedBuffer = Buffer.from(expected);
  return (
    providedBuffer.length === expectedBuffer.length &&
    timingSafeEqual(providedBuffer, expectedBuffer)
  );
}

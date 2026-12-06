export const MAX_DURATION_MINUTES = 24 * 60;

export function clampDuration(totalMinutes: number): number {
  if (!Number.isFinite(totalMinutes)) return 0;
  return Math.min(MAX_DURATION_MINUTES, Math.max(0, Math.trunc(totalMinutes)));
}

export function normalizeDuration(totalMinutes: number, fallbackMinutes: number): number {
  if (!Number.isFinite(totalMinutes) || totalMinutes < 1) return fallbackMinutes;
  return clampDuration(totalMinutes) || fallbackMinutes;
}

export function formatDuration(totalMinutes: number): string {
  const total = clampDuration(totalMinutes);
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  if (hours === 0) return `${minutes}m`;
  if (minutes === 0) return `${hours}h`;
  return `${hours}h ${minutes}m`;
}

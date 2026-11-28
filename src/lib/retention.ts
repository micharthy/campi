export const EVENT_RETENTION_DAYS = 90;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface RetentionEventInput {
  eventDate?: string | null;
  updatedAt: Date | string;
}

/**
 * Returns the reference anchor date for retention:
 * - If `eventDate` (YYYY-MM-DD) is valid, uses the end of that day (UTC) so events
 *   created weeks ahead are never deleted before they happen.
 * - Otherwise falls back to `updatedAt`.
 */
export function getEventRetentionAnchor(event: RetentionEventInput): Date {
  if (event.eventDate && /^\d{4}-\d{2}-\d{2}$/.test(event.eventDate.trim())) {
    const parsed = new Date(`${event.eventDate.trim()}T23:59:59Z`);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }
  return event.updatedAt instanceof Date ? event.updatedAt : new Date(event.updatedAt);
}

export function isEventExpired(
  event: RetentionEventInput,
  now: Date = new Date(),
  retentionDays: number = EVENT_RETENTION_DAYS
): boolean {
  const anchor = getEventRetentionAnchor(event);
  if (Number.isNaN(anchor.getTime())) return false;
  return now.getTime() - anchor.getTime() > retentionDays * DAY_MS;
}

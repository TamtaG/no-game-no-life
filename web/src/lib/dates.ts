/**
 * Calendar dates as "YYYY-MM-DD" strings, handled in UTC (like the API) so a
 * date never shifts by a day because of the time zone.
 */

export function toIsoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function fromIso(iso: string): Date {
  return new Date(`${iso}T00:00:00.000Z`);
}

/** The Monday of the week containing `now`, using the user's local calendar day. */
export function currentMonday(now = new Date()): string {
  const local = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  local.setUTCDate(local.getUTCDate() - ((local.getUTCDay() + 6) % 7));
  return toIsoDate(local);
}

/** Today's weekday, 0 = Monday ... 6 = Sunday (local time). */
export function todayWeekday(now = new Date()): number {
  return (now.getDay() + 6) % 7;
}

export function addWeeks(monday: string, weeks: number): string {
  const d = fromIso(monday);
  d.setUTCDate(d.getUTCDate() + 7 * weeks);
  return toIsoDate(d);
}

export function addDays(monday: string, days: number): Date {
  const d = fromIso(monday);
  d.setUTCDate(d.getUTCDate() + days);
  return d;
}

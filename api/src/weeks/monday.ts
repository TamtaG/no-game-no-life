import { z } from 'zod';

/**
 * Weeks are identified by their Monday as a plain calendar date, "YYYY-MM-DD".
 * Dates are handled in UTC on purpose: a calendar date has no time zone, and
 * using local time could shift "2026-11-30" to the 29th on some machines.
 */

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Parses "YYYY-MM-DD" into a UTC-midnight Date, or null if it isn't a real date. */
export function parseIsoDate(value: string): Date | null {
  if (!ISO_DATE.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  // Rejects dates JavaScript would "roll over", e.g. 2026-02-30 → March 2.
  if (Number.isNaN(date.getTime()) || toIsoDate(date) !== value) return null;
  return date;
}

/** Formats a Date as "YYYY-MM-DD" (UTC). */
export function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function isMonday(date: Date): boolean {
  return date.getUTCDay() === 1;
}

/** Validates the :monday route parameter and turns it into a Date. Invalid → 400. */
export const mondayParam = z
  .string()
  .transform((value, ctx) => {
    const date = parseIsoDate(value);
    if (!date) {
      ctx.addIssue({ code: 'custom', message: 'monday must be a real date in YYYY-MM-DD format' });
      return z.NEVER;
    }
    if (!isMonday(date)) {
      ctx.addIssue({ code: 'custom', message: `${value} is not a Monday` });
      return z.NEVER;
    }
    return date;
  });

/** The Monday (UTC) of the week containing `now`. */
export function mondayOf(now: Date): Date {
  const day = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const daysSinceMonday = (day.getUTCDay() + 6) % 7; // Sunday (0) → 6, Monday (1) → 0
  day.setUTCDate(day.getUTCDate() - daysSinceMonday);
  return day;
}

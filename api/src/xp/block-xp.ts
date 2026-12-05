/**
 * How much XP a block is worth. Pure functions: no database, no Nest.
 * XP is always calculated here, in code, never by an AI model (CLAUDE.md).
 */

/** One row of archetype_category_xp, as far as XP math cares. */
export interface CategoryRate {
  categoryId: string;
  xpPerHour: number;
}

/**
 * The XP-per-hour this archetype pays for a category.
 * No row for the category (or no archetype at all) means it pays 0:
 * non-priority work earns nothing (v1 decision).
 */
export function rateFor(rates: readonly CategoryRate[] | null | undefined, categoryId: string): number {
  return rates?.find((r) => r.categoryId === categoryId)?.xpPerHour ?? 0;
}

/**
 * XP for a block: round(hours × xpPerHour), with .5 rounding up.
 *
 * `hours` may be a number or a decimal string (Prisma returns Decimal; pass
 * `block.hours.toString()`). Blocks store hours with at most 2 decimals.
 *
 * Why integer math: in floating point 0.29 × 50 is 14.4999…, which rounds to
 * 14 instead of 15. Counting hours in hundredths (29) keeps every step a
 * whole number, so the result is exact.
 */
export function blockXp(hours: number | string, xpPerHour: number): number {
  const h = typeof hours === 'string' ? Number(hours) : hours;
  if (!Number.isFinite(h) || h <= 0) {
    throw new RangeError(`hours must be a positive number, got ${String(hours)}`);
  }
  if (!Number.isSafeInteger(xpPerHour) || xpPerHour < 0) {
    throw new RangeError(`xpPerHour must be a whole number >= 0, got ${xpPerHour}`);
  }

  const hundredths = Math.round(h * 100);
  if (Math.abs(h * 100 - hundredths) > 1e-6) {
    throw new RangeError(`hours can have at most 2 decimals, got ${String(hours)}`);
  }
  // round(hundredths × rate / 100), half up, in integers only.
  return Math.floor((hundredths * xpPerHour + 50) / 100);
}

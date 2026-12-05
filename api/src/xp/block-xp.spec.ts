import { blockXp, rateFor } from './block-xp.js';

describe('blockXp', () => {
  it('pays hours × rate', () => {
    expect(blockXp(2, 40)).toBe(80);
    expect(blockXp(1.5, 40)).toBe(60);
    expect(blockXp(0.5, 40)).toBe(20);
  });

  it('accepts decimal strings, as Prisma Decimal.toString() gives', () => {
    expect(blockXp('2', 40)).toBe(80);
    expect(blockXp('1.50', 40)).toBe(60);
  });

  it('rounds .5 up', () => {
    expect(blockXp(0.25, 10)).toBe(3); // 2.5 → 3
    expect(blockXp(0.24, 10)).toBe(2); // 2.4 → 2
  });

  it('is exact where floating point is not (0.29 × 50 = 14.5 → 15)', () => {
    // In plain JS, 0.29 * 50 === 14.499999999999998 and Math.round gives 14.
    expect(blockXp(0.29, 50)).toBe(15);
    expect(blockXp(0.35, 90)).toBe(32);
    expect(blockXp('0.58', 25)).toBe(15);
  });

  it('pays 0 when the rate is 0 (category the archetype does not pay for)', () => {
    expect(blockXp(8, 0)).toBe(0);
  });

  it('handles the largest block (24 h)', () => {
    expect(blockXp(24, 40)).toBe(960);
  });

  it('rejects impossible input instead of guessing', () => {
    expect(() => blockXp(0, 40)).toThrow(RangeError);
    expect(() => blockXp(-1, 40)).toThrow(RangeError);
    expect(() => blockXp('abc', 40)).toThrow(RangeError);
    expect(() => blockXp(1.234, 40)).toThrow(/2 decimals/);
    expect(() => blockXp(1, -5)).toThrow(RangeError);
    expect(() => blockXp(1, 2.5)).toThrow(RangeError);
  });
});

describe('rateFor', () => {
  const builderRates = [{ categoryId: 'career', xpPerHour: 40 }];

  it("returns the archetype's rate for a category it pays for", () => {
    expect(rateFor(builderRates, 'career')).toBe(40);
  });

  it('returns 0 for a category the archetype does not list', () => {
    expect(rateFor(builderRates, 'sport')).toBe(0);
  });

  it('returns 0 when the user has no archetype yet', () => {
    expect(rateFor(null, 'career')).toBe(0);
    expect(rateFor(undefined, 'career')).toBe(0);
    expect(rateFor([], 'career')).toBe(0);
  });
});

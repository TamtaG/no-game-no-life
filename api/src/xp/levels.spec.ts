import { levelCost, levelInfo, levelStartXp, titleFor } from './levels.js';

describe('levelStartXp / levelCost', () => {
  it('matches the curve in the spec: 0, 300, 750, 1350, 2100, 3000, 4050', () => {
    expect([1, 2, 3, 4, 5, 6, 7].map(levelStartXp)).toEqual([0, 300, 750, 1350, 2100, 3000, 4050]);
  });

  it('each level costs 150 more than the previous one, starting at 300', () => {
    expect([1, 2, 3, 4].map(levelCost)).toEqual([300, 450, 600, 750]);
  });
});

describe('levelInfo', () => {
  it.each([
    // totalXp, level, xpIntoLevel, xpForNextLevel
    [0, 1, 0, 300],
    [299, 1, 299, 300],
    [300, 2, 0, 450],
    [749, 2, 449, 450],
    [750, 3, 0, 600],
    [1390, 4, 40, 750],
    [4050, 7, 0, 1200],
  ])('%i XP → level %i, %i into a level that costs %i', (totalXp, level, xpIntoLevel, xpForNextLevel) => {
    expect(levelInfo(totalXp)).toMatchObject({ level, xpIntoLevel, xpForNextLevel });
  });

  it('agrees with a step-by-step count for every level up to 200', () => {
    let start = 0;
    for (let level = 1; level <= 200; level++) {
      const cost = 300 + 150 * (level - 1);
      // the first XP of the level, the last XP of the level
      expect(levelInfo(start)).toMatchObject({ level, xpIntoLevel: 0, xpForNextLevel: cost });
      expect(levelInfo(start + cost - 1)).toMatchObject({ level, xpIntoLevel: cost - 1 });
      start += cost;
    }
  });

  it('handles very large totals without drifting', () => {
    const info = levelInfo(Number.MAX_SAFE_INTEGER);
    expect(info.level).toBeGreaterThan(1000);
    expect(levelStartXp(info.level)).toBeLessThanOrEqual(Number.MAX_SAFE_INTEGER);
    expect(levelStartXp(info.level + 1)).toBeGreaterThan(Number.MAX_SAFE_INTEGER);
    expect(info.xpIntoLevel).toBeGreaterThanOrEqual(0);
    expect(info.xpIntoLevel).toBeLessThan(info.xpForNextLevel);
  });

  it('rejects negative or fractional XP (totalXp can never be negative)', () => {
    expect(() => levelInfo(-1)).toThrow(RangeError);
    expect(() => levelInfo(10.5)).toThrow(RangeError);
    expect(() => levelInfo(Number.NaN)).toThrow(RangeError);
  });
});

describe('titles', () => {
  it('climbs the default ladder: Novice → Polymath', () => {
    expect([1, 2, 3, 4, 5, 6, 7].map((l) => titleFor(l).key)).toEqual([
      'novice',
      'apprentice',
      'builder',
      'engineer',
      'architect',
      'researcher',
      'polymath',
    ]);
  });

  it('keeps counting past the top: Polymath 2, Polymath 3...', () => {
    expect(titleFor(7)).toEqual({ key: 'polymath', rank: 1 });
    expect(titleFor(8)).toEqual({ key: 'polymath', rank: 2 });
    expect(titleFor(9)).toEqual({ key: 'polymath', rank: 3 });
  });

  it('comes with levelInfo', () => {
    expect(levelInfo(0).title).toEqual({ key: 'novice', rank: 1 });
    expect(levelInfo(1390).title).toEqual({ key: 'engineer', rank: 1 });
  });

  it('can use another ladder (for archetype ladders later)', () => {
    const athlete = ['rookie', 'runner', 'champion'];
    expect(titleFor(2, athlete)).toEqual({ key: 'runner', rank: 1 });
    expect(titleFor(5, athlete)).toEqual({ key: 'champion', rank: 3 });
  });
});

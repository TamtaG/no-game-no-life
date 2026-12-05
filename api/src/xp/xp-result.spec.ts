import { xpResult } from './xp-result.js';

describe('xpResult', () => {
  it('reports a gain and the new level state', () => {
    expect(xpResult(200, 280)).toEqual({
      xpGained: 80,
      totalXp: 280,
      level: 1,
      title: { key: 'novice', rank: 1 },
      xpIntoLevel: 280,
      xpForNextLevel: 300,
      leveledUp: false,
    });
  });

  it('flags a level up when crossing a threshold', () => {
    expect(xpResult(260, 340)).toMatchObject({ level: 2, leveledUp: true, xpIntoLevel: 40, xpForNextLevel: 450 });
  });

  it('flags a level up even when jumping several levels at once', () => {
    expect(xpResult(0, 1400)).toMatchObject({ level: 4, leveledUp: true });
  });

  it('reports a removal as negative and never as a level up', () => {
    expect(xpResult(340, 260)).toMatchObject({ xpGained: -80, level: 1, leveledUp: false });
  });

  it('reports no change as 0', () => {
    expect(xpResult(120, 120)).toMatchObject({ xpGained: 0, leveledUp: false });
  });
});

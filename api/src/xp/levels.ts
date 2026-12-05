/**
 * Levels are always derived from totalXp, never stored (CLAUDE.md).
 *
 * Curve: level 1 starts at 0 XP. Reaching level 2 costs 300 XP, and each
 * next level costs 150 more than the one before (300, 450, 600, 750, ...).
 * So the XP needed to reach level L is
 *
 *   start(L) = 300·(L−1) + 150·(L−1)(L−2)/2 = 75·(L−1)(L+2)
 *
 *   level:     1    2    3     4     5     6     7
 *   start XP:  0  300  750  1350  2100  3000  4050
 */

const FIRST_LEVEL_COST = 300;
const COST_STEP = 150;

/**
 * Title ladder as translation keys (the web app shows them in ka or en).
 * Later each archetype gets its own ladder (archetype_levels, M5); this is the default.
 */
export const DEFAULT_LADDER = [
  'novice',
  'apprentice',
  'builder',
  'engineer',
  'architect',
  'researcher',
  'polymath',
] as const;

export interface Title {
  /** Translation key, e.g. "polymath". */
  key: string;
  /** 1 on the ladder; past its top the last title repeats with a rank: "Polymath 2", "Polymath 3"... */
  rank: number;
}

export interface LevelInfo {
  level: number;
  title: Title;
  /** XP earned since this level started. */
  xpIntoLevel: number;
  /** What this whole level costs: the progress bar is xpIntoLevel / xpForNextLevel. */
  xpForNextLevel: number;
}

/** Total XP needed to reach `level`. */
export function levelStartXp(level: number): number {
  return 75 * (level - 1) * (level + 2);
}

/** XP it costs to go from `level` to `level + 1`. */
export function levelCost(level: number): number {
  return FIRST_LEVEL_COST + COST_STEP * (level - 1);
}

export function titleFor(level: number, ladder: readonly string[] = DEFAULT_LADDER): Title {
  if (level <= ladder.length) return { key: ladder[level - 1], rank: 1 };
  return { key: ladder[ladder.length - 1], rank: level - ladder.length + 1 };
}

export function levelInfo(totalXp: number, ladder: readonly string[] = DEFAULT_LADDER): LevelInfo {
  if (!Number.isSafeInteger(totalXp) || totalXp < 0) {
    throw new RangeError(`totalXp must be a whole number >= 0, got ${totalXp}`);
  }

  // Solve 75·(L−1)(L+2) <= totalXp for the largest L, then nudge to be safe
  // against floating-point error in the square root.
  let level = Math.max(1, Math.floor((-1 + Math.sqrt(9 + (4 * totalXp) / 75)) / 2));
  while (levelStartXp(level + 1) <= totalXp) level += 1;
  while (level > 1 && levelStartXp(level) > totalXp) level -= 1;

  return {
    level,
    title: titleFor(level, ladder),
    xpIntoLevel: totalXp - levelStartXp(level),
    xpForNextLevel: levelCost(level),
  };
}

import { levelInfo, type Title } from './levels.js';

/**
 * What every XP-changing endpoint returns (tick, untick, quests, attempts),
 * so the web app can update the level bar from one shape.
 */
export interface XpResult {
  /** XP this request added (positive), removed (negative, e.g. unticking), or 0 if nothing changed. */
  xpGained: number;
  totalXp: number;
  level: number;
  title: Title;
  xpIntoLevel: number;
  xpForNextLevel: number;
  /** True only when this request moved the user up at least one level. */
  leveledUp: boolean;
}

/** Builds the result from the user's total before and after the change. */
export function xpResult(totalBefore: number, totalAfter: number): XpResult {
  const before = levelInfo(totalBefore);
  const after = levelInfo(totalAfter);
  return {
    xpGained: totalAfter - totalBefore,
    totalXp: totalAfter,
    level: after.level,
    title: after.title,
    xpIntoLevel: after.xpIntoLevel,
    xpForNextLevel: after.xpForNextLevel,
    leveledUp: after.level > before.level,
  };
}

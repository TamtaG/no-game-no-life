// The one place XP and level rules live. Import from here: `import { blockXp, levelInfo } from '../xp/index.js'`.
export { blockXp, rateFor, type CategoryRate } from './block-xp.js';
export {
  levelInfo,
  levelStartXp,
  levelCost,
  titleFor,
  DEFAULT_LADDER,
  type LevelInfo,
  type Title,
} from './levels.js';
export { xpResult, type XpResult } from './xp-result.js';

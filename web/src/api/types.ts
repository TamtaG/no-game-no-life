/**
 * The shapes the API returns. They mirror api/src (WeekResponse, XpResult,
 * MeResponse...). If you change a response in the API, change it here too.
 */

export interface Title {
  /** Translation key, e.g. "engineer". */
  key: string;
  /** 1 normally; 2, 3... past the top of the ladder ("Polymath 2"). */
  rank: number;
}

export interface LevelState {
  totalXp: number;
  level: number;
  title: Title;
  xpIntoLevel: number;
  xpForNextLevel: number;
}

export interface Me extends LevelState {
  name: string;
  email: string;
  locale: 'ka' | 'en';
  archetype: string | null;
}

export interface XpResult extends LevelState {
  xpGained: number;
  leveledUp: boolean;
}

export interface Block {
  id: string;
  /** 0 = Monday ... 6 = Sunday */
  weekday: number;
  position: number;
  timeLabel: string;
  title: string;
  note: string | null;
  category: { key: string; color: string };
  hours: number;
  done: boolean;
  doneAt: string | null;
  /** XP this block pays when ticked (0 if the archetype doesn't pay for its category). */
  xp: number;
}

export interface Quest {
  id: string;
  title: string;
  note: string | null;
  xpReward: number;
  done: boolean;
  doneAt: string | null;
}

export interface WeekAttempt {
  id: string;
  note: string;
  createdAt: string;
}

export interface Week {
  id: string;
  startDate: string;
  blocks: Block[];
  quests: Quest[];
  attempts: WeekAttempt[];
}

export interface Category {
  key: string;
  color: string;
}

/** What the edit form sends for a block (in a week or in the normal week). */
export interface BlockInput {
  weekday: number;
  title: string;
  timeLabel: string;
  note: string | null;
  categoryKey: string;
  hours: number;
}

export interface TemplateBlock {
  id: string;
  weekday: number;
  position: number;
  timeLabel: string;
  title: string;
  note: string | null;
  category: Category;
  hours: number;
  xp: number;
}

export interface Template {
  name: string;
  blocks: TemplateBlock[];
}

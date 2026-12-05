/**
 * What GET /weeks/:monday returns. We never send database rows as they are:
 * mapping to this shape keeps internal fields (userId, templateId...) private
 * and lets the database change without breaking the web app.
 */

export interface BlockResponse {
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
  /** XP this block pays when ticked, for this user's archetype (0 if its category doesn't pay). */
  xp: number;
}

export interface QuestResponse {
  id: string;
  title: string;
  note: string | null;
  xpReward: number;
  done: boolean;
  doneAt: string | null;
}

export interface WeekAttemptResponse {
  id: string;
  note: string;
  createdAt: string;
}

export interface WeekResponse {
  id: string;
  /** The Monday, "YYYY-MM-DD". */
  startDate: string;
  /** Sorted by weekday, then position. */
  blocks: BlockResponse[];
  quests: QuestResponse[];
  /** Brave attempts counted for this week, oldest first. */
  attempts: WeekAttemptResponse[];
}

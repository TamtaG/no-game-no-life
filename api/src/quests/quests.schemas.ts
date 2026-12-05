import { z } from 'zod';
import { QUEST_XP_MAX, QUEST_XP_MIN } from '../xp/index.js';

export const createQuestSchema = z.strictObject({
  title: z.string().trim().min(1, 'title is required').max(120),
  note: z.string().trim().max(500).optional(),
  xpReward: z
    .number()
    .int('xpReward must be a whole number')
    .min(QUEST_XP_MIN, `xpReward must be at least ${QUEST_XP_MIN}`)
    .max(QUEST_XP_MAX, `xpReward can be at most ${QUEST_XP_MAX}`),
});
export type CreateQuest = z.infer<typeof createQuestSchema>;

export const questId = z.uuid({ message: 'id must be a quest id (UUID)' });

/** Fixed XP rewards. Kept here, with the other XP rules, so they're easy to find and change. */

/** A brave attempt (applied, asked, tried) pays this much, whatever the outcome. */
export const BRAVE_ATTEMPT_XP = 15;

/**
 * Users set their own quest rewards, so they're capped: without a limit,
 * a "1,000,000 XP" quest would make levels meaningless. 500 ≈ 12.5 hours of
 * career work at 40 XP/h.
 */
export const QUEST_XP_MIN = 1;
export const QUEST_XP_MAX = 500;

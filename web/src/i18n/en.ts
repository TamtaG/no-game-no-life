/** English texts. Every key here must also exist in ka.ts (TypeScript checks it). */
export const en = {
  'app.name': 'No Game No Life',
  'app.loadError': "Can't reach the API. Is it running on {url}?",
  'app.retry': 'Try again',
  'app.saveError': "Couldn't save that. Please try again.",

  'level.short': 'LVL',
  'level.label': 'Level {level}',
  'level.toNext': '{xp} XP to level {next}',
  'level.total': '{xp} XP total',

  'week.this': 'This week',
  'week.prev': 'Previous week',
  'week.next': 'Next week',
  'week.today': 'Today',
  'week.emptyDay': 'Nothing planned. A free day!',
  'week.earnedOfAvailable': '{earned} / {available} XP this week',

  'block.tick': 'Mark "{title}" done',
  'block.untick': 'Mark "{title}" not done',

  'quests.title': 'Weekly quests',
  'quests.empty': 'No quests yet. Pick 1–3 bonus goals for this week.',
  'quests.placeholder': 'e.g. Send 3 job applications',
  'quests.xp': 'XP',
  'quests.add': 'Add quest',
  'quests.xpRange': 'Reward: 1–500 XP',

  'attempts.title': 'Brave attempts',
  'attempts.hint': 'Every attempt counts, whatever the outcome: +{xp} XP.',
  'attempts.placeholder': 'What did you try? e.g. Applied to Bolt',
  'attempts.add': 'Log it',
  'attempts.empty': 'No attempts yet this week. The first one is the hardest.',
  'attempts.remove': 'Remove',

  'levelUp.heading': 'Level up!',
  'levelUp.level': 'Level {level}',
  'levelUp.body': 'All that effort is adding up. Keep going.',
  'levelUp.continue': 'Continue',

  'settings.open': 'Settings',
  'settings.title': 'Settings',
  'settings.theme': 'Theme',
  'settings.language': 'Language',
  'settings.close': 'Close',
  'settings.savedOnDevice': 'Saved on this device.',
  'theme.aurora': 'Aurora',
  'theme.aurora.hint': 'Dark glass, calm glow',
  'theme.lumen': 'Lumen',
  'theme.lumen.hint': 'Light and precise',
  'theme.mission': 'Mission',
  'theme.mission.hint': 'Calm game HUD',

  'lang.switch': 'ქართული',

  'day.0': 'Monday', 'day.1': 'Tuesday', 'day.2': 'Wednesday', 'day.3': 'Thursday',
  'day.4': 'Friday', 'day.5': 'Saturday', 'day.6': 'Sunday',
  'dayShort.0': 'Mon', 'dayShort.1': 'Tue', 'dayShort.2': 'Wed', 'dayShort.3': 'Thu',
  'dayShort.4': 'Fri', 'dayShort.5': 'Sat', 'dayShort.6': 'Sun',

  'monthShort.0': 'Jan', 'monthShort.1': 'Feb', 'monthShort.2': 'Mar', 'monthShort.3': 'Apr', 'monthShort.4': 'May', 'monthShort.5': 'Jun',
  'monthShort.6': 'Jul', 'monthShort.7': 'Aug', 'monthShort.8': 'Sep', 'monthShort.9': 'Oct', 'monthShort.10': 'Nov', 'monthShort.11': 'Dec',

  'category.career': 'Career', 'category.sport': 'Sport', 'category.work': 'Work', 'category.life': 'Life',

  'title.novice': 'Novice', 'title.apprentice': 'Apprentice', 'title.builder': 'Builder',
  'title.engineer': 'Engineer', 'title.architect': 'Architect', 'title.researcher': 'Researcher',
  'title.polymath': 'Polymath',
} as const;

export type TranslationKey = keyof typeof en;

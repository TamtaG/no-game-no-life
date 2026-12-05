import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useFeedback } from '../components/feedback-context';
import { useI18n } from '../i18n/i18n';
import { api } from './client';
import type { Me, Week, XpResult } from './types';

export const keys = {
  me: ['me'] as const,
  week: (monday: string) => ['week', monday] as const,
};

export const useMe = () => useQuery({ queryKey: keys.me, queryFn: api.me });
export const useWeek = (monday: string) => useQuery({ queryKey: keys.week(monday), queryFn: () => api.week(monday) });

/**
 * One recipe for every action that changes XP (tick, quest, attempt):
 * 1. update the screen at once (optimistic): the week and the XP bar
 * 2. call the API
 * 3. take the server's numbers as the truth; celebrate if it says leveledUp
 * 4. on error, put everything back and say so
 */
function useXpAction<V>(options: {
  monday: string;
  request: (vars: V) => Promise<XpResult>;
  /** How the week should look right away. */
  optimisticWeek?: (week: Week, vars: V) => Week;
  /** XP to show right away (the server corrects it). */
  optimisticXp?: (vars: V) => number;
}) {
  const queryClient = useQueryClient();
  const { celebrate, toast } = useFeedback();
  const { t } = useI18n();
  const weekKey = keys.week(options.monday);

  return useMutation({
    mutationFn: options.request,
    onMutate: async (vars: V) => {
      await Promise.all([queryClient.cancelQueries({ queryKey: weekKey }), queryClient.cancelQueries({ queryKey: keys.me })]);
      const previousWeek = queryClient.getQueryData<Week>(weekKey);
      const previousMe = queryClient.getQueryData<Me>(keys.me);

      if (previousWeek && options.optimisticWeek) {
        queryClient.setQueryData<Week>(weekKey, options.optimisticWeek(previousWeek, vars));
      }
      const delta = options.optimisticXp?.(vars) ?? 0;
      if (previousMe && delta !== 0) {
        queryClient.setQueryData<Me>(keys.me, {
          ...previousMe,
          totalXp: Math.max(0, previousMe.totalXp + delta),
          xpIntoLevel: Math.min(Math.max(0, previousMe.xpIntoLevel + delta), previousMe.xpForNextLevel),
        });
      }
      return { previousWeek, previousMe };
    },
    onError: (_error, _vars, context) => {
      if (context?.previousWeek) queryClient.setQueryData(weekKey, context.previousWeek);
      if (context?.previousMe) queryClient.setQueryData(keys.me, context.previousMe);
      toast(t('app.saveError'));
    },
    onSuccess: (result) => {
      queryClient.setQueryData<Me>(keys.me, (me) =>
        me
          ? {
              ...me,
              totalXp: result.totalXp,
              level: result.level,
              title: result.title,
              xpIntoLevel: result.xpIntoLevel,
              xpForNextLevel: result.xpForNextLevel,
            }
          : me,
      );
      if (result.leveledUp) celebrate(result.level, result.title);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: weekKey }),
  });
}

const setBlockDone = (week: Week, id: string, done: boolean): Week => ({
  ...week,
  blocks: week.blocks.map((b) => (b.id === id ? { ...b, done } : b)),
});

export function useToggleBlock(monday: string) {
  return useXpAction<{ id: string; done: boolean; xp: number }>({
    monday,
    request: ({ id, done }) => (done ? api.tickBlock(id) : api.untickBlock(id)),
    optimisticWeek: (week, { id, done }) => setBlockDone(week, id, done),
    optimisticXp: ({ done, xp }) => (done ? xp : -xp),
  });
}

export function useToggleQuest(monday: string) {
  return useXpAction<{ id: string; done: boolean; xp: number }>({
    monday,
    request: ({ id, done }) => (done ? api.completeQuest(id) : api.uncompleteQuest(id)),
    optimisticWeek: (week, { id, done }) => ({
      ...week,
      quests: week.quests.map((q) => (q.id === id ? { ...q, done } : q)),
    }),
    optimisticXp: ({ done, xp }) => (done ? xp : -xp),
  });
}

export function useAddAttempt(monday: string) {
  return useXpAction<{ note: string }>({
    monday,
    request: async ({ note }) => (await api.createAttempt(monday, note)).xp,
    optimisticWeek: (week, { note }) => ({
      ...week,
      attempts: [...week.attempts, { id: `pending-${Date.now()}`, note, createdAt: new Date().toISOString() }],
    }),
    optimisticXp: () => 15, // display guess only (BRAVE_ATTEMPT_XP in the API); the server reply corrects it
  });
}

export function useRemoveAttempt(monday: string) {
  return useXpAction<{ id: string }>({
    monday,
    request: ({ id }) => api.deleteAttempt(id),
    optimisticWeek: (week, { id }) => ({ ...week, attempts: week.attempts.filter((a) => a.id !== id) }),
    optimisticXp: () => -15, // display guess; the server reply corrects it
  });
}

/** Adding a quest pays nothing yet, so it's a plain request + refresh. */
export function useAddQuest(monday: string) {
  const queryClient = useQueryClient();
  const { toast } = useFeedback();
  const { t } = useI18n();
  return useMutation({
    mutationFn: (input: { title: string; xpReward: number }) => api.createQuest(monday, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.week(monday) }),
    onError: () => toast(t('app.saveError')),
  });
}

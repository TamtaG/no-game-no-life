import type { Me, Quest, Week, WeekAttempt, XpResult } from './types';

const BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3100';

/** An API error with the HTTP status and the server's message. */
export class ApiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'network');
  }
  if (!res.ok) {
    const data = (await res.json().catch(() => null)) as { message?: string | string[] } | null;
    const message = Array.isArray(data?.message) ? data.message.join(', ') : (data?.message ?? res.statusText);
    throw new ApiError(res.status, message);
  }
  return (await res.json()) as T;
}

/** Every endpoint the web app uses, in one place. */
export const api = {
  me: () => call<Me>('GET', '/me'),
  week: (monday: string) => call<Week>('GET', `/weeks/${monday}`),

  tickBlock: (id: string) => call<XpResult>('POST', `/blocks/${id}/complete`),
  untickBlock: (id: string) => call<XpResult>('DELETE', `/blocks/${id}/complete`),

  createQuest: (monday: string, input: { title: string; xpReward: number }) =>
    call<Quest>('POST', `/weeks/${monday}/quests`, input),
  completeQuest: (id: string) => call<XpResult>('POST', `/quests/${id}/complete`),
  uncompleteQuest: (id: string) => call<XpResult>('DELETE', `/quests/${id}/complete`),

  createAttempt: (monday: string, note: string) =>
    call<{ attempt: WeekAttempt; xp: XpResult }>('POST', '/attempts', { note, monday }),
  deleteAttempt: (id: string) => call<XpResult>('DELETE', `/attempts/${id}`),
};

import type { Block, BlockInput, Category, Me, Quest, Template, Week, WeekAttempt, XpResult } from './types';

/**
 * Where the API is. If VITE_API_URL is set, use it. Otherwise use port 3100 on
 * the same address the page was opened from: localhost:3100 on this computer,
 * 172.17.x.x:3100 when a phone on the same Wi-Fi opens the Mac's address.
 */
export const API_URL: string =
  import.meta.env.VITE_API_URL || `${window.location.protocol}//${window.location.hostname}:3100`;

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
    res = await fetch(`${API_URL}${path}`, {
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

  categories: () => call<Category[]>('GET', '/categories'),
  createBlock: (monday: string, input: BlockInput) => call<Block>('POST', `/weeks/${monday}/blocks`, input),
  updateBlock: (id: string, patch: Partial<BlockInput>) =>
    call<{ block: Block; xp: XpResult }>('PATCH', `/blocks/${id}`, patch),
  deleteBlock: (id: string) => call<XpResult>('DELETE', `/blocks/${id}`),

  template: () => call<Template>('GET', '/template'),
  saveTemplate: (blocks: BlockInput[]) => call<Template>('PUT', '/template', { blocks }),
  saveWeekAsTemplate: (monday: string) => call<Template>('POST', `/weeks/${monday}/save-as-template`),
};

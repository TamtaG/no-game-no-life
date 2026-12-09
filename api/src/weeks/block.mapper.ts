import type { Prisma } from '../generated/prisma/client.js';
import { blockXp, rateFor, type CategoryRate } from '../xp/index.js';
import type { BlockResponse } from './week.response.js';

/** A block as loaded with its category (key + color). */
export const blockWithCategory = {
  include: { category: { select: { key: true, color: true } } },
} satisfies Prisma.BlockDefaultArgs;
export type BlockWithCategory = Prisma.BlockGetPayload<typeof blockWithCategory>;

/** The one place a block becomes the JSON the web app gets (week view and edit endpoints alike). */
export function toBlockResponse(b: BlockWithCategory, rates: CategoryRate[]): BlockResponse {
  return {
    id: b.id,
    weekday: b.weekday,
    position: b.position,
    timeLabel: b.timeLabel,
    title: b.title,
    note: b.note,
    category: { key: b.category.key, color: b.category.color },
    hours: b.hours.toNumber(),
    done: b.done,
    doneAt: b.doneAt?.toISOString() ?? null,
    xp: blockXp(b.hours.toString(), rateFor(rates, b.categoryId)),
  };
}

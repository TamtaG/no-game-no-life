import { Injectable } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { blockXp, rateFor, type CategoryRate } from '../xp/index.js';
import { toIsoDate } from './monday.js';
import type { WeekResponse } from './week.response.js';

/** What we load for a week: its blocks (with category) in display order, and its quests. */
const weekInclude = {
  blocks: {
    include: { category: { select: { key: true, color: true } } },
    orderBy: [{ weekday: 'asc' }, { position: 'asc' }],
  },
  quests: { orderBy: { title: 'asc' } },
  attempts: { orderBy: { createdAt: 'asc' }, select: { id: true, note: true, createdAt: true } },
} satisfies Prisma.WeekInclude;

type WeekWithItems = Prisma.WeekGetPayload<{ include: typeof weekInclude }>;

@Injectable()
export class WeeksService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * The user's week starting on `monday`. The first time it's opened, it is
   * created and the user's routine template blocks are copied into it
   * (copy-on-create). After that the week lives on its own: editing the
   * template never changes it.
   */
  async getOrCreate(userId: string, monday: Date): Promise<WeekResponse> {
    const week = (await this.find(userId, monday)) ?? (await this.createFromTemplate(userId, monday));
    return this.toResponse(week, await this.ratesFor(userId));
  }

  /**
   * The id of the user's week starting on `monday`, creating it from the
   * template first if needed (same rules as opening it). Used when a quest or
   * attempt is added to a week that hasn't been opened yet.
   */
  async ensureWeekId(userId: string, monday: Date): Promise<string> {
    const existing = await this.prisma.week.findUnique({
      where: { userId_startDate: { userId, startDate: monday } },
      select: { id: true },
    });
    return existing?.id ?? (await this.createFromTemplate(userId, monday)).id;
  }

  private find(userId: string, monday: Date): Promise<WeekWithItems | null> {
    return this.prisma.week.findUnique({
      where: { userId_startDate: { userId, startDate: monday } },
      include: weekInclude,
    });
  }

  private async createFromTemplate(userId: string, monday: Date): Promise<WeekWithItems> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const week = await tx.week.create({ data: { userId, startDate: monday } });

        const templateBlocks = await tx.templateBlock.findMany({
          where: { template: { userId } },
          orderBy: [{ weekday: 'asc' }, { position: 'asc' }],
        });
        // A user without a template simply gets an empty week.
        await tx.block.createMany({
          data: templateBlocks.map((b) => ({
            weekId: week.id,
            weekday: b.weekday,
            position: b.position,
            timeLabel: b.timeLabel,
            title: b.title,
            note: b.note,
            categoryId: b.categoryId,
            hours: b.hours,
          })),
        });

        return tx.week.findUniqueOrThrow({ where: { id: week.id }, include: weekInclude });
      });
    } catch (error) {
      // Two requests opened the same new week at once and the other one won
      // (unique userId + startDate). Its week is complete, so return that one.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const existing = await this.find(userId, monday);
        if (existing) return existing;
      }
      throw error;
    }
  }

  /** The XP rates of the user's archetype (empty if they have none yet). */
  private async ratesFor(userId: string): Promise<CategoryRate[]> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { archetype: { select: { rates: { select: { categoryId: true, xpPerHour: true } } } } },
    });
    return user.archetype?.rates ?? [];
  }

  private toResponse(week: WeekWithItems, rates: CategoryRate[]): WeekResponse {
    return {
      id: week.id,
      startDate: toIsoDate(week.startDate),
      blocks: week.blocks.map((b) => ({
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
      })),
      quests: week.quests.map((q) => ({
        id: q.id,
        title: q.title,
        note: q.note,
        xpReward: q.xpReward,
        done: q.done,
        doneAt: q.doneAt?.toISOString() ?? null,
      })),
      attempts: week.attempts.map((a) => ({ id: a.id, note: a.note, createdAt: a.createdAt.toISOString() })),
    };
  }
}

import { Injectable, NotFoundException } from '@nestjs/common';
import type { Quest } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { QuestResponse } from '../weeks/week.response.js';
import { WeeksService } from '../weeks/weeks.service.js';
import { LedgerService } from '../xp/ledger.service.js';
import { xpResult, type XpResult } from '../xp/index.js';
import type { CreateQuest } from './quests.schemas.js';

@Injectable()
export class QuestsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly weeks: WeeksService,
    private readonly ledger: LedgerService,
  ) {}

  /** Adds a quest to the week starting `monday` (opening that week first if needed). */
  async create(userId: string, monday: Date, input: CreateQuest): Promise<QuestResponse> {
    const weekId = await this.weeks.ensureWeekId(userId, monday);
    const quest = await this.prisma.quest.create({
      data: { weekId, title: input.title, note: input.note ?? null, xpReward: input.xpReward },
    });
    return toQuestResponse(quest);
  }

  /** Completes a quest and pays its xpReward, once, in one transaction. */
  async complete(userId: string, questId: string): Promise<XpResult> {
    await this.assertOwned(userId, questId);

    const { before, after } = await this.prisma.$transaction(async (tx) => {
      // First statement locks the quest row, so racing requests take turns.
      const quest = await tx.quest.update({
        where: { id: questId },
        data: { done: true },
        select: { doneAt: true, xpReward: true },
      });
      if (!quest.doneAt) await tx.quest.update({ where: { id: questId }, data: { doneAt: new Date() } });

      return this.ledger.award(tx, { userId, sourceType: 'QUEST', sourceId: questId }, quest.xpReward);
    });
    return xpResult(before, after);
  }

  /** Un-completes a quest and takes back exactly what it paid. */
  async uncomplete(userId: string, questId: string): Promise<XpResult> {
    await this.assertOwned(userId, questId);

    const { before, after } = await this.prisma.$transaction(async (tx) => {
      await tx.quest.update({ where: { id: questId }, data: { done: false, doneAt: null } });
      return this.ledger.revoke(tx, { userId, sourceType: 'QUEST', sourceId: questId });
    });
    return xpResult(before, after);
  }

  /** 404 unless the quest is in one of this user's weeks (same answer as a missing quest). */
  private async assertOwned(userId: string, questId: string): Promise<void> {
    const quest = await this.prisma.quest.findFirst({ where: { id: questId, week: { userId } }, select: { id: true } });
    if (!quest) throw new NotFoundException('Quest not found');
  }
}

export function toQuestResponse(q: Quest): QuestResponse {
  return {
    id: q.id,
    title: q.title,
    note: q.note,
    xpReward: q.xpReward,
    done: q.done,
    doneAt: q.doneAt?.toISOString() ?? null,
  };
}

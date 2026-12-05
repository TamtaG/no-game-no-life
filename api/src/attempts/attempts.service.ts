import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { toIsoDate } from '../weeks/monday.js';
import { WeeksService } from '../weeks/weeks.service.js';
import { LedgerService } from '../xp/ledger.service.js';
import { BRAVE_ATTEMPT_XP, xpResult, type XpResult } from '../xp/index.js';

export interface AttemptResponse {
  id: string;
  note: string;
  /** The Monday of the week it counts for, "YYYY-MM-DD". */
  week: string;
  createdAt: string;
}

@Injectable()
export class AttemptsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly weeks: WeeksService,
    private readonly ledger: LedgerService,
  ) {}

  /**
   * Records a brave attempt and pays BRAVE_ATTEMPT_XP for it, in one
   * transaction: rewarded for trying, whatever the outcome.
   */
  async create(userId: string, monday: Date, note: string): Promise<{ attempt: AttemptResponse; xp: XpResult }> {
    const weekId = await this.weeks.ensureWeekId(userId, monday);

    const { attempt, before, after } = await this.prisma.$transaction(async (tx) => {
      const attempt = await tx.attempt.create({ data: { userId, weekId, note } });
      const totals = await this.ledger.award(tx, { userId, sourceType: 'ATTEMPT', sourceId: attempt.id }, BRAVE_ATTEMPT_XP);
      return { attempt, ...totals };
    });

    return {
      attempt: { id: attempt.id, note: attempt.note, week: toIsoDate(monday), createdAt: attempt.createdAt.toISOString() },
      xp: xpResult(before, after),
    };
  }

  /** Deletes an attempt and takes back the XP it paid, in one transaction. */
  async remove(userId: string, attemptId: string): Promise<XpResult> {
    const owned = await this.prisma.attempt.findFirst({ where: { id: attemptId, userId }, select: { id: true } });
    if (!owned) throw new NotFoundException('Attempt not found');

    const { before, after } = await this.prisma.$transaction(async (tx) => {
      // deleteMany (not delete): if two deletes race, the second finds nothing
      // instead of failing, and revoke() subtracts only once anyway.
      await tx.attempt.deleteMany({ where: { id: attemptId, userId } });
      return this.ledger.revoke(tx, { userId, sourceType: 'ATTEMPT', sourceId: attemptId });
    });
    return xpResult(before, after);
  }
}

import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { LedgerService } from '../xp/ledger.service.js';
import { blockXp, rateFor, xpResult, type XpResult } from '../xp/index.js';

@Injectable()
export class BlocksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
  ) {}

  /**
   * Tick a block: mark it done and pay its XP, in one transaction.
   * Ticking an already-ticked block changes nothing and pays nothing.
   * A block whose category the user's archetype doesn't pay for can still
   * be ticked; it just earns 0 XP (and writes no ledger row).
   */
  async complete(userId: string, blockId: string): Promise<XpResult> {
    await this.assertOwned(userId, blockId);

    const { before, after } = await this.prisma.$transaction(async (tx) => {
      // First statement = row lock on the block: a simultaneous tick or
      // untick of the same block waits here until this one commits.
      const block = await tx.block.update({
        where: { id: blockId },
        data: { done: true },
        select: { doneAt: true, hours: true, categoryId: true },
      });
      // Keep the original time if it was already done.
      if (!block.doneAt) {
        await tx.block.update({ where: { id: blockId }, data: { doneAt: new Date() } });
      }

      // XP is worked out here, by code, from the user's archetype rate.
      const user = await tx.user.findUniqueOrThrow({
        where: { id: userId },
        select: { archetype: { select: { rates: { select: { categoryId: true, xpPerHour: true } } } } },
      });
      const amount = blockXp(block.hours.toString(), rateFor(user.archetype?.rates, block.categoryId));

      return this.ledger.award(tx, { userId, sourceType: 'BLOCK', sourceId: blockId }, amount);
    });

    return xpResult(before, after);
  }

  /**
   * Untick a block: mark it not done and take back exactly the XP it paid
   * (the amount frozen in the ledger), in one transaction. Unticking a block
   * that isn't ticked changes nothing.
   */
  async uncomplete(userId: string, blockId: string): Promise<XpResult> {
    await this.assertOwned(userId, blockId);

    const { before, after } = await this.prisma.$transaction(async (tx) => {
      await tx.block.update({ where: { id: blockId }, data: { done: false, doneAt: null } }); // row lock, as above
      return this.ledger.revoke(tx, { userId, sourceType: 'BLOCK', sourceId: blockId });
    });

    return xpResult(before, after);
  }

  /**
   * 404 unless the block is in one of this user's weeks. Someone else's block
   * gets the same 404 as a missing one, so ids can't be probed.
   */
  private async assertOwned(userId: string, blockId: string): Promise<void> {
    const block = await this.prisma.block.findFirst({
      where: { id: blockId, week: { userId } },
      select: { id: true },
    });
    if (!block) throw new NotFoundException('Block not found');
  }
}

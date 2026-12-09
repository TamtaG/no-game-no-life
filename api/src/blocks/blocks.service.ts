import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { blockWithCategory, toBlockResponse } from '../weeks/block.mapper.js';
import type { BlockResponse } from '../weeks/week.response.js';
import { WeeksService } from '../weeks/weeks.service.js';
import { LedgerService } from '../xp/ledger.service.js';
import { blockXp, rateFor, userRates, xpResult, type XpResult } from '../xp/index.js';
import type { CreateBlock, UpdateBlock } from './blocks.schemas.js';

type Tx = Prisma.TransactionClient;

@Injectable()
export class BlocksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    private readonly weeks: WeeksService,
  ) {}

  // ---------------------------------------------------------------- ticking

  /**
   * Tick a block: mark it done and pay its XP, in one transaction.
   * Ticking an already-ticked block changes nothing and pays nothing.
   * A block whose category the user's archetype doesn't pay for can still
   * be ticked; it just earns 0 XP (and writes no ledger row).
   */
  async complete(userId: string, blockId: string): Promise<XpResult> {
    await this.assertOwned(userId, blockId);

    const { before, after } = await this.inTransaction(async (tx) => {
      await lockBlock(tx, blockId);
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
      const amount = blockXp(block.hours.toString(), rateFor(await userRates(tx, userId), block.categoryId));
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

    const { before, after } = await this.inTransaction(async (tx) => {
      await lockBlock(tx, blockId);
      await tx.block.update({ where: { id: blockId }, data: { done: false, doneAt: null } });
      return this.ledger.revoke(tx, { userId, sourceType: 'BLOCK', sourceId: blockId });
    });

    return xpResult(before, after);
  }

  // ---------------------------------------------------------------- editing

  /** Adds a block at the end of a day in the week starting `monday` (opening that week first if needed). */
  async create(userId: string, monday: Date, input: CreateBlock): Promise<BlockResponse> {
    const weekId = await this.weeks.ensureWeekId(userId, monday);

    const block = await this.prisma.$transaction(async (tx) => {
      const categoryId = await categoryIdFor(tx, input.categoryKey);
      return tx.block.create({
        data: {
          weekId,
          weekday: input.weekday,
          position: await nextPosition(tx, weekId, input.weekday),
          timeLabel: input.timeLabel,
          title: input.title,
          note: input.note || null,
          categoryId,
          hours: new Prisma.Decimal(input.hours),
        },
        ...blockWithCategory,
      });
    });

    return toBlockResponse(block, await userRates(this.prisma, userId));
  }

  /**
   * Edits a block. If it is ticked and the edit changes what it pays (hours or
   * category), the XP is adjusted in the same transaction: the old payment is
   * taken back and the new one paid, so XP always matches what the block says.
   */
  async update(userId: string, blockId: string, patch: UpdateBlock): Promise<{ block: BlockResponse; xp: XpResult }> {
    await this.assertOwned(userId, blockId);

    return this.inTransaction(async (tx) => {
      await lockBlock(tx, blockId);
      const totalBefore = await totalXp(tx, userId);
      const current = await tx.block.findUniqueOrThrow({ where: { id: blockId } });

      const data: Prisma.BlockUncheckedUpdateInput = {};
      if (patch.title !== undefined) data.title = patch.title;
      if (patch.timeLabel !== undefined) data.timeLabel = patch.timeLabel;
      if (patch.note !== undefined) data.note = patch.note || null;
      if (patch.hours !== undefined) data.hours = new Prisma.Decimal(patch.hours);
      if (patch.categoryKey !== undefined) data.categoryId = await categoryIdFor(tx, patch.categoryKey);
      if (patch.weekday !== undefined && patch.weekday !== current.weekday) {
        data.weekday = patch.weekday;
        data.position = await nextPosition(tx, current.weekId, patch.weekday); // moves to the end of the new day
      }

      const block = await tx.block.update({ where: { id: blockId }, data, ...blockWithCategory });
      const rates = await userRates(tx, userId);

      if (block.done) {
        const source = { userId, sourceType: 'BLOCK' as const, sourceId: blockId };
        const paid = await tx.xpEvent.findUnique({ where: { userId_sourceType_sourceId: source }, select: { amount: true } });
        const owed = blockXp(block.hours.toString(), rateFor(rates, block.categoryId));
        if ((paid?.amount ?? 0) !== owed) {
          await this.ledger.revoke(tx, source);
          await this.ledger.award(tx, source, owed);
        }
      }

      return { block: toBlockResponse(block, rates), xp: xpResult(totalBefore, await totalXp(tx, userId)) };
    });
  }

  /** Deletes a block. If it was ticked, its XP goes with it, in the same transaction. */
  async remove(userId: string, blockId: string): Promise<XpResult> {
    await this.assertOwned(userId, blockId);

    return this.inTransaction(async (tx) => {
      await lockBlock(tx, blockId);
      const totalBefore = await totalXp(tx, userId);
      await this.ledger.revoke(tx, { userId, sourceType: 'BLOCK', sourceId: blockId });
      await tx.block.delete({ where: { id: blockId } });
      return xpResult(totalBefore, await totalXp(tx, userId));
    });
  }

  // ---------------------------------------------------------------- helpers

  /**
   * 404 unless the block is in one of this user's weeks. Someone else's block
   * gets the same 404 as a missing one, so ids can't be probed.
   */
  private async assertOwned(userId: string, blockId: string): Promise<void> {
    const block = await this.prisma.block.findFirst({ where: { id: blockId, week: { userId } }, select: { id: true } });
    if (!block) throw new NotFoundException('Block not found');
  }

  /** Runs a transaction; a block deleted meanwhile (by another request) becomes a 404, not a 500. */
  private async inTransaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
    try {
      return await this.prisma.$transaction(fn);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        throw new NotFoundException('Block not found');
      }
      if (error instanceof BlockGoneError) throw new NotFoundException('Block not found');
      throw error;
    }
  }
}

class BlockGoneError extends Error {}

/**
 * Locks the block's row until the transaction ends, so a tick, untick, edit or
 * delete of the same block running at the same time waits its turn.
 */
async function lockBlock(tx: Tx, blockId: string): Promise<void> {
  const rows = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM blocks WHERE id = ${blockId}::uuid FOR UPDATE`;
  if (rows.length === 0) throw new BlockGoneError();
}

async function totalXp(tx: Tx, userId: string): Promise<number> {
  return (await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { totalXp: true } })).totalXp;
}

async function categoryIdFor(tx: Tx, key: string): Promise<string> {
  const category = await tx.category.findUnique({ where: { key }, select: { id: true } });
  if (!category) throw new BadRequestException(`unknown category "${key}"`);
  return category.id;
}

/** The position after the last block of that day (0 for an empty day). */
async function nextPosition(tx: Tx, weekId: string, weekday: number): Promise<number> {
  const last = await tx.block.findFirst({ where: { weekId, weekday }, orderBy: { position: 'desc' }, select: { position: true } });
  return last ? last.position + 1 : 0;
}

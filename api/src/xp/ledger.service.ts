import { Injectable } from '@nestjs/common';
import type { Prisma, XpSourceType } from '../generated/prisma/client.js';

/** Who earned it and for what: matches the unique key of xp_events. */
export interface XpSource {
  userId: string;
  sourceType: XpSourceType;
  /** The block, quest or attempt id. */
  sourceId: string;
}

/**
 * The XP ledger: the ONLY place that writes xp_events and users.totalXp.
 *
 * Both methods take the caller's transaction (`tx`), so the reward and the
 * thing being rewarded (a block marked done, a quest completed...) commit
 * together or not at all. Both are idempotent and safe when two requests
 * race: the database decides who wins, in a single statement.
 *
 * Returns the user's totalXp before and after, for building an XpResult.
 */
@Injectable()
export class LedgerService {
  /**
   * Pays `amount` XP for `source`, once. A second award for the same source
   * changes nothing. An amount of 0 writes no row (the ledger only holds
   * XP actually earned).
   */
  async award(tx: Prisma.TransactionClient, source: XpSource, amount: number): Promise<{ before: number; after: number }> {
    if (!Number.isSafeInteger(amount) || amount < 0) {
      throw new RangeError(`XP amount must be a whole number >= 0, got ${amount}`);
    }
    if (amount === 0) return this.unchanged(tx, source.userId);

    // INSERT ... ON CONFLICT DO NOTHING: of two simultaneous awards, exactly
    // one inserts (count 1); the other sees the existing row (count 0).
    const { count } = await tx.xpEvent.createMany({ data: [{ ...source, amount }], skipDuplicates: true });
    if (count === 0) return this.unchanged(tx, source.userId);

    const user = await tx.user.update({
      where: { id: source.userId },
      data: { totalXp: { increment: amount } },
      select: { totalXp: true },
    });
    return { before: user.totalXp - amount, after: user.totalXp };
  }

  /**
   * Takes back the XP paid for `source`, if any. The amount removed is the
   * one frozen in the ledger when it was earned, even if rates changed since.
   */
  async revoke(tx: Prisma.TransactionClient, source: XpSource): Promise<{ before: number; after: number }> {
    const event = await tx.xpEvent.findUnique({
      where: { userId_sourceType_sourceId: source },
      select: { id: true, amount: true },
    });
    if (!event) return this.unchanged(tx, source.userId);

    // Of two simultaneous revokes, only one actually deletes the row (count 1),
    // so only one subtracts.
    const { count } = await tx.xpEvent.deleteMany({ where: { id: event.id } });
    if (count === 0) return this.unchanged(tx, source.userId);

    const user = await tx.user.update({
      where: { id: source.userId },
      data: { totalXp: { decrement: event.amount } },
      select: { totalXp: true },
    });
    return { before: user.totalXp + event.amount, after: user.totalXp };
  }

  private async unchanged(tx: Prisma.TransactionClient, userId: string): Promise<{ before: number; after: number }> {
    const { totalXp } = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { totalXp: true } });
    return { before: totalXp, after: totalXp };
  }
}

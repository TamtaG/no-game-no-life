import type { Prisma } from '../generated/prisma/client.js';
import type { CategoryRate } from './block-xp.js';

/** Anything that can read users: the PrismaService or a transaction. */
type UserReader = Pick<Prisma.TransactionClient, 'user'>;

/**
 * The XP rates of the user's archetype (empty if they have none yet).
 * Pass a transaction to read them inside it.
 */
export async function userRates(db: UserReader, userId: string): Promise<CategoryRate[]> {
  const user = await db.user.findUniqueOrThrow({
    where: { id: userId },
    select: { archetype: { select: { rates: { select: { categoryId: true, xpPerHour: true } } } } },
  });
  return user.archetype?.rates ?? [];
}

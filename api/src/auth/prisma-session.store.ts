import { Injectable } from '@nestjs/common';
import { AuthenticationStorage, type SessionRecord, type SessionStore } from '@nestjs/authentication';
import type { Prisma, Session } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

/**
 * Sessions in PostgreSQL (table `sessions`), for @nestjs/authentication.
 * Each method follows the rule the package documents for it; the package's
 * own contract test (test/session-store.e2e-spec.ts) checks them, races included.
 */
@Injectable()
export class PrismaSessionStore implements SessionStore {
  constructor(
    private readonly prisma: PrismaService,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ sessions: this });
  }

  async getSession(id: string): Promise<SessionRecord | undefined> {
    const row = await this.prisma.session.findUnique({ where: { id } });
    return row ? toRecord(row) : undefined;
  }

  async createSession(record: SessionRecord): Promise<void> {
    await this.prisma.session.create({
      data: {
        id: record.id,
        userId: record.userId,
        createdAt: record.createdAt,
        expiresAt: record.expiresAt,
        lastActiveAt: record.lastActiveAt,
        mfa: record.mfa ?? null,
        metadata: (record.metadata ?? undefined) as Prisma.InputJsonValue | undefined,
      },
    });
    // Keep the table bounded: drop sessions past their absolute expiry.
    await this.prisma.session.deleteMany({ where: { expiresAt: { lte: record.lastActiveAt } } });
  }

  /** One conditional write: only if the session still exists, and only forward. */
  async touchSession(id: string, lastActiveAt: Date): Promise<void> {
    await this.prisma.session.updateMany({ where: { id, lastActiveAt: { lt: lastActiveAt } }, data: { lastActiveAt } });
  }

  /** One statement; true only for the call that actually deleted it. */
  async deleteSession(id: string): Promise<boolean> {
    const { count } = await this.prisma.session.deleteMany({ where: { id } });
    return count > 0;
  }

  async listUserSessions(userId: string): Promise<SessionRecord[]> {
    const rows = await this.prisma.session.findMany({ where: { userId } });
    return rows.map(toRecord);
  }

  async deleteUserSessions(userId: string): Promise<void> {
    await this.prisma.session.deleteMany({ where: { userId } });
  }
}

/** Optional fields come back absent (undefined), never null, as the contract asks. */
function toRecord(row: Session): SessionRecord {
  const record: SessionRecord = {
    id: row.id,
    userId: row.userId,
    createdAt: row.createdAt,
    expiresAt: row.expiresAt,
    lastActiveAt: row.lastActiveAt,
  };
  if (row.mfa === 'pending' || row.mfa === 'verified') record.mfa = row.mfa;
  if (row.metadata !== null && typeof row.metadata === 'object' && !Array.isArray(row.metadata)) {
    record.metadata = row.metadata as Record<string, unknown>;
  }
  return record;
}

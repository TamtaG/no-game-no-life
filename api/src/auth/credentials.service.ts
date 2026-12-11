import { createHash, timingSafeEqual } from 'node:crypto';
import { ConflictException, ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { Register } from './auth.schemas.js';

/** New accounts get this archetype until the archetype test exists (M5). */
const DEFAULT_ARCHETYPE = 'builder';

@Injectable()
export class CredentialsService {
  private readonly logger = new Logger(CredentialsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordHasher: PasswordHasher,
  ) {}

  /**
   * Creates an account. Needs the invite code from SIGNUP_INVITE_CODE; with
   * no code configured, sign-up is closed. New users start with the default
   * archetype and an empty normal week. Returns the new user's id.
   */
  async register(input: Register): Promise<string> {
    const expected = process.env.SIGNUP_INVITE_CODE?.trim();
    if (!expected) throw new ForbiddenException('Sign-up is closed');
    if (!sameSecret(input.inviteCode, expected)) throw new ForbiddenException('Invalid invite code');

    const passwordHash = await this.passwordHasher.hash(input.password);
    const archetype = await this.prisma.archetype.findUnique({ where: { key: DEFAULT_ARCHETYPE }, select: { id: true } });
    if (!archetype) this.logger.warn(`Archetype "${DEFAULT_ARCHETYPE}" not found (run db:seed): new users earn no XP`);

    try {
      const user = await this.prisma.user.create({
        data: {
          email: input.email,
          name: input.name,
          passwordHash,
          locale: input.locale,
          archetypeId: archetype?.id ?? null,
          routineTemplate: { create: { name: 'My normal week' } },
        },
        select: { id: true },
      });
      return user.id;
    } catch (error) {
      // Insert-and-catch (not look-up-then-insert), so two sign-ups with one email can't both win.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('An account with this email already exists');
      }
      throw error;
    }
  }

  /**
   * The user's id, or null for a wrong email OR a wrong password: the same
   * answer, and the same time, either way (an unknown email is checked
   * against a dummy hash), so nobody can probe which emails have accounts.
   */
  async verify(email: string, password: string): Promise<string | null> {
    const found = await this.prisma.user.findUnique({ where: { email }, select: { id: true, passwordHash: true } });
    const valid = await this.passwordHasher.verify(password, found?.passwordHash);
    if (!valid || !found) return null;
    if (this.passwordHasher.needsRehash(found.passwordHash)) {
      await this.prisma.user.update({ where: { id: found.id }, data: { passwordHash: await this.passwordHasher.hash(password) } });
    }
    return found.id;
  }
}

/** Compares two secrets in constant time (hashing first makes the lengths equal). */
function sameSecret(a: string, b: string): boolean {
  const hash = (s: string) => createHash('sha256').update(s).digest();
  return timingSafeEqual(hash(a), hash(b));
}

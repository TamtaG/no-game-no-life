import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

/**
 * TEMPORARY (until auth in M2): "the logged-in user" is always the seeded
 * demo user. Every endpoint asks this service for the user id, so when real
 * sign-in arrives only this file changes; the endpoints stay the same.
 *
 * Never deploy this: anyone could act as the demo user.
 */
@Injectable()
export class CurrentUserService {
  private cachedId: string | undefined;

  constructor(private readonly prisma: PrismaService) {}

  async id(): Promise<string> {
    if (this.cachedId) return this.cachedId;

    const email = process.env.DEMO_USER_EMAIL ?? 'demo@ngnl.local';
    const user = await this.prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (!user) {
      throw new ServiceUnavailableException(`Demo user ${email} not found. Run \`npm run db:seed\` in api/.`);
    }
    this.cachedId = user.id;
    return user.id;
  }
}

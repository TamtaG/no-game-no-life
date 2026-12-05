import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { levelInfo, type Title } from '../xp/index.js';

export interface MeResponse {
  name: string;
  email: string;
  locale: 'ka' | 'en';
  /** The archetype key (e.g. "builder"), or null before the archetype test. */
  archetype: string | null;
  totalXp: number;
  level: number;
  title: Title;
  xpIntoLevel: number;
  xpForNextLevel: number;
}

@Injectable()
export class MeService {
  constructor(private readonly prisma: PrismaService) {}

  /** The user's profile plus their level, derived from totalXp (never stored). */
  async get(userId: string): Promise<MeResponse> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { name: true, email: true, locale: true, totalXp: true, archetype: { select: { key: true } } },
    });
    return {
      name: user.name,
      email: user.email,
      locale: user.locale,
      archetype: user.archetype?.key ?? null,
      totalXp: user.totalXp,
      ...levelInfo(user.totalXp),
    };
  }
}

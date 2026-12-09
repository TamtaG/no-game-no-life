import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { blockXp, rateFor, userRates } from '../xp/index.js';
import type { PutTemplate } from './template.schemas.js';

export interface TemplateBlockResponse {
  id: string;
  weekday: number;
  position: number;
  timeLabel: string;
  title: string;
  note: string | null;
  category: { key: string; color: string };
  hours: number;
  /** What this block will pay when ticked in a week, for the user's archetype. */
  xp: number;
}

export interface TemplateResponse {
  name: string;
  blocks: TemplateBlockResponse[];
}

const DEFAULT_NAME = 'My normal week';

/**
 * The user's normal week (routine template). New weeks are copied from it the
 * first time they're opened. Changing it never changes weeks that already exist.
 */
@Injectable()
export class TemplateService {
  constructor(private readonly prisma: PrismaService) {}

  async get(userId: string): Promise<TemplateResponse> {
    const template = await this.prisma.routineTemplate.findUnique({
      where: { userId },
      include: {
        blocks: {
          include: { category: { select: { key: true, color: true } } },
          orderBy: [{ weekday: 'asc' }, { position: 'asc' }],
        },
      },
    });
    const rates = await userRates(this.prisma, userId);
    return {
      name: template?.name ?? DEFAULT_NAME,
      blocks: (template?.blocks ?? []).map((b) => ({
        id: b.id,
        weekday: b.weekday,
        position: b.position,
        timeLabel: b.timeLabel,
        title: b.title,
        note: b.note,
        category: { key: b.category.key, color: b.category.color },
        hours: b.hours.toNumber(),
        xp: blockXp(b.hours.toString(), rateFor(rates, b.categoryId)),
      })),
    };
  }

  /** Replaces the whole normal week, in one transaction. */
  async replace(userId: string, input: PutTemplate): Promise<TemplateResponse> {
    await this.prisma.$transaction(async (tx) => {
      const categories = await tx.category.findMany({ select: { id: true, key: true } });
      const idByKey = new Map(categories.map((c) => [c.key, c.id]));
      const unknown = input.blocks.find((b) => !idByKey.has(b.categoryKey));
      if (unknown) throw new BadRequestException(`unknown category "${unknown.categoryKey}"`);

      const template = await tx.routineTemplate.upsert({
        where: { userId },
        update: {},
        create: { userId, name: DEFAULT_NAME },
      });
      await tx.templateBlock.deleteMany({ where: { templateId: template.id } });

      const nextPosition = new Map<number, number>();
      await tx.templateBlock.createMany({
        data: input.blocks.map((b) => {
          const position = nextPosition.get(b.weekday) ?? 0;
          nextPosition.set(b.weekday, position + 1);
          return {
            templateId: template.id,
            weekday: b.weekday,
            position,
            timeLabel: b.timeLabel,
            title: b.title,
            note: b.note || null,
            categoryId: idByKey.get(b.categoryKey)!,
            hours: new Prisma.Decimal(b.hours),
          };
        }),
      });
    });
    return this.get(userId);
  }

  /** Makes an existing week the normal week: its blocks (not ticks, quests or attempts) become the template. */
  async saveFromWeek(userId: string, monday: Date): Promise<TemplateResponse> {
    const week = await this.prisma.week.findUnique({
      where: { userId_startDate: { userId, startDate: monday } },
      include: {
        blocks: { include: { category: { select: { key: true } } }, orderBy: [{ weekday: 'asc' }, { position: 'asc' }] },
      },
    });
    if (!week) throw new NotFoundException('That week has not been opened yet');

    return this.replace(userId, {
      blocks: week.blocks.map((b) => ({
        weekday: b.weekday,
        title: b.title,
        timeLabel: b.timeLabel,
        note: b.note,
        categoryKey: b.category.key,
        hours: b.hours.toNumber(),
      })),
    });
  }
}

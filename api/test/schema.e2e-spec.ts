import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import { Prisma, PrismaClient } from '../src/generated/prisma/client.js';

/**
 * Proves the database itself enforces the core rules from CLAUDE.md,
 * independent of any service code. Needs the Docker database running
 * with migrations applied (npm run prisma:migrate).
 *
 * Each test run creates its own throwaway user and deletes it at the end;
 * the delete cascades to everything that user owns.
 */
describe('database schema rules', () => {
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
  });

  const MONDAY = new Date('2026-11-30'); // a Monday
  const TUESDAY = new Date('2026-12-01');

  let userId: string;
  let weekId: string;
  let careerId: string;
  let sportId: string;
  /** A throwaway sport-first archetype, so tests never touch the seeded ones. */
  let athleteId: string;

  beforeAll(async () => {
    const category = (key: string, color: string) =>
      prisma.category.upsert({ where: { key }, update: {}, create: { key, color } });
    careerId = (await category('career', '#7C3AED')).id;
    sportId = (await category('sport', '#10B981')).id;

    const athlete = await prisma.archetype.create({
      data: { key: `test-athlete-${randomUUID()}`, rates: { create: [{ categoryId: sportId, xpPerHour: 40 }] } },
    });
    athleteId = athlete.id;

    const user = await prisma.user.create({
      data: {
        email: `schema-test-${randomUUID()}@ngnl.local`,
        passwordHash: '!',
        name: 'Schema Test',
        archetypeId: athleteId,
      },
    });
    userId = user.id;

    const week = await prisma.week.create({ data: { userId, startDate: MONDAY } });
    weekId = week.id;
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { id: userId } });
    await prisma.archetype.deleteMany({ where: { id: athleteId } });
    await prisma.$disconnect();
  });

  describe('archetype XP rates', () => {
    it("pays by the user's archetype: a sport-first user earns for sport, not career", async () => {
      const user = await prisma.user.findUniqueOrThrow({
        where: { id: userId },
        include: { archetype: { include: { rates: true } } },
      });
      const rateFor = (categoryId: string) =>
        user.archetype?.rates.find((r) => r.categoryId === categoryId)?.xpPerHour ?? 0;

      expect(rateFor(sportId)).toBe(40);
      expect(rateFor(careerId)).toBe(0); // no row = pays nothing
    });

    it('allows only one rate per (archetype, category)', async () => {
      await expect(
        prisma.archetypeCategoryXp.create({ data: { archetypeId: athleteId, categoryId: sportId, xpPerHour: 10 } }),
      ).rejects.toMatchObject({ code: 'P2002' });
    });

    it('stores "pays nothing" as a missing row, never as 0 or less', async () => {
      for (const xpPerHour of [0, -10]) {
        await expect(
          prisma.archetypeCategoryXp.create({ data: { archetypeId: athleteId, categoryId: careerId, xpPerHour } }),
        ).rejects.toThrow(/archetype_category_xp_xp_per_hour_check/);
      }
    });

    it('refuses to delete an archetype that users still have', async () => {
      await expect(prisma.archetype.delete({ where: { id: athleteId } })).rejects.toMatchObject({ code: 'P2003' });
    });

    it('lets a user switch archetype (retaking the test)', async () => {
      const other = await prisma.archetype.create({
        data: { key: `test-builder-${randomUUID()}`, rates: { create: [{ categoryId: careerId, xpPerHour: 40 }] } },
      });
      await prisma.user.update({ where: { id: userId }, data: { archetypeId: other.id } });
      await prisma.user.update({ where: { id: userId }, data: { archetypeId: athleteId } });

      // Unused now, so it can be deleted, and its rates go with it.
      await prisma.archetype.delete({ where: { id: other.id } });
      expect(await prisma.archetypeCategoryXp.count({ where: { archetypeId: other.id } })).toBe(0);
    });
  });

  const blockData = (overrides: Partial<Prisma.BlockUncheckedCreateInput> = {}) => ({
    weekId,
    weekday: 0,
    position: 0,
    timeLabel: '18:00',
    title: 'Study',
    categoryId: careerId,
    hours: new Prisma.Decimal('2'),
    ...overrides,
  });

  describe('XP ledger', () => {
    it('pays a source only once: a second (user, type, source) row is rejected', async () => {
      const sourceId = randomUUID();
      await prisma.xpEvent.create({ data: { userId, sourceType: 'BLOCK', sourceId, amount: 80 } });

      await expect(
        prisma.xpEvent.create({ data: { userId, sourceType: 'BLOCK', sourceId, amount: 80 } }),
      ).rejects.toMatchObject({ code: 'P2002' });
    });

    it('allows the same sourceId under a different sourceType', async () => {
      const sourceId = randomUUID();
      await prisma.xpEvent.create({ data: { userId, sourceType: 'BLOCK', sourceId, amount: 40 } });
      await expect(
        prisma.xpEvent.create({ data: { userId, sourceType: 'QUEST', sourceId, amount: 100 } }),
      ).resolves.toBeDefined();
    });

    it('never stores zero or negative XP (no punishment)', async () => {
      for (const amount of [0, -15]) {
        await expect(
          prisma.xpEvent.create({ data: { userId, sourceType: 'ATTEMPT', sourceId: randomUUID(), amount } }),
        ).rejects.toThrow(/xp_events_amount_check/);
      }
    });

    it('never lets totalXp go below zero', async () => {
      await expect(prisma.user.update({ where: { id: userId }, data: { totalXp: -1 } })).rejects.toThrow(
        /users_total_xp_check/,
      );
    });
  });

  describe('weeks', () => {
    it('allows only one week per user per Monday', async () => {
      await expect(prisma.week.create({ data: { userId, startDate: MONDAY } })).rejects.toMatchObject({
        code: 'P2002',
      });
    });

    it('rejects a week that does not start on a Monday', async () => {
      await expect(prisma.week.create({ data: { userId, startDate: TUESDAY } })).rejects.toThrow(
        /weeks_start_date_is_monday_check/,
      );
    });
  });

  describe('blocks', () => {
    it('accepts a valid block and keeps decimal hours exact', async () => {
      const block = await prisma.block.create({ data: blockData({ hours: new Prisma.Decimal('1.5') }) });
      expect(block.hours.toString()).toBe('1.5');
      expect(block.done).toBe(false);
    });

    it('rejects a weekday outside 0..6', async () => {
      await expect(prisma.block.create({ data: blockData({ weekday: 7 }) })).rejects.toThrow(/blocks_weekday_check/);
      await expect(prisma.block.create({ data: blockData({ weekday: -1 }) })).rejects.toThrow(/blocks_weekday_check/);
    });

    it('rejects hours that are zero, negative or over 24', async () => {
      for (const hours of ['0', '-1', '24.5']) {
        await expect(
          prisma.block.create({ data: blockData({ hours: new Prisma.Decimal(hours) }) }),
        ).rejects.toThrow(/blocks_hours_check/);
      }
    });
  });

  it('deleting a user removes their weeks, blocks and XP events (cascade)', async () => {
    const other = await prisma.user.create({
      data: { email: `cascade-${randomUUID()}@ngnl.local`, passwordHash: '!', name: 'Cascade' },
    });
    const week = await prisma.week.create({ data: { userId: other.id, startDate: MONDAY } });
    const block = await prisma.block.create({ data: blockData({ weekId: week.id }) });
    await prisma.xpEvent.create({ data: { userId: other.id, sourceType: 'BLOCK', sourceId: block.id, amount: 80 } });

    await prisma.user.delete({ where: { id: other.id } });

    expect(await prisma.week.count({ where: { userId: other.id } })).toBe(0);
    expect(await prisma.block.count({ where: { id: block.id } })).toBe(0);
    expect(await prisma.xpEvent.count({ where: { userId: other.id } })).toBe(0);
  });
});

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

  beforeAll(async () => {
    const career = await prisma.category.upsert({
      where: { key: 'career' },
      update: {},
      create: { key: 'career', xpPerHour: 40, color: '#7C3AED' },
    });
    careerId = career.id;

    const user = await prisma.user.create({
      data: { email: `schema-test-${randomUUID()}@ngnl.local`, passwordHash: '!', name: 'Schema Test' },
    });
    userId = user.id;

    const week = await prisma.week.create({ data: { userId, startDate: MONDAY } });
    weekId = week.id;
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { id: userId } });
    await prisma.$disconnect();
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

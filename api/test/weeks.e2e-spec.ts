import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { CurrentUserService } from '../src/current-user/current-user.service.js';
import { Prisma } from '../src/generated/prisma/client.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import type { WeekResponse } from '../src/weeks/week.response.js';

/**
 * GET /weeks/:monday against the real database.
 * Uses throwaway users (never the demo user) and deletes them at the end;
 * deleting a user cascades to their weeks, blocks and template.
 */
describe('GET /weeks/:monday (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  /** Who "is logged in" for the next request. Auth arrives in M2. */
  let actingUserId = '';
  const createdUserIds: string[] = [];
  let archetypeId = '';
  let careerId = '';
  let sportId = '';

  // Mondays far in the future, so they can't clash with real data.
  const MONDAY = '2099-11-30';
  const NEXT_MONDAY = '2099-12-07';

  async function createUser(withTemplate: boolean): Promise<string> {
    const user = await prisma.user.create({
      data: { email: `weeks-test-${randomUUID()}@ngnl.local`, passwordHash: '!', name: 'Weeks Test', archetypeId },
    });
    createdUserIds.push(user.id);
    if (withTemplate) {
      await prisma.routineTemplate.create({
        data: {
          userId: user.id,
          name: 'Test week',
          blocks: {
            create: [
              // Deliberately out of order: the API must sort by weekday, then position.
              { weekday: 2, position: 0, timeLabel: '18:00', title: 'Study', categoryId: careerId, hours: new Prisma.Decimal('0.29') },
              { weekday: 0, position: 1, timeLabel: '18:00', title: 'Deep work', categoryId: careerId, hours: new Prisma.Decimal('2') },
              { weekday: 0, position: 0, timeLabel: '07:00', title: 'Run', categoryId: sportId, hours: new Prisma.Decimal('1') },
            ],
          },
        },
      });
    }
    return user.id;
  }

  const getWeek = (monday: string) => request(app.getHttpServer()).get(`/weeks/${monday}`);

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(CurrentUserService)
      .useValue({ id: () => Promise.resolve(actingUserId) })
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);

    const category = (key: string, color: string) =>
      prisma.category.upsert({ where: { key }, update: {}, create: { key, color } });
    careerId = (await category('career', '#7C3AED')).id;
    sportId = (await category('sport', '#10B981')).id;

    // A builder-like archetype: career pays 40/h, sport pays nothing.
    archetypeId = (
      await prisma.archetype.create({
        data: { key: `test-builder-${randomUUID()}`, rates: { create: [{ categoryId: careerId, xpPerHour: 40 }] } },
      })
    ).id;

    actingUserId = await createUser(true);
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    await prisma.archetype.deleteMany({ where: { id: archetypeId } });
    await app.close();
  });

  describe('validation', () => {
    it.each([
      ['2099-12-01', /not a Monday/], // a Tuesday
      ['2099-02-30', /YYYY-MM-DD/], // no such date
      ['next-week', /YYYY-MM-DD/],
    ])('rejects %s with 400', async (monday, message) => {
      const res = await getWeek(monday).expect(400);
      expect(JSON.stringify(res.body)).toMatch(message);
    });
  });

  describe('copy-on-create', () => {
    let first: WeekResponse;

    it('creates the week on first open, with the template blocks copied in order', async () => {
      first = (await getWeek(MONDAY).expect(200)).body as WeekResponse;

      expect(first.startDate).toBe(MONDAY);
      expect(first.quests).toEqual([]);
      expect(first.blocks.map((b) => [b.weekday, b.position, b.title])).toEqual([
        [0, 0, 'Run'],
        [0, 1, 'Deep work'],
        [2, 0, 'Study'],
      ]);
      expect(first.blocks.every((b) => b.done === false && b.doneAt === null)).toBe(true);
    });

    it("shows what each block pays for this user's archetype", () => {
      const xpByTitle = Object.fromEntries(first.blocks.map((b) => [b.title, b.xp]));
      // sport pays 0 for this archetype; 2 h × 40 = 80; 0.29 h × 40 = 11.6 → 12
      expect(xpByTitle).toEqual({ Run: 0, 'Deep work': 80, Study: 12 });
    });

    it('returns the same week on the second open, without copying again', async () => {
      const again = (await getWeek(MONDAY).expect(200)).body as WeekResponse;
      expect(again.id).toBe(first.id);
      expect(again.blocks).toHaveLength(3);
      expect(await prisma.block.count({ where: { weekId: first.id } })).toBe(3);
    });

    it('never changes an existing week when the template is edited', async () => {
      const template = await prisma.routineTemplate.findUniqueOrThrow({ where: { userId: actingUserId } });
      await prisma.templateBlock.updateMany({ where: { templateId: template.id }, data: { title: 'Changed' } });
      await prisma.templateBlock.create({
        data: { templateId: template.id, weekday: 4, position: 0, timeLabel: '10:00', title: 'New', categoryId: careerId, hours: new Prisma.Decimal('1') },
      });

      const existing = (await getWeek(MONDAY).expect(200)).body as WeekResponse;
      expect(existing.blocks.map((b) => b.title)).toEqual(['Run', 'Deep work', 'Study']);

      // ...but a week opened for the first time after the edit gets the new template.
      const next = (await getWeek(NEXT_MONDAY).expect(200)).body as WeekResponse;
      expect(next.blocks.map((b) => b.title)).toEqual(['Changed', 'Changed', 'Changed', 'New']);
    });
  });

  it('creates exactly one week when the same new week is opened many times at once', async () => {
    actingUserId = await createUser(true);
    const monday = '2099-06-01';

    const responses = await Promise.all(Array.from({ length: 6 }, () => getWeek(monday)));

    expect(responses.map((r) => r.status)).toEqual([200, 200, 200, 200, 200, 200]);
    expect(new Set(responses.map((r) => (r.body as WeekResponse).id)).size).toBe(1);
    expect(await prisma.week.count({ where: { userId: actingUserId } })).toBe(1);
    expect(await prisma.block.count({ where: { week: { userId: actingUserId } } })).toBe(3);
  });

  it('gives each user their own week for the same Monday', async () => {
    const alice = await createUser(true);
    const bob = await createUser(false);

    actingUserId = alice;
    const aliceWeek = (await getWeek(MONDAY).expect(200)).body as WeekResponse;
    actingUserId = bob;
    const bobWeek = (await getWeek(MONDAY).expect(200)).body as WeekResponse;

    expect(bobWeek.id).not.toBe(aliceWeek.id);
    expect(aliceWeek.blocks).toHaveLength(3);
    expect(bobWeek.blocks).toEqual([]); // no template → an empty week, not someone else's
  });
});

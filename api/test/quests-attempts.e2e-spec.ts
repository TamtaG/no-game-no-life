import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import type { AttemptResponse } from '../src/attempts/attempts.service.js';
import { CurrentUserService } from '../src/current-user/current-user.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { mondayOf, toIsoDate } from '../src/weeks/monday.js';
import type { QuestResponse, WeekResponse } from '../src/weeks/week.response.js';
import type { XpResult } from '../src/xp/index.js';

/**
 * Quests and brave attempts against the real database. Same ledger rules as
 * blocks: pay once, take back exactly what was paid, totalXp = ledger sum.
 * Every test runs as a fresh throwaway user, deleted at the end.
 */
describe('quests and brave attempts (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let actingUserId = '';
  const createdUserIds: string[] = [];

  const MONDAY = '2099-11-30';
  const http = () => request(app.getHttpServer());
  const createQuest = (body: object, monday = MONDAY) => http().post(`/weeks/${monday}/quests`).send(body);
  const completeQuest = (id: string) => http().post(`/quests/${id}/complete`);
  const uncompleteQuest = (id: string) => http().delete(`/quests/${id}/complete`);
  const createAttempt = (body: object) => http().post('/attempts').send(body);
  const deleteAttempt = (id: string) => http().delete(`/attempts/${id}`);

  async function freshUser(): Promise<string> {
    const user = await prisma.user.create({
      data: { email: `qa-test-${randomUUID()}@ngnl.local`, passwordHash: '!', name: 'Quest Test' },
    });
    createdUserIds.push(user.id);
    actingUserId = user.id;
    return user.id;
  }

  async function expectTotalMatchesLedger(userId = actingUserId): Promise<number> {
    const [{ totalXp }, sum] = await Promise.all([
      prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { totalXp: true } }),
      prisma.xpEvent.aggregate({ where: { userId }, _sum: { amount: true } }),
    ]);
    expect(totalXp).toBe(sum._sum.amount ?? 0);
    return totalXp;
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(CurrentUserService)
      .useValue({ id: () => Promise.resolve(actingUserId) })
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    await app.close();
  });

  describe('quests', () => {
    it('creates a quest (201), opening the week first if needed', async () => {
      await freshUser();
      const quest = (await createQuest({ title: '  Apply to 3 jobs ', xpReward: 100 }).expect(201)).body as QuestResponse;

      expect(quest).toMatchObject({ title: 'Apply to 3 jobs', note: null, xpReward: 100, done: false, doneAt: null });
      const week = (await http().get(`/weeks/${MONDAY}`).expect(200)).body as WeekResponse;
      expect(week.quests.map((q) => q.id)).toEqual([quest.id]);
      expect(await prisma.week.count({ where: { userId: actingUserId } })).toBe(1);
    });

    it.each([
      [{ xpReward: 100 }, /title/],
      [{ title: '   ', xpReward: 100 }, /title is required/],
      [{ title: 'Q', xpReward: 0 }, /at least 1/],
      [{ title: 'Q', xpReward: 501 }, /at most 500/],
      [{ title: 'Q', xpReward: 12.5 }, /whole number/],
      [{ title: 'Q', xpReward: '100' }, /number/],
      [{ title: 'Q', xpReward: 100, done: true }, /done/], // unknown fields are refused
    ])('rejects %j with 400', async (body, message) => {
      await freshUser();
      const res = await createQuest(body).expect(400);
      expect(JSON.stringify(res.body)).toMatch(message);
    });

    it('rejects a quest for a day that is not a Monday', async () => {
      await freshUser();
      await createQuest({ title: 'Q', xpReward: 10 }, '2099-12-01').expect(400);
    });

    it('completing pays xpReward once; un-completing takes it back; again pays once', async () => {
      await freshUser();
      const quest = (await createQuest({ title: 'Ship the API', xpReward: 300 }).expect(201)).body as QuestResponse;

      expect((await completeQuest(quest.id).expect(200)).body).toMatchObject({
        xpGained: 300,
        totalXp: 300,
        level: 2,
        leveledUp: true,
      });
      expect(((await completeQuest(quest.id).expect(200)).body as XpResult).xpGained).toBe(0);
      const done = await prisma.quest.findUniqueOrThrow({ where: { id: quest.id } });
      expect(done.done).toBe(true);
      expect(done.doneAt).not.toBeNull();

      expect(((await uncompleteQuest(quest.id).expect(200)).body as XpResult).totalXp).toBe(0);
      expect(((await uncompleteQuest(quest.id).expect(200)).body as XpResult).xpGained).toBe(0);
      expect(((await completeQuest(quest.id).expect(200)).body as XpResult).totalXp).toBe(300);
      expect(await expectTotalMatchesLedger()).toBe(300);
    });

    it('many completes at once still pay once', async () => {
      await freshUser();
      const quest = (await createQuest({ title: 'Q', xpReward: 50 }).expect(201)).body as QuestResponse;

      const results = await Promise.all(Array.from({ length: 8 }, () => completeQuest(quest.id)));

      expect(results.every((r) => r.status === 200)).toBe(true);
      expect(await expectTotalMatchesLedger()).toBe(50);
    });

    it("can't complete someone else's quest (404)", async () => {
      await freshUser();
      const quest = (await createQuest({ title: 'Mine', xpReward: 50 }).expect(201)).body as QuestResponse;
      await freshUser();

      await completeQuest(quest.id).expect(404);
      await uncompleteQuest(quest.id).expect(404);
      await completeQuest(randomUUID()).expect(404);
      await completeQuest('nope').expect(400);
    });
  });

  describe('brave attempts', () => {
    it('records an attempt and pays 15 XP (201)', async () => {
      await freshUser();
      const res = (await createAttempt({ note: 'Applied to Bolt', monday: MONDAY }).expect(201)).body as {
        attempt: AttemptResponse;
        xp: XpResult;
      };

      expect(res.attempt).toMatchObject({ note: 'Applied to Bolt', week: MONDAY });
      expect(res.xp).toMatchObject({ xpGained: 15, totalXp: 15 });
      expect(await prisma.xpEvent.findMany({ where: { userId: actingUserId } })).toMatchObject([
        { sourceType: 'ATTEMPT', sourceId: res.attempt.id, amount: 15 },
      ]);
    });

    it('every attempt counts: three attempts pay 45', async () => {
      await freshUser();
      for (const note of ['Applied to Bolt', 'Asked for feedback', 'Gave a talk']) {
        await createAttempt({ note, monday: MONDAY }).expect(201);
      }
      expect(await expectTotalMatchesLedger()).toBe(45);
    });

    it("shows up in that week's attempts list, oldest first, and leaves it when deleted", async () => {
      await freshUser();
      const ids: string[] = [];
      for (const note of ['First try', 'Second try']) {
        ids.push(((await createAttempt({ note, monday: MONDAY }).expect(201)).body as { attempt: AttemptResponse }).attempt.id);
      }
      const week = (await http().get(`/weeks/${MONDAY}`).expect(200)).body as WeekResponse;
      expect(week.attempts.map((a) => a.note)).toEqual(['First try', 'Second try']);

      await deleteAttempt(ids[0]).expect(200);
      const after = (await http().get(`/weeks/${MONDAY}`).expect(200)).body as WeekResponse;
      expect(after.attempts.map((a) => a.note)).toEqual(['Second try']);
      // Other weeks don't see it.
      expect(((await http().get('/weeks/2099-12-07').expect(200)).body as WeekResponse).attempts).toEqual([]);
    });

    it('counts for the current week when no monday is given', async () => {
      await freshUser();
      const res = (await createAttempt({ note: 'Called the recruiter' }).expect(201)).body as { attempt: AttemptResponse };
      expect(res.attempt.week).toBe(toIsoDate(mondayOf(new Date())));
    });

    it.each([
      [{}, /note/],
      [{ note: '   ' }, /note is required/],
      [{ note: 'x', monday: '2099-12-01' }, /not a Monday/],
      [{ note: 'x', xp: 1000 }, /xp/], // can't set your own XP
    ])('rejects %j with 400', async (body, message) => {
      await freshUser();
      const res = await createAttempt(body).expect(400);
      expect(JSON.stringify(res.body)).toMatch(message);
      expect(await prisma.attempt.count({ where: { userId: actingUserId } })).toBe(0);
    });

    it('deleting an attempt removes it and its 15 XP', async () => {
      await freshUser();
      const { attempt } = (await createAttempt({ note: 'Oops, duplicate', monday: MONDAY }).expect(201)).body as {
        attempt: AttemptResponse;
      };

      expect(((await deleteAttempt(attempt.id).expect(200)).body as XpResult)).toMatchObject({ xpGained: -15, totalXp: 0 });
      expect(await prisma.attempt.count({ where: { id: attempt.id } })).toBe(0);
      await deleteAttempt(attempt.id).expect(404);
      expect(await expectTotalMatchesLedger()).toBe(0);
    });

    it('many deletes at once take the XP back once', async () => {
      await freshUser();
      await createAttempt({ note: 'Keep me', monday: MONDAY }).expect(201);
      const { attempt } = (await createAttempt({ note: 'Delete me', monday: MONDAY }).expect(201)).body as {
        attempt: AttemptResponse;
      };

      const results = await Promise.all(Array.from({ length: 6 }, () => deleteAttempt(attempt.id)));

      expect(results.map((r) => r.status).filter((s) => s === 200).length).toBeGreaterThanOrEqual(1);
      expect(results.every((r) => r.status === 200 || r.status === 404)).toBe(true);
      expect(await expectTotalMatchesLedger()).toBe(15);
    });

    it("can't delete someone else's attempt (404)", async () => {
      await freshUser();
      const owner = actingUserId;
      const { attempt } = (await createAttempt({ note: 'Mine', monday: MONDAY }).expect(201)).body as {
        attempt: AttemptResponse;
      };
      await freshUser();

      await deleteAttempt(attempt.id).expect(404);
      expect(await expectTotalMatchesLedger(owner)).toBe(15);
    });
  });

  it('blocks, quests and attempts all land in one ledger', async () => {
    await freshUser();
    const quest = (await createQuest({ title: 'Q', xpReward: 120 }).expect(201)).body as QuestResponse;
    await completeQuest(quest.id).expect(200);
    await createAttempt({ note: 'Tried', monday: MONDAY }).expect(201);

    const events = await prisma.xpEvent.findMany({ where: { userId: actingUserId }, orderBy: { amount: 'desc' } });
    expect(events.map((e) => [e.sourceType, e.amount])).toEqual([
      ['QUEST', 120],
      ['ATTEMPT', 15],
    ]);
    expect(await expectTotalMatchesLedger()).toBe(135);
  });
});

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
import type { XpResult } from '../src/xp/index.js';

/**
 * Ticking and unticking blocks against the real database: the XP ledger.
 * Each test gets a fresh throwaway user (deleted at the end), so totals
 * start at 0 and tests can't affect each other or the demo user.
 */
describe('POST / DELETE /blocks/:id/complete (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  let actingUserId = '';
  const createdUserIds: string[] = [];
  let archetypeId = '';
  let careerId = '';
  let sportId = '';

  const tick = (id: string) => request(app.getHttpServer()).post(`/blocks/${id}/complete`);
  const untick = (id: string) => request(app.getHttpServer()).delete(`/blocks/${id}/complete`);

  /** A fresh user (who becomes the acting user) with one week; returns block ids by name. */
  async function freshUserWithBlocks(): Promise<{ career2h: string; sport1h: string; career8h: string }> {
    const user = await prisma.user.create({
      data: { email: `blocks-test-${randomUUID()}@ngnl.local`, passwordHash: '!', name: 'Blocks Test', archetypeId },
    });
    createdUserIds.push(user.id);
    actingUserId = user.id;

    const week = await prisma.week.create({ data: { userId: user.id, startDate: new Date('2099-11-30') } });
    const block = (title: string, categoryId: string, hours: string, position: number) =>
      prisma.block.create({
        data: { weekId: week.id, weekday: 0, position, timeLabel: '', title, categoryId, hours: new Prisma.Decimal(hours) },
      });
    return {
      career2h: (await block('Study', careerId, '2', 0)).id,
      sport1h: (await block('Run', sportId, '1', 1)).id,
      career8h: (await block('Hackathon', careerId, '8', 2)).id,
    };
  }

  /** The core invariant: the cached total always equals the ledger's sum. */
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

    const category = (key: string, color: string) =>
      prisma.category.upsert({ where: { key }, update: {}, create: { key, color } });
    careerId = (await category('career', '#7C3AED')).id;
    sportId = (await category('sport', '#10B981')).id;
    archetypeId = (
      await prisma.archetype.create({
        data: { key: `test-builder-${randomUUID()}`, rates: { create: [{ categoryId: careerId, xpPerHour: 40 }] } },
      })
    ).id;
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    await prisma.archetype.deleteMany({ where: { id: archetypeId } });
    await app.close();
  });

  it('ticking pays the block XP once and marks it done', async () => {
    const { career2h } = await freshUserWithBlocks();

    const res = (await tick(career2h).expect(200)).body as XpResult;
    expect(res).toMatchObject({ xpGained: 80, totalXp: 80, level: 1, leveledUp: false, xpIntoLevel: 80, xpForNextLevel: 300 });

    const block = await prisma.block.findUniqueOrThrow({ where: { id: career2h } });
    expect(block.done).toBe(true);
    expect(block.doneAt).not.toBeNull();
    expect(await prisma.xpEvent.findMany({ where: { userId: actingUserId } })).toMatchObject([
      { sourceType: 'BLOCK', sourceId: career2h, amount: 80 },
    ]);
    await expectTotalMatchesLedger();
  });

  it('ticking twice pays once', async () => {
    const { career2h } = await freshUserWithBlocks();
    await tick(career2h).expect(200);
    const doneAt = (await prisma.block.findUniqueOrThrow({ where: { id: career2h } })).doneAt;

    const second = (await tick(career2h).expect(200)).body as XpResult;
    expect(second).toMatchObject({ xpGained: 0, totalXp: 80 });
    expect(await prisma.xpEvent.count({ where: { userId: actingUserId } })).toBe(1);
    // The original completion time is kept.
    expect((await prisma.block.findUniqueOrThrow({ where: { id: career2h } })).doneAt).toEqual(doneAt);
    await expectTotalMatchesLedger();
  });

  it('unticking takes the XP back; untick then tick pays again exactly once', async () => {
    const { career2h } = await freshUserWithBlocks();
    await tick(career2h).expect(200);

    const off = (await untick(career2h).expect(200)).body as XpResult;
    expect(off).toMatchObject({ xpGained: -80, totalXp: 0 });
    const block = await prisma.block.findUniqueOrThrow({ where: { id: career2h } });
    expect([block.done, block.doneAt]).toEqual([false, null]);
    expect(await prisma.xpEvent.count({ where: { userId: actingUserId } })).toBe(0);

    expect(((await untick(career2h).expect(200)).body as XpResult).xpGained).toBe(0); // nothing left to take

    expect(((await tick(career2h).expect(200)).body as XpResult).totalXp).toBe(80);
    expect(((await tick(career2h).expect(200)).body as XpResult).totalXp).toBe(80);
    await expectTotalMatchesLedger();
  });

  it("a category the archetype doesn't pay for can be ticked, for 0 XP and no ledger row", async () => {
    const { sport1h } = await freshUserWithBlocks();

    const res = (await tick(sport1h).expect(200)).body as XpResult;
    expect(res).toMatchObject({ xpGained: 0, totalXp: 0 });
    expect((await prisma.block.findUniqueOrThrow({ where: { id: sport1h } })).done).toBe(true);
    expect(await prisma.xpEvent.count({ where: { userId: actingUserId } })).toBe(0);

    await untick(sport1h).expect(200);
    expect((await prisma.block.findUniqueOrThrow({ where: { id: sport1h } })).done).toBe(false);
  });

  it('reports a level up when a tick crosses a level', async () => {
    const { career8h } = await freshUserWithBlocks(); // 8 h × 40 = 320 ≥ 300

    const res = (await tick(career8h).expect(200)).body as XpResult;
    expect(res).toMatchObject({
      xpGained: 320,
      level: 2,
      title: { key: 'apprentice', rank: 1 },
      leveledUp: true,
      xpIntoLevel: 20,
      xpForNextLevel: 450,
    });

    const back = (await untick(career8h).expect(200)).body as XpResult;
    expect(back).toMatchObject({ level: 1, leveledUp: false, totalXp: 0 });
  });

  it('keeps earned XP frozen: changing the rate later never rewrites it', async () => {
    const { career2h } = await freshUserWithBlocks();
    await tick(career2h).expect(200); // paid at 40/h → 80

    await prisma.archetypeCategoryXp.update({
      where: { archetypeId_categoryId: { archetypeId, categoryId: careerId } },
      data: { xpPerHour: 100 },
    });
    try {
      expect(await expectTotalMatchesLedger()).toBe(80);
      // Unticking removes exactly what was paid (80), not today's rate (200).
      expect(((await untick(career2h).expect(200)).body as XpResult).xpGained).toBe(-80);
      // A new tick pays today's rate.
      expect(((await tick(career2h).expect(200)).body as XpResult).xpGained).toBe(200);
      await expectTotalMatchesLedger();
    } finally {
      await prisma.archetypeCategoryXp.update({
        where: { archetypeId_categoryId: { archetypeId, categoryId: careerId } },
        data: { xpPerHour: 40 },
      });
    }
  });

  it('a double-click (many ticks at once) still pays once', async () => {
    const { career2h } = await freshUserWithBlocks();

    const results = await Promise.all(Array.from({ length: 8 }, () => tick(career2h)));

    expect(results.every((r) => r.status === 200)).toBe(true);
    expect(results.map((r) => (r.body as XpResult).xpGained).sort((a, b) => b - a)).toEqual([80, 0, 0, 0, 0, 0, 0, 0]);
    expect(await expectTotalMatchesLedger()).toBe(80);
  });

  it('many unticks at once take the XP back once', async () => {
    const { career2h, career8h } = await freshUserWithBlocks();
    await tick(career2h).expect(200);
    await tick(career8h).expect(200); // total 400

    const results = await Promise.all(Array.from({ length: 8 }, () => untick(career2h)));

    expect(results.every((r) => r.status === 200)).toBe(true);
    expect(await expectTotalMatchesLedger()).toBe(320);
  });

  it('ticks and unticks racing each other leave "done" and "paid" in agreement', async () => {
    const { career2h } = await freshUserWithBlocks();

    await Promise.all(Array.from({ length: 10 }, (_, i) => (i % 2 ? untick(career2h) : tick(career2h))));

    const block = await prisma.block.findUniqueOrThrow({ where: { id: career2h } });
    const paid = await prisma.xpEvent.count({ where: { sourceType: 'BLOCK', sourceId: career2h } });
    expect(paid).toBe(block.done ? 1 : 0);
    await expectTotalMatchesLedger();
  });

  describe('scoping and validation', () => {
    it("can't tick someone else's block (404, same as a missing one)", async () => {
      const { career2h: othersBlock } = await freshUserWithBlocks();
      const owner = actingUserId;
      await freshUserWithBlocks(); // now acting as a different user

      await tick(othersBlock).expect(404);
      await untick(othersBlock).expect(404);
      expect(await prisma.xpEvent.count({ where: { userId: { in: [owner, actingUserId] } } })).toBe(0);
      expect((await prisma.block.findUniqueOrThrow({ where: { id: othersBlock } })).done).toBe(false);
    });

    it('404 for a block that does not exist', async () => {
      await freshUserWithBlocks();
      await tick(randomUUID()).expect(404);
    });

    it('400 for an id that is not a UUID', async () => {
      const res = await tick('not-a-block').expect(400);
      expect(JSON.stringify(res.body)).toMatch(/UUID/);
    });
  });
});

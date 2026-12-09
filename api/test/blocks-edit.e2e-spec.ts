import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { CurrentUserService } from '../src/current-user/current-user.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import type { BlockResponse, WeekResponse } from '../src/weeks/week.response.js';
import type { XpResult } from '../src/xp/index.js';

/**
 * Adding, editing and deleting blocks, against the real database.
 * The XP rules (agreed for v1): editing a ticked block re-pays it to match
 * its new hours/category; deleting a ticked block takes its XP with it.
 * Each test runs as a fresh throwaway user whose archetype pays career 40/h.
 */
describe('block editing (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let actingUserId = '';
  const createdUserIds: string[] = [];
  let archetypeId = '';

  const MONDAY = '2099-11-30';
  const http = () => request(app.getHttpServer());
  const addBlock = (body: object, monday = MONDAY) => http().post(`/weeks/${monday}/blocks`).send(body);
  const editBlock = (id: string, body: object) => http().patch(`/blocks/${id}`).send(body);
  const deleteBlock = (id: string) => http().delete(`/blocks/${id}`);
  const tick = (id: string) => http().post(`/blocks/${id}/complete`);

  const study = { weekday: 0, title: 'Study', timeLabel: '18:00', categoryKey: 'career', hours: 2 };

  async function freshUser(): Promise<void> {
    const user = await prisma.user.create({
      data: { email: `edit-test-${randomUUID()}@ngnl.local`, passwordHash: '!', name: 'Edit Test', archetypeId },
    });
    createdUserIds.push(user.id);
    actingUserId = user.id;
  }

  async function newBlock(body: object = study): Promise<BlockResponse> {
    return (await addBlock(body).expect(201)).body as BlockResponse;
  }

  async function expectTotalMatchesLedger(): Promise<number> {
    const [{ totalXp }, sum] = await Promise.all([
      prisma.user.findUniqueOrThrow({ where: { id: actingUserId }, select: { totalXp: true } }),
      prisma.xpEvent.aggregate({ where: { userId: actingUserId }, _sum: { amount: true } }),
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
    const career = await category('career', '#7C3AED');
    await category('sport', '#10B981');
    archetypeId = (
      await prisma.archetype.create({
        data: { key: `test-builder-${randomUUID()}`, rates: { create: [{ categoryId: career.id, xpPerHour: 40 }] } },
      })
    ).id;
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    await prisma.archetype.deleteMany({ where: { id: archetypeId } });
    await app.close();
  });

  describe('adding', () => {
    it('adds a block at the end of the day (201), opening the week if needed', async () => {
      await freshUser();
      const first = await newBlock();
      const second = await newBlock({ ...study, title: 'Read', hours: 0.5 });

      expect(first).toMatchObject({ weekday: 0, position: 0, title: 'Study', hours: 2, done: false, xp: 80 });
      expect(second).toMatchObject({ position: 1, xp: 20, category: { key: 'career' } });
      const week = (await http().get(`/weeks/${MONDAY}`).expect(200)).body as WeekResponse;
      expect(week.blocks.map((b) => b.title)).toEqual(['Study', 'Read']);
    });

    it.each([
      [{ ...study, title: '  ' }, /title is required/],
      [{ ...study, hours: 0 }, /more than 0/],
      [{ ...study, hours: 25 }, /at most 24/],
      [{ ...study, hours: 1.234 }, /2 decimals/],
      [{ ...study, weekday: 7 }, /weekday/],
      [{ ...study, categoryKey: 'gaming' }, /unknown category/],
      [{ ...study, done: true }, /done/],
    ])('rejects %j with 400', async (body, message) => {
      await freshUser();
      const res = await addBlock(body).expect(400);
      expect(JSON.stringify(res.body)).toMatch(message);
    });
  });

  describe('editing', () => {
    it('edits an unticked block without touching XP', async () => {
      await freshUser();
      const block = await newBlock();

      const res = (await editBlock(block.id, { title: 'Deep study', hours: 3 }).expect(200)).body as {
        block: BlockResponse;
        xp: XpResult;
      };
      expect(res.block).toMatchObject({ title: 'Deep study', hours: 3, xp: 120 });
      expect(res.xp).toMatchObject({ xpGained: 0, totalXp: 0 });
    });

    it('re-pays a ticked block when its hours change (2h → 3h: +80 → +120)', async () => {
      await freshUser();
      const block = await newBlock();
      await tick(block.id).expect(200);

      const res = (await editBlock(block.id, { hours: 3 }).expect(200)).body as { xp: XpResult };
      expect(res.xp).toMatchObject({ xpGained: 40, totalXp: 120 });
      expect(await prisma.xpEvent.findMany({ where: { userId: actingUserId } })).toMatchObject([{ amount: 120 }]);
      expect(await expectTotalMatchesLedger()).toBe(120);
    });

    it("takes the XP back when a ticked block moves to a category the archetype doesn't pay", async () => {
      await freshUser();
      const block = await newBlock();
      await tick(block.id).expect(200);

      const res = (await editBlock(block.id, { categoryKey: 'sport' }).expect(200)).body as {
        block: BlockResponse;
        xp: XpResult;
      };
      expect(res.block).toMatchObject({ done: true, xp: 0, category: { key: 'sport' } });
      expect(res.xp).toMatchObject({ xpGained: -80, totalXp: 0 });
      expect(await prisma.xpEvent.count({ where: { userId: actingUserId } })).toBe(0);
    });

    it('leaves XP alone when a ticked block changes only its title or time', async () => {
      await freshUser();
      const block = await newBlock();
      await tick(block.id).expect(200);

      const res = (await editBlock(block.id, { title: 'Study (focused)', timeLabel: '19:00' }).expect(200)).body as {
        xp: XpResult;
      };
      expect(res.xp).toMatchObject({ xpGained: 0, totalXp: 80 });
    });

    it('moves a block to the end of another day', async () => {
      await freshUser();
      await newBlock({ ...study, weekday: 2, title: 'Wed 1' });
      const block = await newBlock();

      const res = (await editBlock(block.id, { weekday: 2 }).expect(200)).body as { block: BlockResponse };
      expect(res.block).toMatchObject({ weekday: 2, position: 1 });
    });

    it('rejects an empty edit and unknown fields', async () => {
      await freshUser();
      const block = await newBlock();
      await editBlock(block.id, {}).expect(400);
      await editBlock(block.id, { xp: 1000 }).expect(400);
    });
  });

  describe('deleting', () => {
    it('deletes an unticked block', async () => {
      await freshUser();
      const block = await newBlock();
      expect(((await deleteBlock(block.id).expect(200)).body as XpResult).xpGained).toBe(0);
      expect(await prisma.block.count({ where: { id: block.id } })).toBe(0);
      await deleteBlock(block.id).expect(404);
    });

    it('takes the XP of a ticked block with it', async () => {
      await freshUser();
      const keep = await newBlock({ ...study, title: 'Keep', hours: 1 });
      const block = await newBlock();
      await tick(keep.id).expect(200);
      await tick(block.id).expect(200); // total 120

      expect((await deleteBlock(block.id).expect(200)).body).toMatchObject({ xpGained: -80, totalXp: 40 });
      expect(await expectTotalMatchesLedger()).toBe(40);
    });
  });

  describe('races and scoping', () => {
    it('edits racing ticks leave XP matching the block (done ⇔ paid its current value)', async () => {
      await freshUser();
      const block = await newBlock();

      await Promise.all([
        tick(block.id),
        editBlock(block.id, { hours: 3 }),
        tick(block.id),
        editBlock(block.id, { hours: 1.5 }),
        editBlock(block.id, { hours: 4 }),
      ]);

      const final = await prisma.block.findUniqueOrThrow({ where: { id: block.id } });
      const paid = await prisma.xpEvent.findFirst({ where: { sourceId: block.id } });
      expect(final.done).toBe(true);
      expect(paid?.amount).toBe(Math.round(final.hours.toNumber() * 40));
      await expectTotalMatchesLedger();
    });

    it('a delete racing ticks never errors and leaves no XP behind', async () => {
      await freshUser();
      const block = await newBlock();

      const results = await Promise.all([tick(block.id), deleteBlock(block.id), tick(block.id), tick(block.id)]);

      expect(results.every((r) => r.status === 200 || r.status === 404)).toBe(true);
      expect(await prisma.block.count({ where: { id: block.id } })).toBe(0);
      expect(await expectTotalMatchesLedger()).toBe(0);
    });

    it("can't edit or delete someone else's block (404)", async () => {
      await freshUser();
      const block = await newBlock();
      await freshUser();

      await editBlock(block.id, { title: 'Mine now' }).expect(404);
      await deleteBlock(block.id).expect(404);
      await editBlock('nope', { title: 'x' }).expect(400);
      expect(await prisma.block.count({ where: { id: block.id } })).toBe(1);
    });
  });
});

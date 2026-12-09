import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { CurrentUserService } from '../src/current-user/current-user.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import type { TemplateResponse } from '../src/template/template.service.js';
import type { WeekResponse } from '../src/weeks/week.response.js';

/** The normal week (routine template): read, replace, save from a week. */
describe('normal week / template (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let actingUserId = '';
  const createdUserIds: string[] = [];
  let archetypeId = '';

  const http = () => request(app.getHttpServer());
  const getTemplate = async () => (await http().get('/template').expect(200)).body as TemplateResponse;
  const putTemplate = (blocks: object[]) => http().put('/template').send({ blocks });

  const run = { weekday: 0, title: 'Run', timeLabel: '07:00', categoryKey: 'sport', hours: 1 };
  const study = { weekday: 0, title: 'Study', timeLabel: '18:00', categoryKey: 'career', hours: 2 };
  const plan = { weekday: 6, title: 'Plan the week', categoryKey: 'career', hours: 0.5 };

  async function freshUser(): Promise<void> {
    const user = await prisma.user.create({
      data: { email: `tpl-test-${randomUUID()}@ngnl.local`, passwordHash: '!', name: 'Template Test', archetypeId },
    });
    createdUserIds.push(user.id);
    actingUserId = user.id;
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

  it('lists the categories for the edit form', async () => {
    const res = await http().get('/categories').expect(200);
    expect((res.body as { key: string }[]).map((c) => c.key)).toEqual(expect.arrayContaining(['career', 'sport']));
  });

  it('starts empty for a user without a normal week', async () => {
    await freshUser();
    expect(await getTemplate()).toMatchObject({ blocks: [] });
  });

  it('saves the whole normal week, keeping the order within each day', async () => {
    await freshUser();
    const saved = (await putTemplate([run, plan, study]).expect(200)).body as TemplateResponse;

    expect(saved.blocks.map((b) => [b.weekday, b.position, b.title, b.xp])).toEqual([
      [0, 0, 'Run', 0],
      [0, 1, 'Study', 80],
      [6, 0, 'Plan the week', 20],
    ]);
    expect(await getTemplate()).toEqual(saved);
  });

  it('replaces, never appends', async () => {
    await freshUser();
    await putTemplate([run, study, plan]).expect(200);
    await putTemplate([study]).expect(200);
    expect((await getTemplate()).blocks.map((b) => b.title)).toEqual(['Study']);
  });

  it("changes future weeks only: a week that's already open keeps its blocks", async () => {
    await freshUser();
    await putTemplate([run, study]).expect(200);
    const thisWeek = (await http().get('/weeks/2099-11-30').expect(200)).body as WeekResponse;

    await putTemplate([plan]).expect(200);

    const again = (await http().get('/weeks/2099-11-30').expect(200)).body as WeekResponse;
    expect(again.blocks.map((b) => b.title)).toEqual(thisWeek.blocks.map((b) => b.title));
    const next = (await http().get('/weeks/2099-12-07').expect(200)).body as WeekResponse;
    expect(next.blocks.map((b) => b.title)).toEqual(['Plan the week']);
  });

  it('refuses an unknown category and changes nothing', async () => {
    await freshUser();
    await putTemplate([study]).expect(200);
    const res = await putTemplate([run, { ...study, categoryKey: 'gaming' }]).expect(400);
    expect(JSON.stringify(res.body)).toMatch(/unknown category/);
    expect((await getTemplate()).blocks.map((b) => b.title)).toEqual(['Study']);
  });

  it('makes a shaped week the normal week (blocks only, not ticks or quests)', async () => {
    await freshUser();
    await putTemplate([run]).expect(200);
    const week = (await http().get('/weeks/2099-11-30').expect(200)).body as WeekResponse;
    await http().post('/weeks/2099-11-30/blocks').send(study).expect(201);
    await http().post(`/blocks/${week.blocks[0].id}/complete`).expect(200);
    await http().post('/weeks/2099-11-30/quests').send({ title: 'Q', xpReward: 50 }).expect(201);

    const saved = (await http().post('/weeks/2099-11-30/save-as-template').expect(200)).body as TemplateResponse;

    expect(saved.blocks.map((b) => b.title)).toEqual(['Run', 'Study']);
    const next = (await http().get('/weeks/2099-12-07').expect(200)).body as WeekResponse;
    expect(next.blocks.map((b) => [b.title, b.done])).toEqual([
      ['Run', false],
      ['Study', false],
    ]);
    expect(next.quests).toEqual([]);
  });

  it("can't save a week that was never opened (404)", async () => {
    await freshUser();
    await http().post('/weeks/2099-11-30/save-as-template').expect(404);
  });
});

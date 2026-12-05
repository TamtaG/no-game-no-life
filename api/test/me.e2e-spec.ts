import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { CurrentUserService } from '../src/current-user/current-user.service.js';
import type { MeResponse } from '../src/me/me.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

describe('GET /me (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let actingUserId = '';
  const createdUserIds: string[] = [];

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

  async function freshUser(totalXp: number): Promise<void> {
    // totalXp set directly only to test the level maths; real XP always goes through the ledger.
    const user = await prisma.user.create({
      data: { email: `me-test-${randomUUID()}@ngnl.local`, passwordHash: '!', name: 'Nino', locale: 'ka', totalXp },
    });
    createdUserIds.push(user.id);
    actingUserId = user.id;
  }

  it('returns the profile with level, title and progress derived from totalXp', async () => {
    await freshUser(1390);
    const me = (await request(app.getHttpServer()).get('/me').expect(200)).body as MeResponse;

    expect(me).toEqual({
      name: 'Nino',
      email: expect.stringMatching(/^me-test-/) as unknown as string,
      locale: 'ka',
      archetype: null,
      totalXp: 1390,
      level: 4,
      title: { key: 'engineer', rank: 1 },
      xpIntoLevel: 40,
      xpForNextLevel: 750,
    });
  });

  it('never leaks the password hash or internal ids', async () => {
    await freshUser(0);
    const res = await request(app.getHttpServer()).get('/me').expect(200);
    expect(Object.keys(res.body as object)).not.toEqual(expect.arrayContaining(['passwordHash']));
    expect(JSON.stringify(res.body)).not.toContain(actingUserId);
  });
});

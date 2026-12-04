import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { PrismaService } from './prisma/prisma.service.js';

describe('AppController', () => {
  let appController: AppController;
  const prismaMock = { $queryRaw: vi.fn() };

  beforeEach(async () => {
    prismaMock.$queryRaw.mockReset();
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [AppService, { provide: PrismaService, useValue: prismaMock }],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  it('returns the API name on /', () => {
    expect(appController.getHello()).toBe('No Game No Life API');
  });

  it('reports db up when the query succeeds', async () => {
    prismaMock.$queryRaw.mockResolvedValue([{ '?column?': 1 }]);
    await expect(appController.health()).resolves.toEqual({ status: 'ok', db: 'up' });
  });

  it('reports db down when the query fails', async () => {
    prismaMock.$queryRaw.mockRejectedValue(new Error('no db'));
    await expect(appController.health()).resolves.toEqual({ status: 'ok', db: 'down' });
  });
});

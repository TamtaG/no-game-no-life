import 'dotenv/config';
import { AuthenticationStorage } from '@nestjs/authentication';
import { authenticationStoreContract } from '@nestjs/authentication/testing';
import { PrismaSessionStore } from '../src/auth/prisma-session.store.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

/**
 * Runs @nestjs/authentication's own contract test against our PostgreSQL
 * session store, including the cases where calls race each other.
 */
describe('PrismaSessionStore (package contract, real database)', () => {
  const prisma = new PrismaService();
  const store = new PrismaSessionStore(prisma, new AuthenticationStorage());
  const cases = authenticationStoreContract(() => ({ sessions: store }), { contracts: ['sessions'], concurrent: true });

  beforeAll(() => prisma.$connect());
  afterAll(async () => {
    // The contract uses made-up user ids; remove what it left behind.
    await prisma.session.deleteMany({ where: { userId: { startsWith: 'user-' } } }); // real user ids are bare UUIDs
    await prisma.$disconnect();
  });

  it('has cases to run', () => expect(cases.length).toBeGreaterThan(0));
  it.each(cases.map((c) => [c.name, c] as const))('%s', async (_name, c) => {
    await c.run();
  });
});

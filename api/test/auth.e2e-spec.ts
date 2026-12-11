import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import type { MeResponse } from '../src/me/me.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp, type TestApp } from './helpers/test-app.js';

/**
 * Sign-up, sign-in and sign-out through the real routes, with real session
 * cookies, against the real database.
 */
describe('authentication (e2e)', () => {
  let t: TestApp;
  let prisma: PrismaService;
  const INVITE = 'test-invite-code';
  const server = () => t.app.getHttpServer();
  const emails: string[] = [];

  const newEmail = () => {
    const email = `auth-test-${randomUUID()}@ngnl.local`;
    emails.push(email);
    return email;
  };
  const register = (body: object) => request(server()).post('/auth/register').send(body);
  const signIn = (email: string, password: string) => request(server()).post('/auth/sign-in').send({ email, password });
  /** The session cookie a response set, as a browser would send it back. */
  const cookieFrom = (res: request.Response) => {
    const header = res.headers['set-cookie'] as unknown as string[] | undefined;
    const cookie = header?.find((c) => c.includes('sid='));
    expect(cookie).toBeDefined();
    expect(cookie).toMatch(/HttpOnly/i);
    return cookie!.split(';')[0];
  };
  const me = (cookie?: string) => {
    const req = request(server()).get('/me');
    return cookie ? req.set('Cookie', cookie) : req;
  };

  beforeAll(async () => {
    process.env.SIGNUP_INVITE_CODE = INVITE;
    process.env.AUTH_RATE_LIMIT = '1000'; // rate limiting has its own test below
    t = await createTestApp();
    prisma = t.app.get(PrismaService);
  });

  afterAll(async () => {
    const users = await prisma.user.findMany({ where: { email: { in: emails } }, select: { id: true } });
    await prisma.session.deleteMany({ where: { userId: { in: users.map((u) => u.id) } } });
    await prisma.user.deleteMany({ where: { email: { in: emails } } });
    await t.app.close();
  });

  it('keeps everything closed without a session (401), except the health check', async () => {
    await me().expect(401);
    await request(server()).get('/weeks/2099-11-30').expect(401);
    await request(server()).post('/attempts').send({ note: 'x' }).expect(401);
    await request(server()).get('/health').expect(200);
  });

  describe('sign-up', () => {
    it('creates the account, signs it in, and starts it as a builder with an empty normal week', async () => {
      const email = newEmail();
      const res = await register({ email, name: 'Nino', password: 'correct horse', inviteCode: INVITE, locale: 'en' }).expect(201);

      expect(res.body as MeResponse).toMatchObject({ email, name: 'Nino', locale: 'en', archetype: 'builder', totalXp: 0, level: 1 });
      const cookie = cookieFrom(res);
      await me(cookie).expect(200);
      const template = await request(server()).get('/template').set('Cookie', cookie).expect(200);
      expect(template.body).toMatchObject({ blocks: [] });

      const stored = await prisma.user.findUniqueOrThrow({ where: { email } });
      expect(stored.passwordHash).toMatch(/^\$scrypt\$/); // hashed, never the password itself
      expect(stored.passwordHash).not.toContain('correct horse');
    });

    it('needs the right invite code', async () => {
      const body = { email: newEmail(), name: 'X', password: 'long enough', inviteCode: 'guess' };
      expect((await register(body).expect(403)).body).toMatchObject({ message: 'Invalid invite code' });
      expect(await prisma.user.count({ where: { email: body.email } })).toBe(0);
    });

    it('is closed when no invite code is configured', async () => {
      const saved = process.env.SIGNUP_INVITE_CODE;
      delete process.env.SIGNUP_INVITE_CODE;
      try {
        const res = await register({ email: newEmail(), name: 'X', password: 'long enough', inviteCode: INVITE }).expect(403);
        expect(res.body).toMatchObject({ message: 'Sign-up is closed' });
      } finally {
        process.env.SIGNUP_INVITE_CODE = saved;
      }
    });

    it('refuses a second account for the same email, whatever its letter case (409)', async () => {
      const email = newEmail();
      await register({ email, name: 'A', password: 'long enough', inviteCode: INVITE }).expect(201);
      await register({ email: email.toUpperCase(), name: 'B', password: 'long enough', inviteCode: INVITE }).expect(409);
    });

    it.each([
      [{ name: 'X', password: 'short', inviteCode: INVITE }, /at least 8/],
      [{ email: 'not-an-email', name: 'X', password: 'long enough', inviteCode: INVITE }, /valid email/],
      [{ name: '  ', password: 'long enough', inviteCode: INVITE }, /name is required/],
    ])('rejects %j with 400', async (body, message) => {
      const res = await register({ email: newEmail(), ...body }).expect(400);
      expect(JSON.stringify(res.body)).toMatch(message);
    });
  });

  describe('sign-in and sign-out', () => {
    let email = '';
    beforeAll(async () => {
      email = newEmail();
      await register({ email, name: 'Signin', password: 'my password 1', inviteCode: INVITE }).expect(201);
    });

    it('signs in with the right password (any email letter case) and the cookie works', async () => {
      const res = await signIn(email.toUpperCase(), 'my password 1').expect(200);
      expect((res.body as MeResponse).email).toBe(email);
      await me(cookieFrom(res)).expect(200);
    });

    it('answers a wrong password and an unknown email exactly the same (401)', async () => {
      const wrongPassword = await signIn(email, 'not my password').expect(401);
      const unknownEmail = await signIn(`nobody-${randomUUID()}@ngnl.local`, 'my password 1').expect(401);
      expect(wrongPassword.body).toEqual(unknownEmail.body);
      expect(wrongPassword.headers['set-cookie']).toBeUndefined();
    });

    it('signing out ends the session: the old cookie no longer works', async () => {
      const cookie = cookieFrom(await signIn(email, 'my password 1').expect(200));
      await request(server()).post('/auth/sign-out').set('Cookie', cookie).expect(204);
      await me(cookie).expect(401);
    });

    it('refuses a write sent from another website with your cookie (CSRF, 403)', async () => {
      const cookie = cookieFrom(await signIn(email, 'my password 1').expect(200));
      await request(server())
        .post('/attempts')
        .set('Cookie', cookie)
        .set('Origin', 'https://evil.example.com')
        .send({ note: 'not me' })
        .expect(403);
      await me(cookie).expect(200); // reads from the app itself still work
    });

    it("a deleted user's session stops working at once", async () => {
      const gone = newEmail();
      const cookie = cookieFrom(await register({ email: gone, name: 'Gone', password: 'long enough', inviteCode: INVITE }).expect(201));
      await prisma.user.delete({ where: { email: gone } });
      await me(cookie).expect(401);
    });
  });

  it('limits sign-in attempts per IP (429 after the limit)', async () => {
    process.env.AUTH_RATE_LIMIT = '3';
    const limited = await createTestApp();
    try {
      for (let i = 0; i < 3; i++) {
        await request(limited.app.getHttpServer()).post('/auth/sign-in').send({ email: 'x@ngnl.local', password: 'wrong one' }).expect(401);
      }
      await request(limited.app.getHttpServer()).post('/auth/sign-in').send({ email: 'x@ngnl.local', password: 'wrong one' }).expect(429);
    } finally {
      process.env.AUTH_RATE_LIMIT = '1000';
      await limited.app.close();
    }
  });
});

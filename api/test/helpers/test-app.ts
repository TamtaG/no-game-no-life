import { INestApplication } from '@nestjs/common';
import { PasswordHasher, SessionService } from '@nestjs/authentication';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../../src/app.module.js';

export interface TestApp {
  app: INestApplication<App>;
  /** Signs a user in (a real session, like the sign-in route makes) and remembers the cookie. */
  signIn(userId: string): Promise<string>;
  /** Requests as that user (their session cookie attached); anonymous if they never signed in. */
  as(userId: string): {
    get: (url: string) => request.Test;
    post: (url: string) => request.Test;
    patch: (url: string) => request.Test;
    put: (url: string) => request.Test;
    delete: (url: string) => request.Test;
  };
}

/** The real app, set up like main.ts (CSRF protection on), with a cheaper password hash for speed. */
export async function createTestApp(): Promise<TestApp> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PasswordHasher)
    .useValue(new PasswordHasher({ logN: 10 }))
    .compile();
  const app = moduleRef.createNestApplication<INestApplication<App>>();
  app.enableCsrfProtection();
  await app.init();

  const sessions = app.get(SessionService);
  const cookies = new Map<string, string>();

  return {
    app,
    async signIn(userId) {
      const { cookie } = await sessions.create(userId);
      const pair = cookie.split(';')[0]; // "__Host-sid=…": what a browser sends back
      cookies.set(userId, pair);
      return pair;
    },
    as(userId) {
      const server = app.getHttpServer();
      const withCookie = (t: request.Test) => {
        const cookie = cookies.get(userId);
        return cookie ? t.set('Cookie', cookie) : t;
      };
      return {
        get: (url) => withCookie(request(server).get(url)),
        post: (url) => withCookie(request(server).post(url)),
        patch: (url) => withCookie(request(server).patch(url)),
        put: (url) => withCookie(request(server).put(url)),
        delete: (url) => withCookie(request(server).delete(url)),
      };
    },
  };
}

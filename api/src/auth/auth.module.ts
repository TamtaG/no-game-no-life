import { Module } from '@nestjs/common';
import { AuthenticationModule } from '@nestjs/authentication';
import { ThrottlerModule } from '@nestjs/throttler';
import { MeModule } from '../me/me.module.js';
import { AuthController } from './auth.controller.js';
import { CredentialsService } from './credentials.service.js';
import { PrismaSessionStore } from './prisma-session.store.js';
import { SessionAuth } from './session-auth.js';
import './auth.types.js';

/**
 * Sign-in with browser sessions (httpOnly cookie). Importing it puts EVERY
 * route behind sign-in; mark open routes with @Public().
 */
@Module({
  imports: [
    AuthenticationModule.forRoot({
      isGlobal: true,
      refreshToken: false, // browser sessions only (no bearer tokens yet)
      session: {
        absoluteTtl: '30d', // sign in again at least once a month
        idleTtl: '14d', // or after two weeks without using the app
        // Browsers drop Secure cookies on plain http (except localhost). Local dev
        // over Wi-Fi sets SESSION_COOKIE_SECURE=false; deployed (HTTPS) keeps it on.
        cookie: { secure: process.env.SESSION_COOKIE_SECURE !== 'false' },
      },
    }),
    ThrottlerModule.forRootAsync({
      useFactory: () => [{ ttl: 60_000, limit: Number(process.env.AUTH_RATE_LIMIT ?? 10) }],
    }),
    MeModule,
  ],
  controllers: [AuthController],
  providers: [PrismaSessionStore, SessionAuth, CredentialsService],
})
export class AuthModule {}

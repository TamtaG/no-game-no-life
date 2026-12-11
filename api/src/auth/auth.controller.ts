import { Body, Controller, HttpCode, Post, UnauthorizedException, UseGuards } from '@nestjs/common';
import { Public, SignInService } from '@nestjs/authentication';
import { ThrottlerGuard } from '@nestjs/throttler';
import { MeService, type MeResponse } from '../me/me.service.js';
import { registerSchema, signInSchema, type Register, type SignIn } from './auth.schemas.js';
import { CredentialsService } from './credentials.service.js';

/** Sign-up, sign-in and sign-out. Attempts are rate-limited per IP (ThrottlerGuard). */
@Controller('auth')
@UseGuards(ThrottlerGuard)
export class AuthController {
  constructor(
    private readonly credentials: CredentialsService,
    private readonly signInService: SignInService,
    private readonly me: MeService,
  ) {}

  /** POST /auth/register → 201, signed in (session cookie set), returns the profile. */
  @Public()
  @Post('register')
  async register(@Body({ schema: registerSchema }) body: Register): Promise<MeResponse> {
    const userId = await this.credentials.register(body);
    await this.signInService.signIn(userId, { method: 'password' });
    return this.me.get(userId);
  }

  /** POST /auth/sign-in → 200 with the profile; a wrong email or password is the same 401. */
  @Public()
  @Post('sign-in')
  @HttpCode(200)
  async signIn(@Body({ schema: signInSchema }) body: SignIn): Promise<MeResponse> {
    const userId = await this.credentials.verify(body.email, body.password);
    if (!userId) throw new UnauthorizedException('Invalid email or password');
    await this.signInService.signIn(userId, { method: 'password' });
    return this.me.get(userId);
  }

  /** POST /auth/sign-out → 204; ends this browser's session. */
  @Post('sign-out')
  @HttpCode(204)
  async signOut(): Promise<void> {
    await this.signInService.signOut();
  }
}

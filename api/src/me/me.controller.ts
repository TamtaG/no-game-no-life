import { Controller, Get } from '@nestjs/common';
import { CurrentUserService } from '../current-user/current-user.service.js';
import { MeService, type MeResponse } from './me.service.js';

@Controller('me')
export class MeController {
  constructor(
    private readonly me: MeService,
    private readonly currentUser: CurrentUserService,
  ) {}

  /** GET /me → profile, totalXp, level, title, xpIntoLevel, xpForNextLevel */
  @Get()
  async get(): Promise<MeResponse> {
    return this.me.get(await this.currentUser.id());
  }
}

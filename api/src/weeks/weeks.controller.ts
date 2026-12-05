import { Controller, Get, Param } from '@nestjs/common';
import { CurrentUserService } from '../current-user/current-user.service.js';
import { mondayParam } from './monday.js';
import type { WeekResponse } from './week.response.js';
import { WeeksService } from './weeks.service.js';

/** HTTP only: read the parameter, ask the service. The rules live in WeeksService. */
@Controller('weeks')
export class WeeksController {
  constructor(
    private readonly weeks: WeeksService,
    private readonly currentUser: CurrentUserService,
  ) {}

  /** GET /weeks/2026-11-30 → that week, created from the template the first time. */
  @Get(':monday')
  async findOne(@Param('monday', { schema: mondayParam }) monday: Date): Promise<WeekResponse> {
    return this.weeks.getOrCreate(await this.currentUser.id(), monday);
  }
}

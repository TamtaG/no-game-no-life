import { Body, Controller, Delete, HttpCode, Param, Post } from '@nestjs/common';
import { CurrentUserService } from '../current-user/current-user.service.js';
import { mondayParam } from '../weeks/monday.js';
import type { QuestResponse } from '../weeks/week.response.js';
import type { XpResult } from '../xp/index.js';
import { createQuestSchema, questId, type CreateQuest } from './quests.schemas.js';
import { QuestsService } from './quests.service.js';

@Controller()
export class QuestsController {
  constructor(
    private readonly quests: QuestsService,
    private readonly currentUser: CurrentUserService,
  ) {}

  /** POST /weeks/2026-11-30/quests  { "title": "Apply to 3 jobs", "xpReward": 100 } → 201 */
  @Post('weeks/:monday/quests')
  async create(
    @Param('monday', { schema: mondayParam }) monday: Date,
    @Body({ schema: createQuestSchema }) body: CreateQuest,
  ): Promise<QuestResponse> {
    return this.quests.create(await this.currentUser.id(), monday, body);
  }

  @Post('quests/:id/complete')
  @HttpCode(200)
  async complete(@Param('id', { schema: questId }) id: string): Promise<XpResult> {
    return this.quests.complete(await this.currentUser.id(), id);
  }

  @Delete('quests/:id/complete')
  async uncomplete(@Param('id', { schema: questId }) id: string): Promise<XpResult> {
    return this.quests.uncomplete(await this.currentUser.id(), id);
  }
}

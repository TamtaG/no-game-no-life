import { Body, Controller, Delete, Param, Post } from '@nestjs/common';
import { z } from 'zod';
import { CurrentUserService } from '../current-user/current-user.service.js';
import { mondayOf, mondayParam } from '../weeks/monday.js';
import type { XpResult } from '../xp/index.js';
import { AttemptsService, type AttemptResponse } from './attempts.service.js';

const createAttemptSchema = z.strictObject({
  /** What you tried, e.g. "Applied to Bolt" or "Asked a question in the meetup". */
  note: z.string().trim().min(1, 'note is required: what did you try?').max(500),
  /**
   * The week it counts for (its Monday). The web app sends the week on screen.
   * If left out: the current week, in UTC.
   */
  monday: mondayParam.optional(),
});
type CreateAttempt = z.infer<typeof createAttemptSchema>;

const attemptId = z.uuid({ message: 'id must be an attempt id (UUID)' });

@Controller('attempts')
export class AttemptsController {
  constructor(
    private readonly attempts: AttemptsService,
    private readonly currentUser: CurrentUserService,
  ) {}

  /** POST /attempts  { "note": "Applied to Bolt" } → 201 { attempt, xp } */
  @Post()
  async create(@Body({ schema: createAttemptSchema }) body: CreateAttempt): Promise<{ attempt: AttemptResponse; xp: XpResult }> {
    return this.attempts.create(await this.currentUser.id(), body.monday ?? mondayOf(new Date()), body.note);
  }

  /** DELETE /attempts/:id → 200, its XP taken back. */
  @Delete(':id')
  async remove(@Param('id', { schema: attemptId }) id: string): Promise<XpResult> {
    return this.attempts.remove(await this.currentUser.id(), id);
  }
}

import { Controller, Delete, HttpCode, Param, Post } from '@nestjs/common';
import { z } from 'zod';
import { CurrentUserService } from '../current-user/current-user.service.js';
import type { XpResult } from '../xp/index.js';
import { BlocksService } from './blocks.service.js';

/** Block ids are UUIDs; anything else is a 400 before it reaches the database. */
const blockId = z.uuid({ message: 'id must be a block id (UUID)' });

@Controller('blocks')
export class BlocksController {
  constructor(
    private readonly blocks: BlocksService,
    private readonly currentUser: CurrentUserService,
  ) {}

  /** Tick. 200, not 201: it completes a block, it doesn't create a resource. */
  @Post(':id/complete')
  @HttpCode(200)
  async complete(@Param('id', { schema: blockId }) id: string): Promise<XpResult> {
    return this.blocks.complete(await this.currentUser.id(), id);
  }

  /** Untick. */
  @Delete(':id/complete')
  async uncomplete(@Param('id', { schema: blockId }) id: string): Promise<XpResult> {
    return this.blocks.uncomplete(await this.currentUser.id(), id);
  }
}

import { Body, Controller, Delete, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { CurrentUserService } from '../current-user/current-user.service.js';
import { mondayParam } from '../weeks/monday.js';
import type { BlockResponse } from '../weeks/week.response.js';
import type { XpResult } from '../xp/index.js';
import { blockIdSchema, createBlockSchema, updateBlockSchema, type CreateBlock, type UpdateBlock } from './blocks.schemas.js';
import { BlocksService } from './blocks.service.js';

@Controller()
export class BlocksController {
  constructor(
    private readonly blocks: BlocksService,
    private readonly currentUser: CurrentUserService,
  ) {}

  /** Tick. 200, not 201: it completes a block, it doesn't create a resource. */
  @Post('blocks/:id/complete')
  @HttpCode(200)
  async complete(@Param('id', { schema: blockIdSchema }) id: string): Promise<XpResult> {
    return this.blocks.complete(await this.currentUser.id(), id);
  }

  /** Untick. */
  @Delete('blocks/:id/complete')
  async uncomplete(@Param('id', { schema: blockIdSchema }) id: string): Promise<XpResult> {
    return this.blocks.uncomplete(await this.currentUser.id(), id);
  }

  /** POST /weeks/2026-12-07/blocks { weekday, title, timeLabel?, note?, categoryKey, hours } → 201 */
  @Post('weeks/:monday/blocks')
  async create(
    @Param('monday', { schema: mondayParam }) monday: Date,
    @Body({ schema: createBlockSchema }) body: CreateBlock,
  ): Promise<BlockResponse> {
    return this.blocks.create(await this.currentUser.id(), monday, body);
  }

  /** PATCH /blocks/:id with any of the fields → { block, xp } (XP adjusted if it was ticked). */
  @Patch('blocks/:id')
  async update(
    @Param('id', { schema: blockIdSchema }) id: string,
    @Body({ schema: updateBlockSchema }) body: UpdateBlock,
  ): Promise<{ block: BlockResponse; xp: XpResult }> {
    return this.blocks.update(await this.currentUser.id(), id, body);
  }

  /** DELETE /blocks/:id → its XP goes too, if it was ticked. */
  @Delete('blocks/:id')
  async remove(@Param('id', { schema: blockIdSchema }) id: string): Promise<XpResult> {
    return this.blocks.remove(await this.currentUser.id(), id);
  }
}

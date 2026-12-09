import { Module } from '@nestjs/common';
import { CurrentUserModule } from '../current-user/current-user.module.js';
import { WeeksModule } from '../weeks/weeks.module.js';
import { XpModule } from '../xp/xp.module.js';
import { BlocksController } from './blocks.controller.js';
import { BlocksService } from './blocks.service.js';

@Module({
  imports: [CurrentUserModule, WeeksModule, XpModule],
  controllers: [BlocksController],
  providers: [BlocksService],
})
export class BlocksModule {}

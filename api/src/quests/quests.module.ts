import { Module } from '@nestjs/common';
import { CurrentUserModule } from '../current-user/current-user.module.js';
import { WeeksModule } from '../weeks/weeks.module.js';
import { XpModule } from '../xp/xp.module.js';
import { QuestsController } from './quests.controller.js';
import { QuestsService } from './quests.service.js';

@Module({
  imports: [CurrentUserModule, WeeksModule, XpModule],
  controllers: [QuestsController],
  providers: [QuestsService],
})
export class QuestsModule {}

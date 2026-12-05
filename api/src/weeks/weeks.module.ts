import { Module } from '@nestjs/common';
import { CurrentUserModule } from '../current-user/current-user.module.js';
import { WeeksController } from './weeks.controller.js';
import { WeeksService } from './weeks.service.js';

@Module({
  imports: [CurrentUserModule],
  controllers: [WeeksController],
  providers: [WeeksService],
  exports: [WeeksService],
})
export class WeeksModule {}

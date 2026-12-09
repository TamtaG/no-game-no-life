import { Module } from '@nestjs/common';
import { CurrentUserModule } from '../current-user/current-user.module.js';
import { TemplateController } from './template.controller.js';
import { TemplateService } from './template.service.js';

@Module({
  imports: [CurrentUserModule],
  controllers: [TemplateController],
  providers: [TemplateService],
})
export class TemplateModule {}

import { Module, StandardSchemaValidationPipe } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AttemptsModule } from './attempts/attempts.module.js';
import { AuthModule } from './auth/auth.module.js';
import { BlocksModule } from './blocks/blocks.module.js';
import { MeModule } from './me/me.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { QuestsModule } from './quests/quests.module.js';
import { TemplateModule } from './template/template.module.js';
import { WeeksModule } from './weeks/weeks.module.js';

@Module({
  imports: [PrismaModule, AuthModule, WeeksModule, BlocksModule, QuestsModule, AttemptsModule, MeModule, TemplateModule],
  controllers: [AppController],
  providers: [
    AppService,
    // Validates every @Param/@Body/@Query that declares a { schema } (Zod); invalid input → 400.
    // Registered here (not in main.ts) so e2e tests, which skip main.ts, validate too.
    { provide: APP_PIPE, useClass: StandardSchemaValidationPipe },
  ],
})
export class AppModule {}

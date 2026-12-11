import { Module } from '@nestjs/common';
import { CurrentUserService } from './current-user.service.js';

/** Gives every feature the signed-in user (see CurrentUserService). */
@Module({
  providers: [CurrentUserService],
  exports: [CurrentUserService],
})
export class CurrentUserModule {}

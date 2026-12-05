import { Module } from '@nestjs/common';
import { CurrentUserService } from './current-user.service.js';

/** Temporary stand-in for authentication (see CurrentUserService). Replaced in M2. */
@Module({
  providers: [CurrentUserService],
  exports: [CurrentUserService],
})
export class CurrentUserModule {}

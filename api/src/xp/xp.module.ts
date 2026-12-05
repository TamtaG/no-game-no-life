import { Module } from '@nestjs/common';
import { LedgerService } from './ledger.service.js';

/**
 * Nest wiring for the XP ledger. The pure XP and level functions need no
 * module: import them from './index.js'.
 */
@Module({
  providers: [LedgerService],
  exports: [LedgerService],
})
export class XpModule {}

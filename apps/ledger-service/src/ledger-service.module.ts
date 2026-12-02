import { Module } from '@nestjs/common';
import { LedgerServiceController } from './ledger-service.controller.js';
import { LedgerServiceService } from './ledger-service.service.js';

@Module({
  imports: [],
  controllers: [LedgerServiceController],
  providers: [LedgerServiceService],
})
export class LedgerServiceModule {}

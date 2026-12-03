import { Module } from '@nestjs/common';

import { DatabaseModule } from '../database/database.module.js';

import { LedgerRepository } from './repositories/ledger.repository.js';

import { LedgerConsumerService } from './ledger-consumer.service.js';

@Module({
  imports: [DatabaseModule],

  providers: [LedgerRepository, LedgerConsumerService],
})
export class LedgerModule {}

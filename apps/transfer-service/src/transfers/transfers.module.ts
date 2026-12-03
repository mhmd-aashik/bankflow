import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';

import { DatabaseModule } from '../database/database.module.js';
import { AccountClient } from '../clients/account.client.js';
import { TransfersController } from './transfers.controller.js';
import { TransfersService } from './transfers.service.js';
import { TransferOrchestrator } from './transfer.orchestrator.js';
import { TransferRepository } from './repositories/transfer.repository.js';
import { TransferRecoveryService } from './transfer-recovery.service.js';

@Module({
  imports: [
    DatabaseModule,
    HttpModule.register({
      timeout: 5000,
      maxRedirects: 0,
    }),
  ],
  controllers: [TransfersController],
  providers: [
    TransfersService,
    TransferOrchestrator,
    TransferRepository,
    AccountClient,
    TransferRecoveryService,
  ],
})
export class TransfersModule {}

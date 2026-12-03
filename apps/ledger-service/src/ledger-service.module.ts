import { Module } from '@nestjs/common';
import { LedgerServiceController } from './ledger-service.controller.js';
import { LedgerServiceService } from './ledger-service.service.js';
import { ConfigModule } from '@nestjs/config';
import { LedgerModule } from './ledger/ledger.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,

      envFilePath: 'apps/ledger-service/.env',
    }),

    LedgerModule,
  ],
  controllers: [LedgerServiceController],
  providers: [LedgerServiceService],
})
export class LedgerServiceModule {}

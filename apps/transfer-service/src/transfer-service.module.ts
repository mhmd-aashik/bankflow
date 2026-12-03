import { Module } from '@nestjs/common';
import { TransferServiceController } from './transfer-service.controller.js';
import { TransferServiceService } from './transfer-service.service.js';
import { ConfigModule } from '@nestjs/config';
import { TransfersModule } from './transfers/transfers.module.js';
import { ScheduleModule } from '@nestjs/schedule';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: 'apps/transfer-service/.env',
    }),

    ScheduleModule.forRoot(),

    TransfersModule,
  ],
  controllers: [TransferServiceController],
  providers: [TransferServiceService],
})
export class TransferServiceModule {}

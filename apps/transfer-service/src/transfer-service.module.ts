import { Module } from '@nestjs/common';
import { TransferServiceController } from './transfer-service.controller.js';
import { TransferServiceService } from './transfer-service.service.js';

@Module({
  imports: [],
  controllers: [TransferServiceController],
  providers: [TransferServiceService],
})
export class TransferServiceModule {}

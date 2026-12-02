import { Module } from '@nestjs/common';
import { AccountServiceController } from './account-service.controller.js';
import { AccountServiceService } from './account-service.service.js';

@Module({
  imports: [],
  controllers: [AccountServiceController],
  providers: [AccountServiceService],
})
export class AccountServiceModule {}

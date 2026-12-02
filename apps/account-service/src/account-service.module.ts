import { Module } from '@nestjs/common';
import { AccountServiceController } from './account-service.controller.js';
import { AccountServiceService } from './account-service.service.js';
import { ConfigModule } from '@nestjs/config';
import { AccountsModule } from './accounts/accounts.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    AccountsModule,
  ],
  controllers: [AccountServiceController],
  providers: [AccountServiceService],
})
export class AccountServiceModule {}

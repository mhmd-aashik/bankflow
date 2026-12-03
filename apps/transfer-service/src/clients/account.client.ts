import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';

@Injectable()
export class AccountClient {
  private readonly baseUrl: string;

  constructor(
    private readonly http: HttpService,
    config: ConfigService,
  ) {
    this.baseUrl = config.getOrThrow<string>('ACCOUNT_SERVICE_URL');
  }

  private async executeOperation(
    accountId: string,
    amount: number,
    operationId: string,
    operation: 'debit' | 'credit' | 'refund',
  ) {
    const { data } = await firstValueFrom(
      this.http.post(`${this.baseUrl}/accounts/${accountId}/${operation}`, {
        amount,
        operationId,
      }),
    );

    return data;
  }

  async debit(accountId: string, amount: number, operationId: string) {
    return this.executeOperation(accountId, amount, operationId, 'debit');
  }

  async credit(accountId: string, amount: number, operationId: string) {
    return this.executeOperation(accountId, amount, operationId, 'credit');
  }

  async refund(accountId: string, amount: number, operationId: string) {
    return this.executeOperation(accountId, amount, operationId, 'refund');
  }
}

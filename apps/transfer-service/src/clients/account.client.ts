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

  async debit(accountId: string, amount: number) {
    const { data } = await firstValueFrom(
      this.http.post(`${this.baseUrl}/accounts/${accountId}/debit`, { amount }),
    );

    return data;
  }

  async credit(accountId: string, amount: number) {
    const { data } = await firstValueFrom(
      this.http.post(`${this.baseUrl}/accounts/${accountId}/credit`, {
        amount,
      }),
    );

    return data;
  }

  async refund(accountId: string, amount: number) {
    return this.credit(accountId, amount);
  }
}

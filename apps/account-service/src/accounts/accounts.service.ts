import { Injectable, NotFoundException } from '@nestjs/common';

import { AccountRepository } from './repositories/account.repository.js';
import { CreateAccountDto } from './dto/create-account.dto.js';

@Injectable()
export class AccountsService {
  constructor(private readonly repository: AccountRepository) {}

  async create(dto: CreateAccountDto) {
    return this.repository.create(dto);
  }

  async findAll() {
    return this.repository.findAll();
  }

  async findById(id: string) {
    const account = await this.repository.findById(id);

    if (!account) {
      throw new NotFoundException('Account not found');
    }

    return account;
  }

  async debit(id: string, amount: number, operationId: string) {
    return this.repository.applyOperation(id, amount, operationId, 'DEBIT');
  }

  async credit(id: string, amount: number, operationId: string) {
    return this.repository.applyOperation(id, amount, operationId, 'CREDIT');
  }

  async refund(id: string, amount: number, operationId: string) {
    return this.repository.applyOperation(id, amount, operationId, 'REFUND');
  }
}

import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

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

  async debit(id: string, amount: number) {
    const account = await this.repository.debit(id, amount);

    if (!account) {
      throw new BadRequestException(
        'Account not found or insufficient balance',
      );
    }

    return account;
  }

  async credit(id: string, amount: number) {
    const account = await this.repository.credit(id, amount);

    if (!account) {
      throw new BadRequestException(
        'Account not found or balance limit exceeded',
      );
    }

    return account;
  }
}

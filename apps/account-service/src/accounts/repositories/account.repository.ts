import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
} from '@nestjs/common';
import { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { and, eq, gte, lte, sql } from 'drizzle-orm';

import { DATABASE } from '../../database/database.module.js';
import * as schema from '../../database/schema.js';
import { Account } from '../entities/account.entity.js';

export interface CreateAccountData {
  name: string;
  balance: number;
  currency: string;
}

@Injectable()
export class AccountRepository {
  constructor(
    @Inject(DATABASE)
    private readonly db: NodePgDatabase<typeof schema>,
  ) {}

  async create(data: CreateAccountData): Promise<Account> {
    const [account] = await this.db
      .insert(schema.accounts)
      .values(data)
      .returning();

    return account;
  }

  async findById(id: string): Promise<Account | null> {
    const [account] = await this.db
      .select()
      .from(schema.accounts)
      .where(eq(schema.accounts.id, id))
      .limit(1);

    return account ?? null;
  }

  async findAll(): Promise<Account[]> {
    return this.db.select().from(schema.accounts);
  }

  async applyOperation(
    accountId: string,
    amount: number,
    operationId: string,
    type: 'DEBIT' | 'CREDIT' | 'REFUND',
  ) {
    return this.db.transaction(async (tx) => {
      const [accountExists] = await tx
        .select({ id: schema.accounts.id })
        .from(schema.accounts)
        .where(eq(schema.accounts.id, accountId))
        .limit(1);

      if (!accountExists) {
        throw new BadRequestException('Account not found');
      }

      // 1. Claim the operation ID
      const [operation] = await tx
        .insert(schema.accountOperations)
        .values({
          operationId,
          accountId,
          amount,
          type,
        })
        .onConflictDoNothing({
          target: schema.accountOperations.operationId,
        })
        .returning();

      // 2. Handle duplicate operation
      if (!operation) {
        const [existing] = await tx
          .select()
          .from(schema.accountOperations)
          .where(eq(schema.accountOperations.operationId, operationId))
          .limit(1);

        if (
          !existing ||
          existing.accountId !== accountId.toLowerCase() ||
          existing.amount !== amount ||
          existing.type !== type
        ) {
          throw new ConflictException(
            'Operation ID already used with different data',
          );
        }

        return {
          operationId,
          balance: existing.balanceAfter,
          duplicate: true,
        };
      }

      // 3. Determine the balance change
      const change = type === 'DEBIT' ? -amount : amount;

      const balanceCondition =
        type === 'DEBIT'
          ? gte(schema.accounts.balance, amount)
          : lte(schema.accounts.balance, Number.MAX_SAFE_INTEGER - amount);

      // 4. Atomically update balance
      const [account] = await tx
        .update(schema.accounts)
        .set({
          balance: sql`
            ${schema.accounts.balance} + ${change}
          `,
          updatedAt: new Date(),
        })
        .where(and(eq(schema.accounts.id, accountId), balanceCondition))
        .returning();

      if (!account) {
        throw new BadRequestException(
          'Insufficient balance or balance limit exceeded',
        );
      }

      // 5. Save the operation result
      await tx
        .update(schema.accountOperations)
        .set({
          balanceAfter: account.balance,
        })
        .where(eq(schema.accountOperations.operationId, operationId));

      return {
        operationId,
        balance: account.balance,
        duplicate: false,
      };
    });
  }
}

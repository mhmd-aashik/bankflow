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

// Defines the required data for creating an account.
export interface CreateAccountData {
  name: string;
  balance: number;
  currency: string;
}

// Repository Pattern: Encapsulates account database operations.
@Injectable()
export class AccountRepository {
  constructor(
    // Inject the Drizzle database connection.
    @Inject(DATABASE)
    private readonly db: NodePgDatabase<typeof schema>,
  ) {}

  // Create a new account and return the inserted record.
  async create(data: CreateAccountData): Promise<Account> {
    const [account] = await this.db
      .insert(schema.accounts)
      .values(data)
      .returning();

    return account;
  }

  // Retrieve an account by its unique ID.
  async findById(id: string): Promise<Account | null> {
    const [account] = await this.db
      .select()
      .from(schema.accounts)
      .where(eq(schema.accounts.id, id))
      .limit(1);

    return account ?? null;
  }

  // Retrieve all accounts from the database.
  async findAll(): Promise<Account[]> {
    return this.db.select().from(schema.accounts);
  }

  // Apply an idempotent debit, credit or refund operation.
  async applyOperation(
    accountId: string,
    amount: number,
    operationId: string,
    type: 'DEBIT' | 'CREDIT' | 'REFUND',
  ) {
    // Atomic Transaction: Commit all operations together or roll them back on failure.
    return this.db.transaction(async (tx) => {
      // Verify that the target account exists.
      const [accountExists] = await tx
        .select({ id: schema.accounts.id })
        .from(schema.accounts)
        .where(eq(schema.accounts.id, accountId))
        .limit(1);

      // Reject operations targeting a nonexistent account.
      if (!accountExists) {
        throw new BadRequestException('Account not found');
      }

      // Step 1: Claim the unique operation ID for idempotency.
      const [operation] = await tx
        .insert(schema.accountOperations)
        .values({
          operationId,
          accountId,
          amount,
          type,
        })
        // Race Condition Prevention: Let PostgreSQL reject concurrent duplicate operation IDs.
        .onConflictDoNothing({
          target: schema.accountOperations.operationId,
        })
        .returning();

      // Step 2: Handle duplicate operations without repeating balance changes.
      if (!operation) {
        // Retrieve the previously committed operation.
        const [existing] = await tx
          .select()
          .from(schema.accountOperations)
          .where(eq(schema.accountOperations.operationId, operationId))
          .limit(1);

        // Reject reuse of an operation ID with different transaction data.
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

        // Idempotency: Return the original result without modifying the balance again.
        return {
          operationId,
          balance: existing.balanceAfter,
          duplicate: true,
        };
      }

      // Step 3: Calculate a negative change for debit and positive change for credit or refund.
      const change = type === 'DEBIT' ? -amount : amount;

      // Prevent insufficient balance and JavaScript safe-integer overflow.
      const balanceCondition =
        type === 'DEBIT'
          ? gte(schema.accounts.balance, amount)
          : lte(schema.accounts.balance, Number.MAX_SAFE_INTEGER - amount);

      // Step 4: Atomically update the account balance.
      const [account] = await tx
        .update(schema.accounts)
        .set({
          // Race Condition Prevention: Calculate the balance directly inside PostgreSQL.
          balance: sql`${schema.accounts.balance} + ${change}`,
          updatedAt: new Date(),
        })
        // Race Condition Prevention: Validate the balance within the same UPDATE statement.
        .where(and(eq(schema.accounts.id, accountId), balanceCondition))
        .returning();

      // Reject invalid balance changes and roll back the entire transaction.
      if (!account) {
        throw new BadRequestException(
          'Insufficient balance or balance limit exceeded',
        );
      }

      // Step 5: Persist the resulting balance for future idempotent requests.
      await tx
        .update(schema.accountOperations)
        .set({
          balanceAfter: account.balance,
        })
        .where(eq(schema.accountOperations.operationId, operationId));

      // Return the result of the newly executed operation.
      return {
        operationId,
        balance: account.balance,
        duplicate: false,
      };
    });
  }
}

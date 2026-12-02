import { Inject, Injectable } from '@nestjs/common';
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

  async debit(id: string, amount: number) {
    const [account] = await this.db
      .update(schema.accounts)
      .set({
        balance: sql`${schema.accounts.balance} - ${amount}`,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(schema.accounts.id, id),
          gte(schema.accounts.balance, amount),
        ),
      )
      .returning();
  
    return account ?? null;
  }
  
  async credit(id: string, amount: number) {
    const [account] = await this.db
      .update(schema.accounts)
      .set({
        balance: sql`${schema.accounts.balance} + ${amount}`,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(schema.accounts.id, id),
          lte(
            schema.accounts.balance,
            Number.MAX_SAFE_INTEGER - amount,
          ),
        ),
      )
      .returning();
  
    return account ?? null;
  }
}

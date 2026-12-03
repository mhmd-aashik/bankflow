import {
  pgTable,
  uuid,
  varchar,
  bigint,
  timestamp,
  check,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const accounts = pgTable(
  'accounts',
  {
    id: uuid('id').defaultRandom().primaryKey(),

    name: varchar('name', { length: 100 }).notNull(),

    balance: bigint('balance', { mode: 'number' }).notNull().default(0),

    currency: varchar('currency', { length: 3 }).notNull().default('AED'),

    createdAt: timestamp('created_at').defaultNow().notNull(),

    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [check('balance_non_negative', sql`${table.balance} >= 0`)],
);

export const accountOperations = pgTable('account_operations', {
  operationId: varchar('operation_id', {
    length: 100,
  }).primaryKey(),

  accountId: uuid('account_id')
    .notNull()
    .references(() => accounts.id),

  amount: bigint('amount', {
    mode: 'number',
  }).notNull(),

  type: varchar('type', {
    length: 20,
  }).notNull(),

  balanceAfter: bigint('balance_after', {
    mode: 'number',
  }),

  createdAt: timestamp('created_at').defaultNow().notNull(),
});

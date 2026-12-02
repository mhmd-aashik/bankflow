import { pgTable, uuid, bigint, varchar, timestamp } from 'drizzle-orm/pg-core';

export const ledgerEntries = pgTable('ledger_entries', {
  id: uuid('id').defaultRandom().primaryKey(),

  transferId: uuid('transfer_id').notNull(),

  accountId: uuid('account_id').notNull(),

  amount: bigint('amount', { mode: 'number' }).notNull(),

  type: varchar('type', { length: 20 }).notNull(),

  createdAt: timestamp('created_at').defaultNow().notNull(),
});

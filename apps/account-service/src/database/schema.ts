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

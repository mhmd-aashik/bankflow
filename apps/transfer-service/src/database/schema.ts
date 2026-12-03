import {
  pgTable,
  uuid,
  bigint,
  varchar,
  timestamp,
  pgEnum,
} from 'drizzle-orm/pg-core';

export const transferStatus = pgEnum('transfer_status', [
  'PENDING',
  'DEBITED',
  'CREDITED',
  'COMPLETED',
  'COMPENSATING',
  'COMPENSATED',
  'FAILED',
]);

export const transfers = pgTable('transfers', {
  id: uuid('id').defaultRandom().primaryKey(),

  senderId: uuid('sender_id').notNull(),

  receiverId: uuid('receiver_id').notNull(),

  amount: bigint('amount', { mode: 'number' }).notNull(),

  currency: varchar('currency', { length: 3 }).notNull().default('AED'),

  status: transferStatus('status').default('PENDING').notNull(),

  idempotencyKey: varchar('idempotency_key', {
    length: 100,
  }).unique(),
  
  requestHash: varchar('request_hash', {
    length: 64,
  }),

  createdAt: timestamp('created_at').defaultNow().notNull(),

  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

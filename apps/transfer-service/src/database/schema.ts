import {
  pgTable,
  uuid,
  bigint,
  varchar,
  timestamp,
  pgEnum,
  jsonb,
  integer,
  index,
  text,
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

export const outboxEvents = pgTable(
  'outbox_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),

    aggregateId: uuid('aggregate_id').notNull(),

    eventType: varchar('event_type', {
      length: 100,
    }).notNull(),

    payload: jsonb('payload').$type<Record<string, unknown>>().notNull(),

    status: varchar('status', {
      length: 20,
    })
      .default('PENDING')
      .notNull(),

    attempts: integer('attempts').default(0).notNull(),

    lastError: text('last_error'),

    nextRetryAt: timestamp('next_retry_at').defaultNow().notNull(),

    createdAt: timestamp('created_at').defaultNow().notNull(),

    publishedAt: timestamp('published_at'),
  },
  (table) => [index('outbox_pending_idx').on(table.status, table.nextRetryAt)],
);

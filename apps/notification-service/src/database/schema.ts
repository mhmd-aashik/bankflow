import { pgTable, uuid, varchar, text, timestamp } from 'drizzle-orm/pg-core';

export const notifications = pgTable('notifications', {
  id: uuid('id').defaultRandom().primaryKey(),

  transferId: uuid('transfer_id').notNull(),

  accountId: uuid('account_id').notNull(),

  message: text('message').notNull(),

  status: varchar('status', { length: 20 }).default('PENDING').notNull(),

  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const processedEvents = pgTable('processed_events', {
  eventId: uuid('event_id').primaryKey(),

  processedAt: timestamp('processed_at').defaultNow().notNull(),
});

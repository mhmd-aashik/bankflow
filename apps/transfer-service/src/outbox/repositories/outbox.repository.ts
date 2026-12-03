import { Inject, Injectable } from '@nestjs/common';
import { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { and, eq, lte, asc } from 'drizzle-orm';

import { DATABASE } from '../../database/database.module.js';
import * as schema from '../../database/schema.js';

@Injectable()
export class OutboxRepository {
  constructor(
    @Inject(DATABASE)
    private readonly db: NodePgDatabase<typeof schema>,
  ) {}

  async findPending() {
    return this.db
      .select()
      .from(schema.outboxEvents)
      .where(
        and(
          eq(schema.outboxEvents.status, 'PENDING'),
          lte(schema.outboxEvents.nextRetryAt, new Date()),
        ),
      )
      .orderBy(asc(schema.outboxEvents.createdAt))
      .limit(20);
  }

  async markPublished(id: string) {
    await this.db
      .update(schema.outboxEvents)
      .set({
        status: 'PUBLISHED',
        publishedAt: new Date(),
        lastError: null,
      })
      .where(
        and(
          eq(schema.outboxEvents.id, id),
          eq(schema.outboxEvents.status, 'PENDING'),
        ),
      );
  }

  async markFailure(id: string, attempts: number, error: string) {
    const nextAttempts = attempts + 1;

    const delay = Math.min(1000 * 2 ** nextAttempts, 60000);

    await this.db
      .update(schema.outboxEvents)
      .set({
        attempts: nextAttempts,

        status: nextAttempts >= 10 ? 'FAILED' : 'PENDING',

        lastError: error,

        nextRetryAt: new Date(Date.now() + delay),
      })
      .where(
        and(
          eq(schema.outboxEvents.id, id),
          eq(schema.outboxEvents.status, 'PENDING'),
          eq(schema.outboxEvents.attempts, attempts),
        ),
      );
  }
}

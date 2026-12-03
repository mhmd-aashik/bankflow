import { Inject, Injectable } from '@nestjs/common';

import { NodePgDatabase } from 'drizzle-orm/node-postgres';

import { eq } from 'drizzle-orm';

import { DATABASE } from '../../database/database.module.js';
import * as schema from '../../database/schema.js';

import { TransferCompletedEvent } from '../interfaces/transfer-event.interface.js';

@Injectable()
export class NotificationRepository {
  constructor(
    @Inject(DATABASE)
    private readonly db: NodePgDatabase<typeof schema>,
  ) {}

  async createTransferNotifications(event: TransferCompletedEvent) {
    return this.db.transaction(async (tx) => {
      const [processed] = await tx
        .insert(schema.processedEvents)
        .values({
          eventId: event.eventId,
        })
        .onConflictDoNothing({
          target: schema.processedEvents.eventId,
        })
        .returning();

      if (!processed) {
        return {
          duplicate: true,
        };
      }

      const payload = event.payload;

      const amount = (payload.amount / 100).toFixed(2);

      await tx.insert(schema.notifications).values([
        {
          transferId: payload.transferId,
          accountId: payload.senderId,

          message: `You sent ${payload.currency} ${amount}`,

          status: 'PENDING',
        },
        {
          transferId: payload.transferId,
          accountId: payload.receiverId,

          message: `You received ${payload.currency} ${amount}`,

          status: 'PENDING',
        },
      ]);

      return {
        duplicate: false,
      };
    });
  }

  async findAll() {
    return this.db.select().from(schema.notifications);
  }

  async findByAccountId(accountId: string) {
    return this.db
      .select()
      .from(schema.notifications)
      .where(eq(schema.notifications.accountId, accountId));
  }

  async findPending() {
    return this.db
      .select()
      .from(schema.notifications)
      .where(eq(schema.notifications.status, 'PENDING'))
      .limit(20);
  }

  async markSent(id: string) {
    await this.db
      .update(schema.notifications)
      .set({
        status: 'SENT',
      })
      .where(eq(schema.notifications.id, id));
  }
}

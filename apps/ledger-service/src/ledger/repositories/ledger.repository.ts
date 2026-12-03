import { Inject, Injectable } from '@nestjs/common';

import { NodePgDatabase } from 'drizzle-orm/node-postgres';

import { DATABASE } from '../../database/database.module.js';
import * as schema from '../../database/schema.js';

import { TransferCompletedEvent } from '../interfaces/transfer-event.interface.js';

@Injectable()
export class LedgerRepository {
  constructor(
    @Inject(DATABASE)
    private readonly db: NodePgDatabase<typeof schema>,
  ) {}

  async recordTransfer(event: TransferCompletedEvent) {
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

      await tx.insert(schema.ledgerEntries).values([
        {
          transferId: payload.transferId,
          accountId: payload.senderId,
          amount: payload.amount,
          type: 'DEBIT',
        },
        {
          transferId: payload.transferId,
          accountId: payload.receiverId,
          amount: payload.amount,
          type: 'CREDIT',
        },
      ]);

      return {
        duplicate: false,
      };
    });
  }

  async findAll() {
    return this.db.select().from(schema.ledgerEntries);
  }
}

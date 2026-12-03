import { Inject, Injectable } from '@nestjs/common';
import { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { and, asc, eq, inArray, lt } from 'drizzle-orm';

import { DATABASE, DATABASE_POOL } from '../../database/database.module.js';
import * as schema from '../../database/schema.js';
import { CreateTransferDto } from '../dto/create-transfer.dto.js';
import { Pool } from 'pg';

type TransferStatus = (typeof schema.transferStatus.enumValues)[number];

@Injectable()
export class TransferRepository {
  constructor(
    @Inject(DATABASE)
    private readonly db: NodePgDatabase<typeof schema>,

    @Inject(DATABASE_POOL)
    private readonly pool: Pool,
  ) {}

  async create(
    data: CreateTransferDto,
    idempotencyKey: string,
    requestHash: string,
  ) {
    const [transfer] = await this.db
      .insert(schema.transfers)
      .values({
        ...data,
        status: 'PENDING',
        idempotencyKey,
        requestHash,
      })
      .returning()
      .onConflictDoNothing({
        target: schema.transfers.idempotencyKey,
      });

    return transfer;
  }

  async updateStatus(id: string, status: TransferStatus) {
    const [transfer] = await this.db
      .update(schema.transfers)
      .set({
        status,
        updatedAt: new Date(),
      })
      .where(eq(schema.transfers.id, id))
      .returning();

    return transfer;
  }

  async findById(id: string) {
    const [transfer] = await this.db
      .select()
      .from(schema.transfers)
      .where(eq(schema.transfers.id, id))
      .limit(1);

    return transfer ?? null;
  }

  async findAll() {
    return this.db.select().from(schema.transfers);
  }

  async findByIdempotencyKey(key: string) {
    const [transfer] = await this.db
      .select()
      .from(schema.transfers)
      .where(eq(schema.transfers.idempotencyKey, key))
      .limit(1);

    return transfer ?? null;
  }

  async findRecoverableTransfers() {
    const cutoff = new Date(Date.now() - 30_000);

    return this.db
      .select()
      .from(schema.transfers)
      .where(
        and(
          inArray(schema.transfers.status, [
            'PENDING',
            'DEBITED',
            'CREDITED',
            'COMPENSATING',
          ]),
          lt(schema.transfers.updatedAt, cutoff),
        ),
      )
      .orderBy(asc(schema.transfers.updatedAt))
      .limit(20);
  }

  async transition(
    id: string,
    expectedStatus: TransferStatus,
    nextStatus: TransferStatus,
  ) {
    const [transfer] = await this.db
      .update(schema.transfers)
      .set({
        status: nextStatus,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(schema.transfers.id, id),
          eq(schema.transfers.status, expectedStatus),
        ),
      )
      .returning();

    if (!transfer) {
      throw new Error(`Invalid transition: ${expectedStatus} -> ${nextStatus}`);
    }

    return transfer;
  }

  async withTransferLock<T>(
    transferId: string,
    callback: () => Promise<T>,
  ): Promise<T | null> {
    const client = await this.pool.connect();

    let acquired = false;
    let destroy = false;

    try {
      const result = await client.query(
        `SELECT pg_try_advisory_lock(
          hashtextextended($1::text, 0)
        ) AS acquired`,
        [transferId],
      );

      acquired = result.rows[0].acquired;

      if (!acquired) {
        return null;
      }

      return await callback();
    } finally {
      try {
        if (acquired) {
          await client.query(
            `SELECT pg_advisory_unlock(
              hashtextextended($1::text, 0)
            )`,
            [transferId],
          );
        }
      } catch {
        destroy = true;
      } finally {
        client.release(destroy);
      }
    }
  }

  async completeWithOutbox(transferId: string) {
    return this.db.transaction(async (tx) => {
      const [transfer] = await tx
        .update(schema.transfers)
        .set({
          status: 'COMPLETED',
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(schema.transfers.id, transferId),
            eq(schema.transfers.status, 'CREDITED'),
          ),
        )
        .returning();

      if (!transfer) {
        throw new Error('Transfer cannot be completed');
      }

      await tx.insert(schema.outboxEvents).values({
        aggregateId: transfer.id,
        eventType: 'transfer.completed',
        payload: {
          transferId: transfer.id,
          senderId: transfer.senderId,
          receiverId: transfer.receiverId,
          amount: transfer.amount,
          currency: transfer.currency,
          completedAt: new Date().toISOString(),
        },
      });

      return transfer;
    });
  }
}

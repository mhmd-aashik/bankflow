import { Inject, Injectable } from '@nestjs/common';
import { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { eq } from 'drizzle-orm';

import { DATABASE } from '../../database/database.module.js';
import * as schema from '../../database/schema.js';
import { CreateTransferDto } from '../dto/create-transfer.dto.js';

type TransferStatus = (typeof schema.transferStatus.enumValues)[number];

@Injectable()
export class TransferRepository {
  constructor(
    @Inject(DATABASE)
    private readonly db: NodePgDatabase<typeof schema>,
  ) {}

  async create(data: CreateTransferDto) {
    const [transfer] = await this.db
      .insert(schema.transfers)
      .values({
        ...data,
        status: 'PENDING',
      })
      .returning();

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
}

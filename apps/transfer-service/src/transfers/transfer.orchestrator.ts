import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';

import { TransferRepository } from './repositories/transfer.repository.js';
import { AccountClient } from '../clients/account.client.js';
import { CreateTransferDto } from './dto/create-transfer.dto.js';

@Injectable()
export class TransferOrchestrator {
  private readonly logger = new Logger(TransferOrchestrator.name);

  constructor(
    private readonly repository: TransferRepository,
    private readonly accountClient: AccountClient,
  ) {}

  async execute(dto: CreateTransferDto) {
    // Step 1: Create transfer
    const transfer = await this.repository.create(dto);

    this.logger.log(`${transfer.id}: PENDING`);

    try {
      // Step 2: Debit sender
      await this.accountClient.debit(dto.senderId, dto.amount);

      await this.repository.updateStatus(transfer.id, 'DEBITED');

      this.logger.log(`${transfer.id}: DEBITED`);

      // Step 3: Credit receiver
      await this.accountClient.credit(dto.receiverId, dto.amount);

      await this.repository.updateStatus(transfer.id, 'CREDITED');

      this.logger.log(`${transfer.id}: CREDITED`);

      // Ledger integration will be added later.

      // Step 4: Complete transfer
      const completed = await this.repository.updateStatus(
        transfer.id,
        'COMPLETED',
      );

      this.logger.log(`${transfer.id}: COMPLETED`);

      return completed;
    } catch (error) {
      this.logger.error(
        `Transfer ${transfer.id} interrupted`,
        error instanceof Error ? error.stack : undefined,
      );

      throw new ServiceUnavailableException({
        message: 'Transfer interrupted; reconciliation required',
        transferId: transfer.id,
      });
    }
  }
}

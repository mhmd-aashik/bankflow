import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';

import { isAxiosError } from 'axios';

import { TransferRepository } from './repositories/transfer.repository.js';
import { AccountClient } from '../clients/account.client.js';
import { transfers } from '../database/schema.js';

// Coordinates distributed transfers using the Saga Orchestration pattern.
@Injectable()
export class TransferOrchestrator {
  private readonly logger = new Logger(TransferOrchestrator.name);

  constructor(
    private readonly repository: TransferRepository,
    private readonly accountClient: AccountClient,
  ) {}

  async execute(transfer: typeof transfers.$inferSelect) {
    // Create a transfer record with the initial PENDING status.
    const dto = transfer;

    this.logger.log(`${transfer.id}: PENDING`);

    // Step 1: Deduct money from the sender's account.
    try {
      await this.accountClient.debit(
        dto.senderId,
        dto.amount,
        `${transfer.id}:debit`,
      );
    } catch (error) {
      // Mark the transfer as FAILED if the debit is definitively rejected.
      if (this.isDefinitiveRejection(error)) {
        return this.repository.updateStatus(transfer.id, 'FAILED');
      }

      // Require reconciliation when the debit outcome is uncertain.
      return this.interrupted(transfer.id);
    }

    // Persist the successful debit checkpoint.
    await this.repository.updateStatus(transfer.id, 'DEBITED');

    this.logger.log(`${transfer.id}: DEBITED`);

    // Step 2: Deposit money into the receiver's account.
    try {
      await this.accountClient.credit(
        dto.receiverId,
        dto.amount,
        `${transfer.id}:credit`,
      );
    } catch (error) {
      // Compensate the sender's debit if the credit is definitively rejected.
      if (this.isDefinitiveRejection(error)) {
        return this.compensate(transfer.id, dto.senderId, dto.amount);
      }

      // Avoid refunding when the receiver may already have been credited.
      return this.interrupted(transfer.id);
    }

    // Persist the successful credit checkpoint.
    await this.repository.updateStatus(transfer.id, 'CREDITED');

    this.logger.log(`${transfer.id}: CREDITED`);

    // Step 3: Mark the transfer as successfully completed.
    const completed = await this.repository.updateStatus(
      transfer.id,
      'COMPLETED',
    );

    this.logger.log(`${transfer.id}: COMPLETED`);

    return completed;
  }

  // Execute a compensating transaction to reverse the sender's debit.
  private async compensate(
    transferId: string,
    senderId: string,
    amount: number,
  ) {
    // Persist the COMPENSATING status before initiating the refund.
    await this.repository.updateStatus(transferId, 'COMPENSATING');

    this.logger.warn(`${transferId}: COMPENSATING`);

    // Refund the previously deducted amount to the sender.
    try {
      await this.accountClient.refund(senderId, amount, `${transferId}:refund`);
    } catch {
      // Require reconciliation to avoid potentially duplicate refunds.
      return this.interrupted(transferId);
    }

    // Mark the transfer as COMPENSATED after a successful refund.
    const compensated = await this.repository.updateStatus(
      transferId,
      'COMPENSATED',
    );

    this.logger.log(`${transferId}: COMPENSATED`);

    return compensated;
  }

  // Treat HTTP 400 as a definitive rejection assuming no balance mutation occurred.
  private isDefinitiveRejection(error: unknown): boolean {
    return isAxiosError(error) && error.response?.status === 400;
  }

  // Throw HTTP 503 when the transaction outcome requires reconciliation.
  private interrupted(transferId: string): never {
    this.logger.error(`${transferId}: Reconciliation required`);

    throw new ServiceUnavailableException({
      message: 'Transfer outcome requires reconciliation',
      transferId,
    });
  }
}

import {
  Injectable,
  Logger,
  ServiceUnavailableException,
  NotFoundException,
} from '@nestjs/common';

import { isAxiosError } from 'axios';

import { transfers } from '../database/schema.js';
import { TransferRepository } from './repositories/transfer.repository.js';
import { AccountClient } from '../clients/account.client.js';

// Infer the Transfer type directly from the Drizzle database schema.
type Transfer = typeof transfers.$inferSelect;

// Saga Orchestration: Coordinate distributed financial operations.
@Injectable()
export class TransferOrchestrator {
  private readonly logger = new Logger(TransferOrchestrator.name);

  constructor(
    private readonly repository: TransferRepository,
    private readonly accountClient: AccountClient,
  ) {}

  // Execute or resume an existing transfer.
  async execute(transfer: Transfer) {
    // Race Condition Prevention: Acquire a transfer-level lock before execution.
    const result = await this.repository.withTransferLock(transfer.id, () =>
      this.resume(transfer.id),
    );

    // Return the current transfer state if execution does not acquire the lock.
    if (!result) {
      return this.repository.findById(transfer.id);
    }

    return result;
  }

  // Checkpoint-Aware Execution: Resume the Saga from its last persisted status.
  private async resume(transferId: string) {
    // Retrieve the latest persisted transfer state.
    let transfer = await this.repository.findById(transferId);

    if (!transfer) {
      throw new NotFoundException('Transfer not found');
    }

    this.logger.log(`${transfer.id}: Resuming from ${transfer.status}`);

    // State Machine: Continue execution until the Saga reaches a terminal state.
    while (true) {
      switch (transfer.status) {
        // Checkpoint PENDING: Execute or safely retry the sender debit.
        case 'PENDING':
          transfer = await this.debit(transfer);
          break;

        // Checkpoint DEBITED: Skip the debit and proceed to the receiver credit.
        case 'DEBITED':
          transfer = await this.credit(transfer);
          break;

        // Checkpoint CREDITED: Finalize the transfer without repeating financial operations.
        case 'CREDITED':
          transfer = await this.repository.transition(
            transfer.id,
            'CREDITED',
            'COMPLETED',
          );
          break;

        // Checkpoint COMPENSATING: Resume the sender refund operation.
        case 'COMPENSATING':
          transfer = await this.refund(transfer);
          break;

        // Terminal States: Stop execution and return the existing transfer.
        case 'COMPLETED':
        case 'COMPENSATED':
        case 'FAILED':
          this.logger.log(`${transfer.id}: ${transfer.status}`);

          return transfer;

        // Reject unsupported Saga states.
        default:
          throw new Error('Unsupported transfer status');
      }
    }
  }

  // Saga Step 1: Deduct the transfer amount from the sender.
  private async debit(transfer: Transfer) {
    if (process.env.SIMULATE_CRASH === 'true') {
      this.logger.error('Simulating crash after debit');

      process.exit(1);
    }

    try {
      await this.accountClient.debit(
        transfer.senderId,
        transfer.amount,

        // Idempotency: Reuse the same operation ID to prevent duplicate debits.
        `${transfer.id}:debit`,
      );
    } catch (error) {
      // Mark the Saga as FAILED when the debit is definitively rejected.
      if (this.isDefinitiveRejection(error)) {
        return this.repository.transition(transfer.id, 'PENDING', 'FAILED');
      }

      // Preserve the current checkpoint when the debit outcome is uncertain.
      return this.interrupted(transfer.id);
    }

    // Checkpoint Persistence: Record the successful debit before proceeding.
    return this.repository.transition(transfer.id, 'PENDING', 'DEBITED');
  }

  // Saga Step 2: Credit the transfer amount to the receiver.
  private async credit(transfer: Transfer) {
    try {
      await this.accountClient.credit(
        transfer.receiverId,
        transfer.amount,

        // Idempotency: Reuse the same operation ID to prevent duplicate credits.
        `${transfer.id}:credit`,
      );
    } catch (error) {
      // Compensating Transaction: Initiate a refund when the credit is definitively rejected.
      if (this.isDefinitiveRejection(error)) {
        return this.repository.transition(
          transfer.id,
          'DEBITED',
          'COMPENSATING',
        );
      }

      // Preserve the DEBITED checkpoint when the credit outcome is uncertain.
      return this.interrupted(transfer.id);
    }

    // Checkpoint Persistence: Record the successful receiver credit.
    return this.repository.transition(transfer.id, 'DEBITED', 'CREDITED');
  }

  // Compensating Transaction: Reverse the previously successful sender debit.
  private async refund(transfer: Transfer) {
    try {
      await this.accountClient.refund(
        transfer.senderId,
        transfer.amount,

        // Idempotency: Reuse the same operation ID to prevent duplicate refunds.
        `${transfer.id}:refund`,
      );
    } catch {
      // Preserve the COMPENSATING checkpoint so recovery can safely retry the refund.
      return this.interrupted(transfer.id);
    }

    // Checkpoint Persistence: Mark the Saga as successfully compensated.
    return this.repository.transition(
      transfer.id,
      'COMPENSATING',
      'COMPENSATED',
    );
  }

  // Failure Classification: Treat HTTP 400 as definitive rejection if no balance mutation occurred.
  private isDefinitiveRejection(error: unknown): boolean {
    return isAxiosError(error) && error.response?.status === 400;
  }

  // Recovery Handling: Interrupt execution without discarding the persisted checkpoint.
  private interrupted(transferId: string): never {
    this.logger.warn(`${transferId}: Recovery required`);

    // Return HTTP 503 to indicate that the transfer requires recovery.
    throw new ServiceUnavailableException({
      message: 'Transfer interrupted',
      transferId,
    });
  }
}

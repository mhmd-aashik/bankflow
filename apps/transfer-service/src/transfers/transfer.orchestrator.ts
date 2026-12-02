import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';

import { isAxiosError } from 'axios';

import { TransferRepository } from './repositories/transfer.repository.js';
import { AccountClient } from '../clients/account.client.js';
import { CreateTransferDto } from './dto/create-transfer.dto.js';

/**
 * Saga Orchestrator
 *
 * Coordinates a distributed money transfer across services.
 *
 * Successful flow:
 * PENDING → DEBITED → CREDITED → COMPLETED
 *
 * Compensation flow:
 * PENDING → DEBITED → COMPENSATING → COMPENSATED
 *
 * If the transaction outcome is uncertain, reconciliation
 * is required before retrying or compensating.
 */
@Injectable()
export class TransferOrchestrator {
  // Logger for tracking the transfer lifecycle.
  private readonly logger = new Logger(TransferOrchestrator.name);

  constructor(
    // Manages transfer persistence and status updates.
    private readonly repository: TransferRepository,

    // Handles communication with the Account Service.
    private readonly accountClient: AccountClient,
  ) {}

  async execute(dto: CreateTransferDto) {
    // Create a transfer record before performing
    // any financial operations.
    const transfer = await this.repository.create(dto);

    this.logger.log(`${transfer.id}: PENDING`);

    // ==========================================
    // Step 1: Debit the sender's account
    // ==========================================

    try {
      // Deduct the transfer amount from the sender.
      await this.accountClient.debit(dto.senderId, dto.amount);
    } catch (error) {
      // If the debit was definitively rejected,
      // mark the transfer as FAILED.
      //
      // Example: insufficient balance, provided
      // the Account Service guarantees no debit occurred.
      if (this.isDefinitiveRejection(error)) {
        return this.repository.updateStatus(transfer.id, 'FAILED');
      }

      // A timeout or network failure does not guarantee
      // that the debit failed.
      //
      // The Account Service may have deducted the money
      // before the connection was interrupted.
      //
      // Do not retry or refund blindly.
      return this.interrupted(transfer.id);
    }

    // Persist the successful debit operation.
    await this.repository.updateStatus(transfer.id, 'DEBITED');

    this.logger.log(`${transfer.id}: DEBITED`);

    // ==========================================
    // Step 2: Credit the receiver's account
    // ==========================================

    try {
      // Add the transfer amount to the receiver.
      await this.accountClient.credit(dto.receiverId, dto.amount);
    } catch (error) {
      // If the credit was definitively rejected,
      // reverse the previous successful debit.
      //
      // This is a Saga compensating transaction.
      if (this.isDefinitiveRejection(error)) {
        return this.compensate(transfer.id, dto.senderId, dto.amount);
      }

      // If the credit outcome is uncertain, do not refund.
      //
      // The receiver may already have received the money.
      // Refunding now could incorrectly increase
      // the total account balances.
      return this.interrupted(transfer.id);
    }

    // Persist the successful credit operation.
    await this.repository.updateStatus(transfer.id, 'CREDITED');

    this.logger.log(`${transfer.id}: CREDITED`);

    // ==========================================
    // Step 3: Complete the transfer
    // ==========================================

    // Both debit and credit operations succeeded.
    // Mark the entire Saga as completed.
    const completed = await this.repository.updateStatus(
      transfer.id,
      'COMPLETED',
    );

    this.logger.log(`${transfer.id}: COMPLETED`);

    return completed;
  }

  /**
   * Compensating transaction
   *
   * Reverses a successful debit when the subsequent
   * credit operation has definitively failed.
   *
   * Unlike a traditional database rollback,
   * compensation is a separate business operation.
   */
  private async compensate(
    transferId: string,
    senderId: string,
    amount: number,
  ) {
    // Persist the compensation state before refunding.
    await this.repository.updateStatus(transferId, 'COMPENSATING');

    this.logger.warn(`${transferId}: COMPENSATING`);

    try {
      // Return the deducted money to the sender.
      await this.accountClient.refund(senderId, amount);
    } catch {
      // The refund may have failed or succeeded
      // without returning a response.
      //
      // Reconciliation is required before retrying
      // to prevent duplicate refunds.
      return this.interrupted(transferId);
    }

    // Refund succeeded. Mark the Saga as compensated.
    const compensated = await this.repository.updateStatus(
      transferId,
      'COMPENSATED',
    );

    this.logger.log(`${transferId}: COMPENSATED`);

    return compensated;
  }

  /**
   * Determines whether an error represents
   * a definitive business rejection.
   *
   * This assumes the Account Service returns HTTP 400
   * only when no financial mutation has occurred.
   */
  private isDefinitiveRejection(error: unknown): boolean {
    return isAxiosError(error) && error.response?.status === 400;
  }

  /**
   * Handles uncertain transaction outcomes.
   *
   * Preserves the last persisted transfer status
   * and returns HTTP 503 to the caller.
   *
   * A reconciliation process must determine
   * the actual outcome before further operations.
   *
   * The 'never' return type indicates that this
   * method always throws an exception.
   */
  private interrupted(transferId: string): never {
    this.logger.error(`${transferId}: Reconciliation required`);

    throw new ServiceUnavailableException({
      message: 'Transfer outcome requires reconciliation',
      transferId,
    });
  }
}

import { Injectable, Logger } from '@nestjs/common';

import { Cron } from '@nestjs/schedule';

import { TransferRepository } from './repositories/transfer.repository.js';
import { TransferOrchestrator } from './transfer.orchestrator.js';

@Injectable()
export class TransferRecoveryService {
  private readonly logger = new Logger(TransferRecoveryService.name);

  private running = false;

  constructor(
    private readonly repository: TransferRepository,
    private readonly orchestrator: TransferOrchestrator,
  ) {}

  @Cron('*/10 * * * * *')
  async recover() {
    if (this.running) {
      return;
    }

    this.running = true;

    try {
      const transfers = await this.repository.findRecoverableTransfers();

      if (!transfers.length) {
        return;
      }

      this.logger.log(`Found ${transfers.length} recoverable transfers`);

      for (const transfer of transfers) {
        try {
          await this.orchestrator.execute(transfer);
        } catch (error) {
          this.logger.warn(`Recovery failed: ${transfer.id}`);
        }
      }
    } catch (error) {
      this.logger.error(
        'Recovery scan failed',
        error instanceof Error ? error.stack : undefined,
      );
    } finally {
      this.running = false;
    }
  }
}

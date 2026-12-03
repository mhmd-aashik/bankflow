import { Injectable, Logger } from '@nestjs/common';

import { Cron } from '@nestjs/schedule';

import { MailService } from '../mail/mail.service.js';

import { NotificationRepository } from './repositories/notification.repository.js';

@Injectable()
export class NotificationDeliveryService {
  private readonly logger = new Logger(NotificationDeliveryService.name);

  private running = false;

  constructor(
    private readonly repository: NotificationRepository,
    private readonly mailService: MailService,
  ) {}

  @Cron('*/5 * * * * *')
  async deliverNotifications() {
    if (this.running) return;

    this.running = true;

    try {
      const notifications = await this.repository.findPending();

      for (const notification of notifications) {
        try {
          const email = `${notification.accountId}@bankflow.test`;

          await this.mailService.send(
            email,
            'BankFlow - Transfer Notification',
            notification.message,
          );

          await this.repository.markSent(notification.id);

          this.logger.log(`Email sent to ${email}`);
        } catch (error) {
          this.logger.error(
            `Email delivery failed: ${notification.id}`,
            error instanceof Error ? error.message : String(error),
          );
        }
      }
    } catch (error) {
      this.logger.error(
        'Notification delivery worker failed',
        error instanceof Error ? error.message : String(error),
      );
    } finally {
      this.running = false;
    }
  }
}

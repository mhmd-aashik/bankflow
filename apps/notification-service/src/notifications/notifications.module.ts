import { Module } from '@nestjs/common';

import { DatabaseModule } from '../database/database.module.js';

import { NotificationRepository } from './repositories/notification.repository.js';

import { NotificationConsumerService } from './notification-consumer.service.js';
import { MailModule } from '../mail/mail.module.js';
import { NotificationDeliveryService } from './notification-delivery.service.js';

@Module({
  imports: [DatabaseModule, MailModule],

  providers: [
    NotificationRepository,
    NotificationConsumerService,
    NotificationDeliveryService,
  ],
})
export class NotificationsModule {}

import { Module } from '@nestjs/common';

import { DatabaseModule } from '../database/database.module.js';

import { NotificationRepository } from './repositories/notification.repository.js';

import { NotificationConsumerService } from './notification-consumer.service.js';

@Module({
  imports: [DatabaseModule],

  providers: [NotificationRepository, NotificationConsumerService],
})
export class NotificationsModule {}

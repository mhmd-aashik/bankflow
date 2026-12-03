import { Module } from '@nestjs/common';

import { DatabaseModule } from '../database/database.module.js';
import { OutboxRepository } from './repositories/outbox.repository.js';
import { OutboxPublisherService } from './outbox-publisher.service.js';

@Module({
  imports: [DatabaseModule],

  providers: [OutboxRepository, OutboxPublisherService],
})
export class OutboxModule {}

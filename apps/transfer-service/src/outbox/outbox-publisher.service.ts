import {
  Injectable,
  Logger,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';

import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';

import {
  connect,
  AmqpConnectionManager,
  ChannelWrapper,
} from 'amqp-connection-manager';

import { OutboxRepository } from './repositories/outbox.repository.js';
import { ConfirmChannel } from 'amqplib';

@Injectable()
export class OutboxPublisherService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(OutboxPublisherService.name);

  private connection!: AmqpConnectionManager;
  private channel!: ChannelWrapper;

  private running = false;

  constructor(
    private readonly config: ConfigService,
    private readonly repository: OutboxRepository,
  ) {}

  onModuleInit() {
    this.connection = connect([this.config.getOrThrow<string>('RABBITMQ_URL')]);

    this.connection.on('connect', () => {
      this.logger.log('RabbitMQ connected');
    });

    this.connection.on('disconnect', () => {
      this.logger.warn('RabbitMQ disconnected');
    });

    this.channel = this.connection.createChannel({
      confirm: true,
      publishTimeout: 5000,

      setup: async (channel: ConfirmChannel) => {
        await channel.assertExchange('bankflow.events', 'topic', {
          durable: true,
        });

        await channel.assertExchange('bankflow.dlx', 'direct', {
          durable: true,
        });

        const queues = ['bankflow.ledger', 'bankflow.notifications'];

        for (const queue of queues) {
          const dlq = `${queue}.dlq`;

          await channel.assertQueue(dlq, {
            durable: true,
          });

          await channel.bindQueue(dlq, 'bankflow.dlx', dlq);

          await channel.assertQueue(queue, {
            durable: true,
            arguments: {
              'x-dead-letter-exchange': 'bankflow.dlx',

              'x-dead-letter-routing-key': dlq,
            },
          });

          await channel.bindQueue(
            queue,
            'bankflow.events',
            'transfer.completed',
          );
        }

        this.logger.log('RabbitMQ topology ready');
      },
    });
  }

  @Cron('*/5 * * * * *')
  async publishPendingEvents() {
    if (this.running) {
      return;
    }

    this.running = true;

    try {
      const events = await this.repository.findPending();

      for (const event of events) {
        try {
          if (!this.connection.isConnected()) {
            throw new Error('RabbitMQ unavailable');
          }

          await this.channel.publish(
            'bankflow.events',
            event.eventType,

            Buffer.from(
              JSON.stringify({
                eventId: event.id,
                eventType: event.eventType,
                payload: event.payload,
              }),
            ),

            {
              persistent: true,
              contentType: 'application/json',
              messageId: event.id,
            },
          );

          await this.repository.markPublished(event.id);

          this.logger.log(`Published event: ${event.id}`);
        } catch (error) {
          const message =
            error instanceof Error ? error.message : String(error);

          await this.repository.markFailure(event.id, event.attempts, message);

          this.logger.warn(`Publishing failed: ${event.id}`);
        }
      }
    } catch (error) {
      this.logger.error(
        'Outbox publisher failed',
        error instanceof Error ? error.stack : undefined,
      );
    } finally {
      this.running = false;
    }
  }

  async onModuleDestroy() {
    await this.channel?.close();
    await this.connection?.close();
  }
}

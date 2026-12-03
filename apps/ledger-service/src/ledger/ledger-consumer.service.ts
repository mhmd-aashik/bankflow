import {
  Injectable,
  Logger,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';

import { ConfigService } from '@nestjs/config';
import { isUUID } from 'class-validator';

import {
  connect,
  AmqpConnectionManager,
  ChannelWrapper,
} from 'amqp-connection-manager';

import { LedgerRepository } from './repositories/ledger.repository.js';

import { TransferCompletedEvent } from './interfaces/transfer-event.interface.js';
import { ConfirmChannel } from 'amqplib';

@Injectable()
export class LedgerConsumerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(LedgerConsumerService.name);

  private connection!: AmqpConnectionManager;
  private channel!: ChannelWrapper;

  constructor(
    private readonly config: ConfigService,
    private readonly repository: LedgerRepository,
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
      setup: async (channel: ConfirmChannel) => {
        await channel.assertExchange('bankflow.events', 'topic', {
          durable: true,
        });

        await channel.assertExchange('bankflow.dlx', 'direct', {
          durable: true,
        });

        await channel.assertQueue('bankflow.ledger.dlq', { durable: true });

        await channel.bindQueue(
          'bankflow.ledger.dlq',
          'bankflow.dlx',
          'bankflow.ledger.dlq',
        );

        await channel.assertQueue('bankflow.ledger', {
          durable: true,

          arguments: {
            'x-dead-letter-exchange': 'bankflow.dlx',

            'x-dead-letter-routing-key': 'bankflow.ledger.dlq',
          },
        });

        await channel.bindQueue(
          'bankflow.ledger',
          'bankflow.events',
          'transfer.completed',
        );

        await channel.prefetch(10);

        await channel.consume(
          'bankflow.ledger',

          async (message) => {
            if (!message) {
              return;
            }

            try {
              const event: unknown = JSON.parse(message.content.toString());

              this.validateEvent(event);

              const result = await this.repository.recordTransfer(event);

              this.logger.log(
                result.duplicate
                  ? `Duplicate ignored: ${event.eventId}`
                  : `Ledger recorded: ${event.eventId}`,
              );

              channel.ack(message);
            } catch (error) {
              this.logger.error(
                'Ledger processing failed',
                error instanceof Error ? error.message : String(error),
              );

              channel.nack(message, false, false);
            }
          },

          {
            noAck: false,
          },
        );

        this.logger.log('Listening to bankflow.ledger');
      },
    });
  }

  private validateEvent(
    event: unknown,
  ): asserts event is TransferCompletedEvent {
    const value = event as TransferCompletedEvent;

    if (
      !value ||
      value.eventType !== 'transfer.completed' ||
      !isUUID(value.eventId) ||
      !value.payload ||
      !isUUID(value.payload.transferId) ||
      !isUUID(value.payload.senderId) ||
      !isUUID(value.payload.receiverId) ||
      value.payload.senderId === value.payload.receiverId ||
      !Number.isSafeInteger(value.payload.amount) ||
      value.payload.amount <= 0 ||
      value.payload.currency !== 'AED' ||
      typeof value.payload.completedAt !== 'string' ||
      !Number.isFinite(Date.parse(value.payload.completedAt))
    ) {
      throw new Error('Invalid transfer event');
    }
  }

  async onModuleDestroy() {
    await this.channel?.close();
    await this.connection?.close();
  }
}

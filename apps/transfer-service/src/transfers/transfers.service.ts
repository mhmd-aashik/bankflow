import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';

import { CreateTransferDto } from './dto/create-transfer.dto.js';
import { TransferOrchestrator } from './transfer.orchestrator.js';
import { TransferRepository } from './repositories/transfer.repository.js';
import { generateRequestHash } from '../utils/request-hash.js';

@Injectable()
export class TransfersService {
  constructor(
    private readonly orchestrator: TransferOrchestrator,
    private readonly repository: TransferRepository,
  ) {}

  async create(dto: CreateTransferDto, idempotencyKey: string) {
    if (dto.senderId.toLowerCase() === dto.receiverId.toLowerCase()) {
      throw new BadRequestException('Sender and receiver cannot be the same');
    }

    const requestHash = generateRequestHash(dto);

    const transfer = await this.repository.create(
      dto,
      idempotencyKey,
      requestHash,
    );

    if (transfer) {
      return this.orchestrator.execute(transfer);
    }

    const existing = await this.repository.findByIdempotencyKey(idempotencyKey);

    if (!existing) {
      throw new ConflictException('Unable to resolve existing transfer');
    }

    if (existing.requestHash !== requestHash) {
      throw new ConflictException(
        'Idempotency key already used with different data',
      );
    }

    return existing;
  }

  async findAll() {
    return this.repository.findAll();
  }

  async findById(id: string) {
    const transfer = await this.repository.findById(id);

    if (!transfer) {
      throw new NotFoundException('Transfer not found');
    }

    return transfer;
  }
}

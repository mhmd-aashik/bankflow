import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';

import { CreateTransferDto } from './dto/create-transfer.dto.js';
import { TransferOrchestrator } from './transfer.orchestrator.js';
import { TransferRepository } from './repositories/transfer.repository.js';

@Injectable()
export class TransfersService {
  constructor(
    private readonly orchestrator: TransferOrchestrator,
    private readonly repository: TransferRepository,
  ) {}

  async create(dto: CreateTransferDto) {
    if (dto.senderId === dto.receiverId) {
      throw new BadRequestException('Sender and receiver cannot be the same');
    }

    return this.orchestrator.execute(dto);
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

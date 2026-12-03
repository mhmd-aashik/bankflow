import { createHash } from 'node:crypto';
import { CreateTransferDto } from '../transfers/dto/create-transfer.dto.js';

export function generateRequestHash(
  dto: CreateTransferDto,
): string {
  const payload = JSON.stringify({
    senderId: dto.senderId.toLowerCase(),
    receiverId: dto.receiverId.toLowerCase(),
    amount: dto.amount,
    currency: dto.currency,
  });

  return createHash('sha256')
    .update(payload)
    .digest('hex');
}
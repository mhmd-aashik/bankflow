import { IsUUID, IsInt, Min, Max, IsIn } from 'class-validator';

export class CreateTransferDto {
  @IsUUID()
  senderId: string;

  @IsUUID()
  receiverId: string;

  @IsInt()
  @Min(1)
  @Max(Number.MAX_SAFE_INTEGER)
  amount: number;

  @IsIn(['AED'])
  currency: string;
}

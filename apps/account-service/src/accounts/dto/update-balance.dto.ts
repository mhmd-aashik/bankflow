import {
  IsInt,
  Min,
  Max,
  IsNotEmpty,
  IsString,
  MaxLength,
} from 'class-validator';

export class UpdateBalanceDto {
  @IsInt()
  @Min(1)
  @Max(Number.MAX_SAFE_INTEGER)
  amount: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  operationId: string;
}

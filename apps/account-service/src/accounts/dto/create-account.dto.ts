import {
  IsString,
  IsInt,
  IsNotEmpty,
  Min,
  Max,
  MaxLength,
  IsIn,
} from 'class-validator';

export class CreateAccountDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @IsInt()
  @Min(0)
  @Max(Number.MAX_SAFE_INTEGER)
  balance: number;

  @IsIn(['AED'])
  currency: string;
}

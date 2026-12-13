import { PartialType } from '@nestjs/mapped-types';
import { Transform } from 'class-transformer';
import {
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  IsUrl,
  MaxLength,
  Min,
} from 'class-validator';
import { ExpenseCategory, ExpenseStatus } from '@lumi/shared';

export class CreateExpenseDto {
  @IsString()
  @IsIn(Object.values(ExpenseCategory))
  category: string;

  @IsNumber()
  @IsPositive()
  amount: number;

  @Transform(({ value }) => (value === '' ? undefined : value))
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @IsDateString()
  date: string;

  @Transform(({ value }) => (value === '' ? null : value))
  @IsOptional()
  @IsUUID()
  projectId?: string | null;

  @IsOptional()
  @IsIn(Object.values(ExpenseStatus))
  status?: string;

  @Transform(({ value }) => (value === '' ? undefined : value))
  @IsOptional()
  @IsString()
  @MaxLength(120)
  payeeName?: string;

  @Transform(({ value }) => (value === '' ? undefined : value))
  @IsOptional()
  @IsUrl({ require_tld: false })
  @MaxLength(1000)
  receiptUrl?: string;
}

export class UpdateExpenseDto extends PartialType(CreateExpenseDto) {
  @IsOptional()
  @IsInt()
  @Min(1)
  version?: number;
}

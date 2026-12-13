import { PartialType } from '@nestjs/mapped-types';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMinSize,
  Equals,
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { ProposalStatus } from '@lumi/shared';

export class ProposalItemDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name: string;

  @Transform(({ value }) => (value === '' ? null : value))
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string | null;

  @IsNumber()
  @IsPositive()
  unitPrice: number;

  @IsInt()
  @Min(1)
  @Max(10_000)
  quantity: number;

  @IsOptional()
  @IsBoolean()
  isOptional?: boolean;

  @IsOptional()
  @IsBoolean()
  isSelected?: boolean;
}

export class CreateProposalDto {
  @IsUUID()
  clientId: string;

  @Transform(({ value }) => (value === '' ? null : value))
  @IsOptional()
  @IsUUID()
  projectId?: string | null;

  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title: string;

  @Transform(({ value }) => (value === '' ? null : value))
  @IsOptional()
  @IsDateString()
  validUntil?: string | null;

  @Transform(({ value }) => (value === '' ? null : value))
  @IsOptional()
  @IsString()
  @MaxLength(10_000)
  contractTerms?: string | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  depositPercent?: number;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ProposalItemDto)
  items: ProposalItemDto[];
}

export class UpdateProposalDto extends PartialType(CreateProposalDto) {}

export class ListProposalsQueryDto {
  @IsOptional()
  @IsIn(Object.values(ProposalStatus))
  status?: string;

  @IsOptional()
  @IsUUID()
  clientId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  search?: string;
}

export class AcceptProposalDto {
  @IsArray()
  @IsString({ each: true })
  selectedOptionalItemIds: string[];

  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(150)
  signedByName: string;

  @IsBoolean()
  @Equals(true, { message: 'You must agree to the contract terms' })
  agreedToTerms: boolean;
}

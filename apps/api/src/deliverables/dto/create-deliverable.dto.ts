import { OmitType, PartialType } from '@nestjs/mapped-types';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  IsUrl,
  MaxLength,
  Min,
} from 'class-validator';
import { DeliverableStage, DeliverableType } from '@lumi/shared';

export class CreateDeliverableDto {
  @IsUUID()
  projectId: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title: string;

  @IsIn(Object.values(DeliverableType))
  type: string;

  @IsOptional()
  @IsIn(Object.values(DeliverableStage))
  stage?: string;

  @Transform(({ value }) => (value === '' ? null : value))
  @IsOptional()
  @IsUUID()
  assigneeId?: string | null;

  @Transform(({ value }) => (value === '' ? null : value))
  @IsOptional()
  @IsDateString()
  dueDate?: string | null;

  @Transform(({ value }) => (value === '' ? null : value))
  @IsOptional()
  @IsUrl({ require_tld: false })
  @MaxLength(1000)
  deliveryUrl?: string | null;

  @Transform(({ value }) => (value === '' ? null : value))
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  position?: number;
}

export class UpdateDeliverableDto extends PartialType(
  OmitType(CreateDeliverableDto, ['projectId'] as const),
) {}

export class ListDeliverablesQueryDto {
  @IsOptional()
  @IsUUID()
  projectId?: string;

  @IsOptional()
  @IsIn(Object.values(DeliverableStage))
  stage?: string;

  @IsOptional()
  @IsString()
  assigneeId?: string;

  @Transform(({ value }) => value === 'true' || value === true)
  @IsOptional()
  @IsBoolean()
  unassignedOnly?: boolean;

  @IsOptional()
  @IsIn(Object.values(DeliverableType))
  type?: string;

  @Transform(({ value }) => value === 'true' || value === true)
  @IsOptional()
  @IsBoolean()
  overdueOnly?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  search?: string;
}

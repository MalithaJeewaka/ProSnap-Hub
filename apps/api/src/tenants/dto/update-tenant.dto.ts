import { IsBoolean, IsEnum, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { Plan } from '@prisma/client';

export class UpdateTenantDto {
  @IsOptional()
  @IsEnum(Plan)
  subscriptionPlan?: Plan;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1_000_000)
  maxUsers?: number;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  maxStorage?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  name?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsInt()
  @Min(1)
  version?: number;
}

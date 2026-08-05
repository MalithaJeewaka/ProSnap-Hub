import { IsEnum, IsInt, IsOptional, IsString, Min } from 'class-validator';
import { Plan } from '@prisma/client';

export class UpdateTenantDto {
  @IsOptional()
  @IsEnum(Plan)
  subscriptionPlan?: Plan;

  @IsOptional()
  @IsInt()
  @Min(1)
  maxUsers?: number;

  @IsOptional()
  @IsString()
  maxStorage?: string;
  
  @IsOptional()
  @IsString()
  name?: string;
}

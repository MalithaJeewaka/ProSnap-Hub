import { PartialType } from '@nestjs/mapped-types';
import { CreateShootDto } from './create-shoot.dto';
import { IsEnum, IsOptional } from 'class-validator';
import { ShootStatus } from '@prisma/client';

export class UpdateShootDto extends PartialType(CreateShootDto) {
  @IsEnum(ShootStatus)
  @IsOptional()
  status?: ShootStatus;
}

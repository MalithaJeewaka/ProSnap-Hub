import { PartialType } from '@nestjs/mapped-types';
import { IsInt, IsOptional, Min } from 'class-validator';
import { CreateShootDto } from './create-shoot.dto';

export class UpdateShootDto extends PartialType(CreateShootDto) {
  @IsOptional()
  @IsInt()
  @Min(1)
  version?: number;
}

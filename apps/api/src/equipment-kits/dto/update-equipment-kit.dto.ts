import { PartialType } from '@nestjs/mapped-types';
import { IsInt, IsOptional, Min } from 'class-validator';
import { CreateEquipmentKitDto } from './create-equipment-kit.dto';

export class UpdateEquipmentKitDto extends PartialType(CreateEquipmentKitDto) {
  @IsOptional()
  @IsInt()
  @Min(1)
  version?: number;
}

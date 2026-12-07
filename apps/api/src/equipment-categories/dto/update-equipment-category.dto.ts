import { PartialType } from '@nestjs/mapped-types';
import { IsInt, IsOptional, Min } from 'class-validator';
import { CreateEquipmentCategoryDto } from './create-equipment-category.dto';

export class UpdateEquipmentCategoryDto extends PartialType(CreateEquipmentCategoryDto) {
  @IsOptional()
  @IsInt()
  @Min(1)
  version?: number;
}

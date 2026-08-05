import { IsNotEmpty, IsOptional, IsString, IsArray, ArrayUnique } from 'class-validator';

export class CreateEquipmentKitDto {
  @IsNotEmpty()
  @IsString()
  name: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @ArrayUnique()
  equipmentIds?: string[];
}

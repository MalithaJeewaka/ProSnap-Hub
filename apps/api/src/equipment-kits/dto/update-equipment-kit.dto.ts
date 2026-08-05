import { PartialType } from '@nestjs/mapped-types';
import { CreateEquipmentKitDto } from './create-equipment-kit.dto';

export class UpdateEquipmentKitDto extends PartialType(CreateEquipmentKitDto) {}

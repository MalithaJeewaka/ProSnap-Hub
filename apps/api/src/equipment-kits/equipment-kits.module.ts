import { Module } from '@nestjs/common';
import { EquipmentKitsService } from './equipment-kits.service';
import { EquipmentKitsController } from './equipment-kits.controller';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [EquipmentKitsController],
  providers: [EquipmentKitsService],
  exports: [EquipmentKitsService],
})
export class EquipmentKitsModule {}

import { Module } from '@nestjs/common';
import { EquipmentCategoriesService } from './equipment-categories.service';
import { EquipmentCategoriesController } from './equipment-categories.controller';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [EquipmentCategoriesController],
  providers: [EquipmentCategoriesService],
  exports: [EquipmentCategoriesService],
})
export class EquipmentCategoriesModule {}

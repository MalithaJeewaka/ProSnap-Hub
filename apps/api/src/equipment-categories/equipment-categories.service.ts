import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateEquipmentCategoryDto } from './dto/create-equipment-category.dto';
import { UpdateEquipmentCategoryDto } from './dto/update-equipment-category.dto';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class EquipmentCategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(createDto: CreateEquipmentCategoryDto, tenantId: string) {
    return this.prisma.equipmentCategory.create({
      data: {
        ...createDto,
        tenantId,
      },
    });
  }

  async findAll(tenantId: string) {
    return this.prisma.equipmentCategory.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
      include: {
        _count: {
          select: { equipment: true },
        },
      },
    });
  }

  async findOne(id: string, tenantId: string) {
    const category = await this.prisma.equipmentCategory.findFirst({
      where: { id, tenantId },
      include: {
        equipment: true,
      },
    });

    if (!category) {
      throw new NotFoundException(`Equipment category with ID ${id} not found`);
    }

    return category;
  }

  async update(id: string, updateDto: UpdateEquipmentCategoryDto, tenantId: string) {
    await this.findOne(id, tenantId); // Ensure existence and ownership

    return this.prisma.equipmentCategory.update({
      where: { id },
      data: updateDto,
    });
  }

  async remove(id: string, tenantId: string) {
    await this.findOne(id, tenantId);

    return this.prisma.equipmentCategory.delete({
      where: { id },
    });
  }
}

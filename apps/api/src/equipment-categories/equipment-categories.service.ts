import { Injectable, NotFoundException } from '@nestjs/common';
import { assertOptimisticVersion } from '../common/utils/pagination.util';
import { PrismaService } from '../prisma/prisma.service';
import { CreateEquipmentCategoryDto } from './dto/create-equipment-category.dto';
import { UpdateEquipmentCategoryDto } from './dto/update-equipment-category.dto';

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
      take: 100,
      include: {
        _count: {
          select: { equipment: { where: { deletedAt: null } } },
        },
      },
    });
  }

  async findOne(id: string, tenantId: string) {
    const category = await this.prisma.equipmentCategory.findFirst({
      where: { id, tenantId },
      include: {
        equipment: { where: { deletedAt: null } },
      },
    });

    if (!category) {
      throw new NotFoundException(`Equipment category with ID ${id} not found`);
    }

    return category;
  }

  async update(id: string, updateDto: UpdateEquipmentCategoryDto, tenantId: string) {
    const existing = await this.findOne(id, tenantId);
    assertOptimisticVersion(existing.version, updateDto.version, 'EquipmentCategory');

    const { version: _ignoredVersion, ...rest } = updateDto;

    return this.prisma.equipmentCategory.update({
      where: { id },
      data: {
        ...rest,
        version: { increment: 1 },
      },
    });
  }

  async remove(id: string, tenantId: string) {
    await this.findOne(id, tenantId);

    return this.prisma.equipmentCategory.delete({
      where: { id },
    });
  }
}

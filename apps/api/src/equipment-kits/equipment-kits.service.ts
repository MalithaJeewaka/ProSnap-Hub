import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateEquipmentKitDto } from './dto/create-equipment-kit.dto';
import { UpdateEquipmentKitDto } from './dto/update-equipment-kit.dto';
import { EquipmentStatus } from '@prisma/client';

@Injectable()
export class EquipmentKitsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(createDto: CreateEquipmentKitDto, tenantId: string) {
    const { equipmentIds, ...data } = createDto;

    // Verify all equipment belongs to tenant
    if (equipmentIds && equipmentIds.length > 0) {
      const count = await this.prisma.equipment.count({
        where: {
          id: { in: equipmentIds },
          tenantId,
        },
      });
      if (count !== equipmentIds.length) {
        throw new BadRequestException('One or more equipment items not found or do not belong to this tenant');
      }
    }

    return this.prisma.equipmentKit.create({
      data: {
        ...data,
        tenantId,
        items: {
          create: equipmentIds?.map((id) => ({ equipmentId: id })),
        },
      },
      include: {
        items: {
          include: { equipment: true },
        },
      },
    });
  }

  async findAll(tenantId: string) {
    return this.prisma.equipmentKit.findMany({
      where: { tenantId },
      include: {
        items: {
          include: { equipment: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string, tenantId: string) {
    const kit = await this.prisma.equipmentKit.findFirst({
      where: { id, tenantId },
      include: {
        items: {
          include: { equipment: true },
        },
      },
    });

    if (!kit) {
      throw new NotFoundException(`Kit not found`);
    }

    return kit;
  }

  async update(id: string, updateDto: UpdateEquipmentKitDto, tenantId: string) {
    await this.findOne(id, tenantId);
    
    const { equipmentIds, ...data } = updateDto;

    return this.prisma.$transaction(async (tx) => {
      // 1. Update basic info
      let kit = await tx.equipmentKit.update({
        where: { id },
        data: data,
      });

      // 2. Update Items if provided
      if (equipmentIds) {
        // Wipe existing items
        await tx.kitItem.deleteMany({ where: { kitId: id } });
        
        // Add new items
        await tx.equipmentKit.update({
            where: { id },
            data: {
                items: {
                    create: equipmentIds.map(eqId => ({ equipmentId: eqId }))
                }
            }
        });
      }

      return this.prisma.equipmentKit.findUnique({
          where: { id },
          include: { items: { include: { equipment: true } } }
      });
    });
  }

  async remove(id: string, tenantId: string) {
    await this.findOne(id, tenantId);
    return this.prisma.equipmentKit.delete({
      where: { id },
    });
  }

  // Action: Check Out Kit
  async checkOut(id: string, tenantId: string, shootId?: string, userId?: string, dueAt?: Date) {
    const kit = await this.findOne(id, tenantId);
    
    if (kit.items.length === 0) {
        throw new BadRequestException('This kit has no items');
    }

    // Check availability of ALL items
    const unavailableItems = kit.items.filter(
        item => item.equipment.status !== EquipmentStatus.AVAILABLE
    );

    if (unavailableItems.length > 0) {
        const names = unavailableItems.map(i => i.equipment.name).join(', ');
        throw new ConflictException(`Cannot checkout kit. The following items are not available: ${names}`);
    }

    // Proceed to checkout all
    return this.prisma.$transaction(async (tx) => {
        const assignments: any[] = []; // Explicitly type as any[] or EquipmentAssignment[]
        for (const item of kit.items) {
             const assignment = await tx.equipmentAssignment.create({
                data: {
                    equipmentId: item.equipmentId,
                    shootId,
                    userId,
                    dueAt,
                    checkedOutAt: new Date(),
                }
             });
             
             await tx.equipment.update({
                 where: { id: item.equipmentId },
                 data: { status: EquipmentStatus.IN_USE }
             });

             assignments.push(assignment);
        }
        return assignments;
    });
  }
}

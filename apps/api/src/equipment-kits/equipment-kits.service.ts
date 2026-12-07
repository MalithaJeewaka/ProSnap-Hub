import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EquipmentStatus } from '@prisma/client';
import { assertOptimisticVersion } from '../common/utils/pagination.util';
import { PrismaService } from '../prisma/prisma.service';
import { CreateEquipmentKitDto } from './dto/create-equipment-kit.dto';
import { UpdateEquipmentKitDto } from './dto/update-equipment-kit.dto';

@Injectable()
export class EquipmentKitsService {
  constructor(private readonly prisma: PrismaService) {}

  private async assertEquipmentIdsBelongToTenant(
    equipmentIds: string[] | undefined,
    tenantId: string,
  ): Promise<void> {
    if (!equipmentIds || equipmentIds.length === 0) return;
    const uniqueIds = Array.from(new Set(equipmentIds));
    const count = await this.prisma.equipment.count({
      where: {
        id: { in: uniqueIds },
        tenantId,
      },
    });
    if (count !== uniqueIds.length) {
      throw new BadRequestException(
        'One or more equipment items were not found or do not belong to this studio',
      );
    }
  }

  private async assertCheckoutTargetsOwnership(
    tenantId: string,
    shootId?: string,
    userId?: string,
  ): Promise<void> {
    if (!shootId && !userId) {
      throw new BadRequestException('Must assign kit checkout to either a Shoot or a Staff member');
    }
    if (shootId) {
      const shoot = await this.prisma.shoot.findFirst({
        where: { id: shootId, project: { tenantId } },
        select: { id: true },
      });
      if (!shoot) {
        throw new BadRequestException('Target shoot not found in this studio');
      }
    }
    if (userId) {
      const user = await this.prisma.user.findFirst({
        where: { id: userId, tenantId },
        select: { id: true },
      });
      if (!user) {
        throw new BadRequestException('Target user not found in this studio');
      }
    }
  }

  async create(createDto: CreateEquipmentKitDto, tenantId: string) {
    const { equipmentIds, ...data } = createDto;
    await this.assertEquipmentIdsBelongToTenant(equipmentIds, tenantId);

    return this.prisma.equipmentKit.create({
      data: {
        ...data,
        tenantId,
        items: equipmentIds
          ? {
              create: equipmentIds.map((eqId) => ({ equipmentId: eqId })),
            }
          : undefined,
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
      where: { tenantId, deletedAt: null },
      take: 100,
      include: {
        items: {
          where: { equipment: { deletedAt: null } },
          include: { equipment: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string, tenantId: string) {
    const kit = await this.prisma.equipmentKit.findFirst({
      where: { id, tenantId, deletedAt: null },
      include: {
        items: {
          where: { equipment: { deletedAt: null } },
          include: { equipment: true },
        },
      },
    });

    if (!kit) {
      throw new NotFoundException('Kit not found');
    }

    return kit;
  }

  async update(id: string, updateDto: UpdateEquipmentKitDto, tenantId: string) {
    const existing = await this.findOne(id, tenantId);
    assertOptimisticVersion(existing.version, updateDto.version, 'EquipmentKit');
    const { equipmentIds, version: _ignoredVersion, ...data } = updateDto;
    await this.assertEquipmentIdsBelongToTenant(equipmentIds, tenantId);

    return this.prisma.$transaction(async (tx) => {
      await tx.equipmentKit.update({
        where: { id },
        data: {
          ...data,
          version: { increment: 1 },
        },
      });

      if (equipmentIds) {
        await tx.kitItem.deleteMany({ where: { kitId: id } });
        if (equipmentIds.length > 0) {
          await tx.kitItem.createMany({
            data: equipmentIds.map((eqId) => ({ kitId: id, equipmentId: eqId })),
          });
        }
      }

      // Read through `tx` (not `this.prisma`) so uncommitted kit items are accurately returned
      return tx.equipmentKit.findUniqueOrThrow({
        where: { id },
        include: { items: { include: { equipment: true } } },
      });
    });
  }

  async remove(id: string, tenantId: string) {
    await this.findOne(id, tenantId);
    return this.prisma.equipmentKit.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  async checkOut(
    id: string,
    tenantId: string,
    shootId?: string,
    userId?: string,
    dueAt?: Date,
  ) {
    const kit = await this.findOne(id, tenantId);

    if (kit.items.length === 0) {
      throw new BadRequestException('This kit has no equipment items');
    }

    await this.assertCheckoutTargetsOwnership(tenantId, shootId, userId);

    if (dueAt && Number.isNaN(dueAt.getTime())) {
      throw new BadRequestException('Invalid due date');
    }

    const unavailableItems = kit.items.filter(
      (item) => item.equipment.status !== EquipmentStatus.AVAILABLE,
    );
    if (unavailableItems.length > 0) {
      const names = unavailableItems.map((i) => i.equipment.name).join(', ');
      throw new ConflictException(
        `Cannot checkout kit. The following items are not available: ${names}`,
      );
    }

    const equipmentIds = kit.items.map((item) => item.equipmentId);
    const now = new Date();

    return this.prisma.$transaction(async (tx) => {
      // Atomic bulk claim preventing TOCTOU double-booking across concurrent kit/item checkouts
      const claimed = await tx.equipment.updateMany({
        where: {
          id: { in: equipmentIds },
          tenantId,
          status: EquipmentStatus.AVAILABLE,
        },
        data: { status: EquipmentStatus.IN_USE },
      });

      if (claimed.count !== equipmentIds.length) {
        throw new ConflictException(
          'One or more items in this kit were just checked out by another user',
        );
      }

      await tx.equipmentAssignment.createMany({
        data: equipmentIds.map((equipmentId) => ({
          equipmentId,
          shootId,
          userId,
          dueAt,
          checkedOutAt: now,
        })),
      });

      return tx.equipmentAssignment.findMany({
        where: {
          equipmentId: { in: equipmentIds },
          checkedOutAt: now,
        },
      });
    });
  }
}

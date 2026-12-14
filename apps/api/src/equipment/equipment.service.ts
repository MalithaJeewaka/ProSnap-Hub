import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EquipmentStatus, Prisma } from '@prisma/client';
import {
  assertOptimisticVersion,
  formatMaybePaginated,
  ListQueryOptions,
  resolvePaginationParams,
} from '../common/utils/pagination.util';
import { PrismaService } from '../prisma/prisma.service';
import { SAFE_USER_SELECT } from '../users/users.service';
import { CreateEquipmentDto, ReportMaintenanceDto } from './dto/create-equipment.dto';
import { UpdateEquipmentDto } from './dto/update-equipment.dto';

@Injectable()
export class EquipmentService {
  constructor(private readonly prisma: PrismaService) {}

  private async assertCategoryOwnership(categoryId: string, tenantId: string): Promise<void> {
    const category = await this.prisma.equipmentCategory.findFirst({
      where: { id: categoryId, tenantId },
      select: { id: true },
    });
    if (!category) {
      throw new BadRequestException('Invalid equipment category for this studio');
    }
  }

  private async assertCheckoutTargetsOwnership(
    tenantId: string,
    shootId?: string,
    userId?: string,
  ): Promise<void> {
    if (!shootId && !userId) {
      throw new BadRequestException('Must assign checkout to either a Shoot or a Staff member');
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

  async create(createDto: CreateEquipmentDto, tenantId: string) {
    await this.assertCategoryOwnership(createDto.categoryId, tenantId);
    const { purchaseDate, ...rest } = createDto;

    return this.prisma.equipment.create({
      data: {
        ...rest,
        purchaseDate: purchaseDate ? new Date(purchaseDate) : undefined,
        tenantId,
        status: createDto.status || EquipmentStatus.AVAILABLE,
      },
    });
  }

  async findAll(tenantId: string, query?: ListQueryOptions, assignedUserId?: string) {
    const pagination = resolvePaginationParams(query);
    const where: Prisma.EquipmentWhereInput = {
      tenantId,
      ...(assignedUserId
        ? {
            assignments: {
              some: {
                checkedInAt: null,
                deletedAt: null,
                OR: [
                  { userId: assignedUserId },
                  {
                    shoot: {
                      assignments: { some: { userId: assignedUserId, deletedAt: null } },
                    },
                  },
                ],
              },
            },
          }
        : {}),
    };

    if (pagination.search) {
      where.OR = [
        { name: { contains: pagination.search, mode: 'insensitive' } },
        { brand: { contains: pagination.search, mode: 'insensitive' } },
        { model: { contains: pagination.search, mode: 'insensitive' } },
        { serialNumber: { contains: pagination.search, mode: 'insensitive' } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.equipment.findMany({
        where,
        include: {
          category: true,
          assignments: {
            where: { checkedInAt: null, deletedAt: null },
            include: {
              shoot: true,
              user: { select: SAFE_USER_SELECT },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: pagination.skip,
        take: pagination.take,
      }),
      pagination.isPaginated ? this.prisma.equipment.count({ where }) : Promise.resolve(0),
    ]);

    return formatMaybePaginated(items, total, pagination);
  }

  async findOne(id: string, tenantId: string, assignedUserId?: string) {
    const equipment = await this.prisma.equipment.findFirst({
      where: { id, tenantId },
      include: {
        category: true,
        assignments: {
          where: { deletedAt: null },
          orderBy: { checkedOutAt: 'desc' },
          take: 5,
          include: {
            shoot: {
              include: assignedUserId
                ? {
                    assignments: {
                      where: { userId: assignedUserId, deletedAt: null },
                      select: { id: true },
                    },
                  }
                : undefined,
            },
            user: { select: SAFE_USER_SELECT },
          },
        },
      },
    });

    if (!equipment) {
      throw new NotFoundException('Equipment not found');
    }

    if (assignedUserId) {
      const hasAssignedAccess = equipment.assignments.some(
        (a: any) =>
          !a.checkedInAt &&
          (a.userId === assignedUserId || (a.shoot?.assignments?.length ?? 0) > 0),
      );
      if (!hasAssignedAccess) {
        throw new ForbiddenException('You do not have access to this equipment');
      }
    }

    return equipment;
  }

  async update(id: string, updateDto: UpdateEquipmentDto, tenantId: string) {
    const existing = await this.findOne(id, tenantId);
    assertOptimisticVersion(existing.version, updateDto.version, 'Equipment');

    if (updateDto.categoryId) {
      await this.assertCategoryOwnership(updateDto.categoryId, tenantId);
    }

    const { purchaseDate, version: _ignoredVersion, ...rest } = updateDto;

    return this.prisma.equipment.update({
      where: { id },
      data: {
        ...rest,
        ...(purchaseDate !== undefined
          ? { purchaseDate: purchaseDate ? new Date(purchaseDate) : null }
          : {}),
        version: { increment: 1 },
      },
    });
  }

  async remove(id: string, tenantId: string) {
    await this.findOne(id, tenantId);
    return this.prisma.equipment.delete({
      where: { id },
    });
  }

  async checkOut(
    id: string,
    tenantId: string,
    shootId?: string,
    userId?: string,
    dueAt?: Date,
    assignedUserId?: string,
  ) {
    if (assignedUserId) {
      if (!shootId) {
        throw new ForbiddenException('Freelancers can only check out equipment for an assigned shoot');
      }
      const shootAssignment = await this.prisma.assignment.findFirst({
        where: { shootId, userId: assignedUserId, deletedAt: null, shoot: { project: { tenantId } } },
        select: { id: true },
      });
      if (!shootAssignment) {
        throw new ForbiddenException('You are not assigned to this shoot');
      }
    }
    await this.findOne(id, tenantId);
    await this.assertCheckoutTargetsOwnership(tenantId, shootId, userId);

    if (dueAt && Number.isNaN(dueAt.getTime())) {
      throw new BadRequestException('Invalid checkout due date');
    }

    return this.prisma.$transaction(async (tx) => {
      // Atomic compare-and-set to eliminate TOCTOU double-booking races
      const claimed = await tx.equipment.updateMany({
        where: {
          id,
          tenantId,
          status: EquipmentStatus.AVAILABLE,
        },
        data: { status: EquipmentStatus.IN_USE },
      });

      if (claimed.count === 0) {
        throw new ConflictException('Equipment is not currently available for checkout');
      }

      await tx.equipmentAssignment.create({
        data: {
          equipmentId: id,
          shootId,
          userId,
          dueAt,
          checkedOutAt: new Date(),
        },
      });

      return tx.equipment.findUniqueOrThrow({ where: { id } });
    });
  }

  async checkIn(
    id: string,
    tenantId: string,
    status: EquipmentStatus = EquipmentStatus.AVAILABLE,
    assignedUserId?: string,
  ) {
    await this.findOne(id, tenantId, assignedUserId);

    return this.prisma.$transaction(async (tx) => {
      // Close all open assignments for this item in case of historical duplicates
      await tx.equipmentAssignment.updateMany({
        where: { equipmentId: id, checkedInAt: null },
        data: { checkedInAt: new Date() },
      });

      return tx.equipment.update({
        where: { id },
        data: { status },
      });
    });
  }

  async getCalendarEvents(tenantId: string, startStr?: string, endStr?: string) {
    const whereClause: Prisma.EquipmentAssignmentWhereInput = {
      deletedAt: null,
      equipment: {
        tenantId,
        deletedAt: null,
      },
    };

    if (startStr && endStr) {
      const start = new Date(startStr);
      const end = new Date(endStr);
      if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
        throw new BadRequestException('Invalid calendar date range');
      }

      whereClause.OR = [
        { checkedOutAt: { gte: start, lte: end } },
        { checkedInAt: { gte: start, lte: end } },
        {
          checkedOutAt: { lt: start },
          OR: [{ checkedInAt: { gt: end } }, { checkedInAt: null }],
        },
      ];
    }

    return this.prisma.equipmentAssignment.findMany({
      where: whereClause,
      include: {
        equipment: true,
        shoot: true,
        user: { select: SAFE_USER_SELECT },
      },
      orderBy: { checkedOutAt: 'desc' },
      take: 500,
    });
  }

  async reportIssue(
    equipmentId: string,
    tenantId: string,
    userId: string,
    data: ReportMaintenanceDto,
  ) {
    await this.findOne(equipmentId, tenantId);

    return this.prisma.$transaction(async (tx) => {
      const log = await tx.maintenanceLog.create({
        data: {
          equipmentId,
          reportedByUserId: userId,
          type: data.type,
          description: data.description,
          cost: data.cost,
          status: 'OPEN',
        },
      });

      await tx.equipment.update({
        where: { id: equipmentId },
        data: { status: EquipmentStatus.MAINTENANCE },
      });

      return log;
    });
  }

  async getMaintenanceHistory(equipmentId: string, tenantId: string) {
    await this.findOne(equipmentId, tenantId);

    return this.prisma.maintenanceLog.findMany({
      where: { equipmentId },
      include: { reportedByUser: { select: SAFE_USER_SELECT } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async resolveIssue(logId: string, tenantId: string) {
    const log = await this.prisma.maintenanceLog.findFirst({
      where: {
        id: logId,
        equipment: { tenantId },
      },
    });
    if (!log) {
      throw new NotFoundException('Maintenance Log not found');
    }

    return this.prisma.$transaction(async (tx) => {
      const updatedLog = await tx.maintenanceLog.update({
        where: { id: logId },
        data: {
          status: 'RESOLVED',
          resolvedAt: new Date(),
        },
      });

      await tx.equipment.update({
        where: { id: log.equipmentId },
        data: { status: EquipmentStatus.AVAILABLE },
      });

      return updatedLog;
    });
  }

  async getUsageStats(id: string, tenantId: string) {
    const equipment = await this.prisma.equipment.findFirst({
      where: { id, tenantId },
      include: {
        assignments: { where: { checkedInAt: { not: null }, deletedAt: null } },
        maintenanceLogs: true,
      },
    });

    if (!equipment) {
      throw new NotFoundException('Equipment not found');
    }

    const now = new Date();
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(now.getDate() - 30);

    const daysOut = equipment.assignments.reduce((acc, assignment) => {
      const out = new Date(assignment.checkedOutAt);
      const inDate = new Date(assignment.checkedInAt!);

      if (inDate < thirtyDaysAgo) return acc;

      const start = out < thirtyDaysAgo ? thirtyDaysAgo : out;
      const diffTime = Math.abs(inDate.getTime() - start.getTime());
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      return acc + diffDays;
    }, 0);

    const clampedDaysOut = Math.min(30, daysOut);
    const utilizationRate = Math.min(100, Math.round((clampedDaysOut / 30) * 100));

    const totalMaintenanceCost = equipment.maintenanceLogs.reduce((acc, log) => {
      return acc + (log.cost ? Number(log.cost) : 0);
    }, 0);

    return {
      totalAssignments: equipment.assignments.length,
      utilizationRate30d: utilizationRate,
      totalMaintenanceCost,
      reliabilityScore: Math.max(0, 100 - equipment.maintenanceLogs.length * 10),
      daysOutLast30: clampedDaysOut,
    };
  }

  async getAvailability(
    tenantId: string,
    startStr: string,
    endStr: string,
    excludeShootId?: string,
  ) {
    const newStart = new Date(startStr);
    const newEnd = new Date(endStr);
    if (Number.isNaN(newStart.getTime()) || Number.isNaN(newEnd.getTime())) {
      throw new BadRequestException('Invalid start or end timestamp');
    }

    const [equipmentList, kits] = await Promise.all([
      this.prisma.equipment.findMany({
        where: { tenantId },
        include: {
          category: { select: { id: true, name: true } },
          assignments: {
            where: { checkedInAt: null },
            include: {
              shoot: { select: { id: true, title: true } },
              user: { select: SAFE_USER_SELECT },
            },
          },
        },
        orderBy: { name: 'asc' },
      }),
      this.prisma.equipmentKit.findMany({
        where: { tenantId },
        include: {
          items: {
            include: {
              equipment: { select: { id: true, name: true } },
            },
          },
        },
        orderBy: { name: 'asc' },
      }),
    ]);

    const equipmentAvailability = equipmentList.map((item) => {
      if (
        item.status === EquipmentStatus.MAINTENANCE ||
        item.status === EquipmentStatus.RETIRED ||
        item.status === EquipmentStatus.LOST
      ) {
        return {
          id: item.id,
          name: item.name,
          category: item.category,
          status: item.status,
          available: false,
          conflictReason: item.status,
        };
      }

      for (const a of item.assignments) {
        if (excludeShootId && a.shootId === excludeShootId) continue;
        const aStart = a.startAt ?? a.checkedOutAt;
        const aEnd = a.endAt ?? a.dueAt ?? new Date('2999-12-31T23:59:59Z');
        if (aStart < newEnd && aEnd > newStart) {
          const reason = a.shoot
            ? `Conflict: Shoot '${a.shoot.title}'`
            : `Checked out to ${a.user?.firstName || 'staff'}`;
          return {
            id: item.id,
            name: item.name,
            category: item.category,
            status: item.status,
            available: false,
            conflictReason: reason,
          };
        }
      }

      return {
        id: item.id,
        name: item.name,
        category: item.category,
        status: item.status,
        available: true,
        conflictReason: null as string | null,
      };
    });

    const availabilityMap = new Map(equipmentAvailability.map((e) => [e.id, e]));

    const kitsAvailability = kits.map((kit) => {
      const unavailableItems = kit.items
        .map((ki) => availabilityMap.get(ki.equipmentId))
        .filter((e): e is NonNullable<typeof e> => Boolean(e && !e.available))
        .map((e) => ({ id: e.id, name: e.name, reason: e.conflictReason || e.status }));

      return {
        id: kit.id,
        name: kit.name,
        description: kit.description,
        itemIds: kit.items.map((ki) => ki.equipmentId),
        totalItems: kit.items.length,
        available: unavailableItems.length === 0,
        unavailableItems,
      };
    });

    return {
      equipment: equipmentAvailability,
      kits: kitsAvailability,
    };
  }
}

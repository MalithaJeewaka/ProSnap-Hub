import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes } from 'crypto';
import { Prisma } from '@prisma/client';
import type { PublicCallSheetDto } from '@lumi/shared';
import {
  assertOptimisticVersion,
  formatMaybePaginated,
  ListQueryOptions,
  resolvePaginationParams,
} from '../common/utils/pagination.util';
import { PrismaService } from '../prisma/prisma.service';
import { SAFE_USER_SELECT } from '../users/users.service';
import { UpdateCallSheetDto } from './dto/update-call-sheet.dto';
import { AssignUserDto } from './dto/assign-user.dto';
import { CreateShootDto } from './dto/create-shoot.dto';
import { UpdateShootDto } from './dto/update-shoot.dto';

@Injectable()
export class ShootsService {
  constructor(private readonly prisma: PrismaService) {}

  private parseValidDateRange(startsAtStr: string, endsAtStr: string): { start: Date; end: Date } {
    const start = new Date(startsAtStr);
    const end = new Date(endsAtStr);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      throw new BadRequestException('Invalid shoot start or end date');
    }
    if (end < start) {
      throw new BadRequestException('Shoot end time cannot be earlier than start time');
    }
    return { start, end };
  }

  private async assertProjectOwnership(projectId: string, tenantId: string): Promise<void> {
    const project = await this.prisma.project.findFirst({
      where: { id: projectId, tenantId },
      select: { id: true },
    });
    if (!project) {
      throw new BadRequestException('Project not found in this studio');
    }
  }

  private async assertUsersBelongToTenant(userIds: string[], tenantId: string): Promise<void> {
    if (userIds.length === 0) return;
    const uniqueIds = Array.from(new Set(userIds));
    const validCount = await this.prisma.user.count({
      where: {
        id: { in: uniqueIds },
        tenantId,
      },
    });
    if (validCount !== uniqueIds.length) {
      throw new BadRequestException('One or more assigned staff members do not belong to this studio');
    }
  }

  async checkAvailability(tenantId: string, startsAt: string, endsAt: string) {
    if (!startsAt || !endsAt) {
      return [];
    }
    const { start, end } = this.parseValidDateRange(startsAt, endsAt);

    const assignments = await this.prisma.assignment.findMany({
      where: {
        deletedAt: null,
        shoot: {
          deletedAt: null,
          project: { tenantId },
          startsAt: { lte: end },
          endsAt: { gte: start },
        },
      },
      include: { shoot: { select: { id: true, title: true } } },
    });

    return assignments.map((a) => ({
      userId: a.userId,
      shootTitle: a.shoot.title,
      shootId: a.shootId,
    }));
  }

  async getCrewAvailability(
    tenantId: string,
    startsAt: string,
    endsAt: string,
    excludeShootId?: string,
  ) {
    if (!startsAt || !endsAt) {
      return [];
    }
    const { start, end } = this.parseValidDateRange(startsAt, endsAt);

    const assignments = await this.prisma.assignment.findMany({
      where: {
        deletedAt: null,
        shoot: {
          deletedAt: null,
          project: { tenantId },
          ...(excludeShootId ? { id: { not: excludeShootId } } : {}),
          startsAt: { lt: end },
          endsAt: { gt: start },
        },
      },
      include: {
        shoot: {
          select: { id: true, title: true, startsAt: true, endsAt: true },
        },
      },
    });

    return assignments.map((a) => ({
      userId: a.userId,
      shootId: a.shootId,
      shootTitle: a.shoot.title,
      startsAt: a.shoot.startsAt.toISOString(),
      endsAt: a.shoot.endsAt.toISOString(),
    }));
  }

  private async validateAssignmentConflict(
    tenantId: string,
    userId: string,
    startsAt: Date,
    endsAt: Date,
    excludeShootId?: string,
  ): Promise<void> {
    const conflictingAssignment = await this.prisma.assignment.findFirst({
      where: {
        userId,
        deletedAt: null,
        shoot: {
          deletedAt: null,
          project: { tenantId },
          id: excludeShootId ? { not: excludeShootId } : undefined,
          startsAt: { lt: endsAt },
          endsAt: { gt: startsAt },
        },
      },
      include: { shoot: { select: { title: true } } },
    });

    if (conflictingAssignment) {
      throw new ConflictException(
        `User is already assigned to "${conflictingAssignment.shoot.title}" during this time.`,
      );
    }
  }

  async create(createShootDto: CreateShootDto, tenantId: string) {
    await this.assertProjectOwnership(createShootDto.projectId, tenantId);
    const { start, end } = this.parseValidDateRange(createShootDto.startsAt, createShootDto.endsAt);

    if (createShootDto.assignments && createShootDto.assignments.length > 0) {
      await this.assertUsersBelongToTenant(
        createShootDto.assignments.map((a) => a.userId),
        tenantId,
      );
      for (const assignment of createShootDto.assignments) {
        await this.validateAssignmentConflict(tenantId, assignment.userId, start, end);
      }
    }

    return this.prisma.shoot.create({
      data: {
        title: createShootDto.title,
        description: createShootDto.description,
        location: createShootDto.location,
        startsAt: start,
        endsAt: end,
        projectId: createShootDto.projectId,
        status: createShootDto.status,
        assignments: createShootDto.assignments
          ? {
              create: createShootDto.assignments.map((a) => ({
                userId: a.userId,
                role: a.role,
              })),
            }
          : undefined,
        checklists: createShootDto.checklists
          ? {
              create: createShootDto.checklists.map((c) => ({
                title: c.title,
                items: (c.items ?? []) as unknown as Prisma.InputJsonValue,
              })),
            }
          : undefined,
      },
      include: {
        project: true,
        assignments: {
          where: { deletedAt: null },
          include: { user: { select: SAFE_USER_SELECT } },
        },
        checklists: {
          where: { deletedAt: null },
        },
      },
    });
  }

  async findAll(
    tenantId: string,
    projectId?: string,
    scope?: 'upcoming' | 'all',
    query?: ListQueryOptions,
    assignedUserId?: string,
  ) {
    const pagination = resolvePaginationParams(query);
    const where: Prisma.ShootWhereInput = {
      project: {
        tenantId,
        deletedAt: null,
        ...(projectId ? { id: projectId } : {}),
      },
      ...(assignedUserId
        ? { assignments: { some: { userId: assignedUserId, deletedAt: null } } }
        : {}),
    };

    if (pagination.search) {
      where.OR = [
        { title: { contains: pagination.search, mode: 'insensitive' } },
        { location: { contains: pagination.search, mode: 'insensitive' } },
      ];
    }

    let orderBy: Prisma.ShootOrderByWithRelationInput = { startsAt: 'desc' };

    if (scope === 'upcoming') {
      where.startsAt = { gte: new Date() };
      orderBy = { startsAt: 'asc' };
    }

    const [items, total] = await Promise.all([
      this.prisma.shoot.findMany({
        where,
        orderBy,
        skip: pagination.skip,
        take: pagination.take,
        include: {
          project: { select: { id: true, title: true } },
          assignments: {
            where: { deletedAt: null },
            include: {
              user: {
                select: { id: true, firstName: true, lastName: true, email: true },
              },
            },
          },
        },
      }),
      pagination.isPaginated ? this.prisma.shoot.count({ where }) : Promise.resolve(0),
    ]);

    return formatMaybePaginated(items, total, pagination);
  }

  async findOne(id: string, tenantId: string, assignedUserId?: string) {
    const shoot = await this.prisma.shoot.findFirst({
      where: {
        id,
        project: { tenantId },
      },
      include: {
        project: { select: { id: true, title: true, tenantId: true } },
        assignments: {
          where: { deletedAt: null },
          include: {
            user: { select: SAFE_USER_SELECT },
          },
        },
        checklists: {
          where: { deletedAt: null },
        },
      },
    });

    if (!shoot) {
      throw new NotFoundException(`Shoot with ID ${id} not found`);
    }

    if (
      assignedUserId &&
      !shoot.assignments.some((assignment) => assignment.userId === assignedUserId)
    ) {
      throw new ForbiddenException('You are not assigned to this shoot');
    }

    return shoot;
  }

  async update(id: string, tenantId: string, updateShootDto: UpdateShootDto) {
    const existing = await this.findOne(id, tenantId);
    assertOptimisticVersion(existing.version, updateShootDto.version, 'Shoot');

    if (updateShootDto.projectId && updateShootDto.projectId !== existing.projectId) {
      await this.assertProjectOwnership(updateShootDto.projectId, tenantId);
    }

    const nextStartsAtStr = updateShootDto.startsAt ?? existing.startsAt.toISOString();
    const nextEndsAtStr = updateShootDto.endsAt ?? existing.endsAt.toISOString();
    const { start, end } = this.parseValidDateRange(nextStartsAtStr, nextEndsAtStr);

    if (updateShootDto.startsAt !== undefined || updateShootDto.endsAt !== undefined) {
      for (const assignment of existing.assignments ?? []) {
        await this.validateAssignmentConflict(tenantId, assignment.userId, start, end, id);
      }
    }

    const {
      assignments: _ignoredAssignments,
      checklists: _ignoredChecklists,
      version: _ignoredVersion,
      ...rest
    } = updateShootDto;

    return this.prisma.shoot.update({
      where: { id },
      data: {
        ...rest,
        startsAt: updateShootDto.startsAt ? start : undefined,
        endsAt: updateShootDto.endsAt ? end : undefined,
        version: { increment: 1 },
      },
    });
  }

  async remove(id: string, tenantId: string) {
    await this.findOne(id, tenantId);
    return this.prisma.shoot.delete({
      where: { id },
    });
  }

  async assignUser(id: string, tenantId: string, assignUserDto: AssignUserDto) {
    const shoot = await this.findOne(id, tenantId);
    await this.assertUsersBelongToTenant([assignUserDto.userId], tenantId);

    await this.validateAssignmentConflict(
      tenantId,
      assignUserDto.userId,
      shoot.startsAt,
      shoot.endsAt,
      id,
    );

    // Explicitly clear deletedAt on upsert so previously unassigned staff become active again
    return this.prisma.assignment.upsert({
      where: {
        userId_shootId: {
          userId: assignUserDto.userId,
          shootId: id,
        },
      },
      update: {
        role: assignUserDto.role,
        deletedAt: null,
      },
      create: {
        shootId: id,
        userId: assignUserDto.userId,
        role: assignUserDto.role,
      },
      include: {
        user: {
          select: SAFE_USER_SELECT,
        },
      },
    });
  }

  async removeAssignment(id: string, userId: string, tenantId: string) {
    await this.findOne(id, tenantId);

    const existing = await this.prisma.assignment.findFirst({
      where: { shootId: id, userId },
    });
    if (!existing) {
      throw new NotFoundException('Assignment not found');
    }

    return this.prisma.assignment.delete({
      where: {
        userId_shootId: {
          userId,
          shootId: id,
        },
      },
    });
  }

  async updateCallSheet(id: string, tenantId: string, dto: UpdateCallSheetDto) {
    const existing = await this.findOne(id, tenantId);
    const callSheetToken =
      dto.callSheetEnabled && !existing.callSheetToken
        ? randomBytes(32).toString('base64url')
        : existing.callSheetToken;

    return this.prisma.shoot.update({
      where: { id },
      data: {
        callSheetEnabled: dto.callSheetEnabled,
        locationMapUrl: dto.locationMapUrl,
        callSheetNotes: dto.callSheetNotes,
        callSheetToken,
      },
      select: {
        id: true,
        callSheetEnabled: true,
        callSheetToken: true,
        locationMapUrl: true,
        callSheetNotes: true,
      },
    });
  }

  async regenerateCallSheet(id: string, tenantId: string) {
    await this.findOne(id, tenantId);
    const callSheetToken = randomBytes(32).toString('base64url');
    return this.prisma.shoot.update({
      where: { id },
      data: { callSheetToken },
      select: {
        id: true,
        callSheetEnabled: true,
        callSheetToken: true,
      },
    });
  }

  async getPublicCallSheet(token: string): Promise<PublicCallSheetDto> {
    if (!token || token.length < 16) {
      throw new NotFoundException('Call sheet not found');
    }

    const shoot = await this.prisma.shoot.findFirst({
      where: {
        callSheetToken: token,
        callSheetEnabled: true,
      },
      select: {
        title: true,
        startsAt: true,
        endsAt: true,
        location: true,
        locationMapUrl: true,
        callSheetNotes: true,
        project: {
          select: {
            tenant: {
              select: { name: true, logoUrl: true, brandColor: true },
            },
          },
        },
        assignments: {
          select: {
            role: true,
            user: {
              select: {
                firstName: true,
                lastName: true,
              },
            },
          },
        },
        equipmentAssignments: {
          where: { checkedInAt: null },
          select: {
            equipment: {
              select: {
                name: true,
                category: {
                  select: { name: true },
                },
              },
            },
          },
        },
        checklists: {
          select: {
            items: true,
          },
        },
      },
    });

    if (!shoot) {
      throw new NotFoundException('Call sheet not found or disabled');
    }

    const crew = shoot.assignments.map((a) => ({
      name: [a.user.firstName, a.user.lastName].filter(Boolean).join(' ') || 'Crew Member',
      role: a.role,
    }));

    const equipment = shoot.equipmentAssignments.map((ea) => ({
      name: ea.equipment.name,
      category: ea.equipment.category?.name ?? null,
    }));

    const checklist = shoot.checklists.flatMap((cl) => {
      const rawItems = Array.isArray(cl.items) ? cl.items : [];
      return rawItems.map((item: any) => ({
        label: String(item?.label ?? item?.text ?? item?.title ?? 'Item'),
        completed: Boolean(item?.completed),
      }));
    });

    return {
      studioName: shoot.project.tenant.name,
      studioLogoUrl: shoot.project.tenant.logoUrl,
      brandColor: shoot.project.tenant.brandColor,
      shootTitle: shoot.title,
      date: shoot.startsAt.toISOString(),
      startTime: shoot.startsAt.toISOString(),
      endTime: shoot.endsAt.toISOString(),
      location: shoot.location,
      locationMapUrl: shoot.locationMapUrl,
      callSheetNotes: shoot.callSheetNotes,
      crew,
      equipment,
      checklist,
    };
  }

  async checkoutAllEquipment(shootId: string, tenantId: string, assignedUserId?: string) {
    await this.findOne(shootId, tenantId, assignedUserId);

    return this.prisma.$transaction(async (tx) => {
      const reserved = await tx.equipmentAssignment.findMany({
        where: {
          shootId,
          checkedInAt: null,
          equipment: { tenantId },
        },
        select: { id: true, equipmentId: true },
      });

      if (reserved.length === 0) {
        return { count: 0 };
      }

      await tx.equipmentAssignment.updateMany({
        where: { id: { in: reserved.map((r) => r.id) } },
        data: { type: 'CHECKED_OUT' as any, checkedOutAt: new Date() },
      });

      await tx.equipment.updateMany({
        where: { id: { in: reserved.map((r) => r.equipmentId) }, tenantId },
        data: { status: 'IN_USE' },
      });

      return { count: reserved.length };
    });
  }

  async checkinAllEquipment(shootId: string, tenantId: string, assignedUserId?: string) {
    await this.findOne(shootId, tenantId, assignedUserId);

    return this.prisma.$transaction(async (tx) => {
      const active = await tx.equipmentAssignment.findMany({
        where: {
          shootId,
          checkedInAt: null,
          equipment: { tenantId },
        },
        select: { id: true, equipmentId: true },
      });

      if (active.length === 0) {
        return { count: 0 };
      }

      await tx.equipmentAssignment.updateMany({
        where: { id: { in: active.map((a) => a.id) } },
        data: { checkedInAt: new Date() },
      });

      await tx.equipment.updateMany({
        where: { id: { in: active.map((a) => a.equipmentId) }, tenantId },
        data: { status: 'AVAILABLE' },
      });

      return { count: active.length };
    });
  }
}

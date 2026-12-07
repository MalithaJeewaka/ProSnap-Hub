import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  assertOptimisticVersion,
  formatMaybePaginated,
  ListQueryOptions,
  resolvePaginationParams,
} from '../common/utils/pagination.util';
import { PrismaService } from '../prisma/prisma.service';
import { SAFE_USER_SELECT } from '../users/users.service';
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
          startsAt: { lte: endsAt },
          endsAt: { gte: startsAt },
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
  ) {
    const pagination = resolvePaginationParams(query);
    const where: Prisma.ShootWhereInput = {
      project: {
        tenantId,
        deletedAt: null,
        ...(projectId ? { id: projectId } : {}),
      },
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

  async findOne(id: string, tenantId: string) {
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
}

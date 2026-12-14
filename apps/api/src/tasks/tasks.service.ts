import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Permission, TaskStatus, hasPermissions, isAssignedOnlyUser, type AuthUser } from '@lumi/shared';
import {
  formatMaybePaginated,
  ListQueryOptions,
  resolvePaginationParams,
} from '../common/utils/pagination.util';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTaskDto, UpdateTaskDto } from './dto/create-task.dto';

@Injectable()
export class TasksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
  ) {}

  private async assertRelationsBelongToTenant(
    relations: {
      assigneeId?: string | null;
      projectId?: string | null;
      shootId?: string | null;
    },
    tenantId: string,
  ): Promise<void> {
    if (relations.assigneeId) {
      const user = await this.prisma.user.findFirst({
        where: { id: relations.assigneeId, tenantId },
        select: { id: true },
      });
      if (!user) {
        throw new BadRequestException('Assignee not found in this studio');
      }
    }

    if (relations.projectId) {
      const project = await this.prisma.project.findFirst({
        where: { id: relations.projectId, tenantId },
        select: { id: true },
      });
      if (!project) {
        throw new BadRequestException('Project not found in this studio');
      }
    }

    if (relations.shootId) {
      const shoot = await this.prisma.shoot.findFirst({
        where: { id: relations.shootId, project: { tenantId } },
        select: { id: true },
      });
      if (!shoot) {
        throw new BadRequestException('Shoot not found in this studio');
      }
    }
  }

  async create(createDto: CreateTaskDto, user: { id: string; tenantId: string }) {
    await this.assertRelationsBelongToTenant(createDto, user.tenantId);

    const { dueDate, ...rest } = createDto;

    const task = await this.prisma.task.create({
      data: {
        ...rest,
        dueDate: dueDate ? new Date(dueDate) : undefined,
        completedAt: rest.status === TaskStatus.DONE ? new Date() : undefined,
        tenantId: user.tenantId,
      },
      include: {
        assignee: { select: { id: true, firstName: true, lastName: true, email: true } },
      },
    });

    if (task.assigneeId && task.assigneeId !== user.id) {
      await this.notificationsService.create({
        userId: task.assigneeId,
        type: 'ASSIGNMENT',
        title: 'New Task Assigned',
        message: `You have been assigned to task: "${task.title}"`,
        resourceType: 'task',
        resourceId: task.id,
      });
    }

    return task;
  }

  async findAll(
    user: AuthUser,
    query: {
      projectId?: string;
      shootId?: string;
      assigneeId?: string;
      status?: string;
    },
    listOptions?: ListQueryOptions,
  ) {
    const pagination = resolvePaginationParams(listOptions);
    const where: Prisma.TaskWhereInput = { tenantId: user.tenantId };

    if (query.projectId) where.projectId = query.projectId;
    if (query.shootId) where.shootId = query.shootId;
    if (isAssignedOnlyUser(user.roles)) {
      where.assigneeId = user.id;
    } else if (query.assigneeId === 'me') {
      where.assigneeId = user.id;
    } else if (query.assigneeId) {
      where.assigneeId = query.assigneeId;
    }

    if (query.status) where.status = query.status;
    if (pagination.search) {
      where.OR = [
        { title: { contains: pagination.search, mode: 'insensitive' } },
        { description: { contains: pagination.search, mode: 'insensitive' } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.task.findMany({
        where,
        include: {
          assignee: { select: { id: true, firstName: true, lastName: true, email: true } },
          project: { select: { id: true, title: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: pagination.skip,
        take: pagination.take,
      }),
      pagination.isPaginated ? this.prisma.task.count({ where }) : Promise.resolve(0),
    ]);

    return formatMaybePaginated(items, total, pagination);
  }

  async update(id: string, updateDto: UpdateTaskDto, user: AuthUser) {
    const existing = await this.prisma.task.findFirst({
      where: { id, tenantId: user.tenantId },
    });
    if (!existing) {
      throw new NotFoundException('Task not found');
    }

    const canManageTasks = hasPermissions(user.roles, [Permission.TASKS_MANAGE]);
    const assignedOnly = isAssignedOnlyUser(user.roles);
    if (assignedOnly || !canManageTasks) {
      if (existing.assigneeId !== user.id) {
        throw new ForbiddenException('You can only update tasks assigned to you');
      }
      const { status, ...otherFields } = updateDto;
      const hasDisallowedFields = Object.values(otherFields).some((v) => v !== undefined);
      if (hasDisallowedFields) {
        throw new ForbiddenException('You can only update the status of tasks assigned to you');
      }
    }

    await this.assertRelationsBelongToTenant(updateDto, user.tenantId);

    const { dueDate, ...rest } =
      assignedOnly || !canManageTasks ? { status: updateDto.status } : updateDto;

    const updatedTask = await this.prisma.task.update({
      where: { id },
      data: {
        ...rest,
        ...(dueDate !== undefined ? { dueDate: dueDate ? new Date(dueDate) : null } : {}),
        ...(rest.status !== undefined
          ? { completedAt: rest.status === TaskStatus.DONE ? new Date() : null }
          : {}),
      },
      include: {
        assignee: { select: { id: true, firstName: true, lastName: true, email: true } },
      },
    });

    if (
      updateDto.assigneeId &&
      updateDto.assigneeId !== existing.assigneeId &&
      updateDto.assigneeId !== user.id
    ) {
      await this.notificationsService.create({
        userId: updateDto.assigneeId,
        type: 'ASSIGNMENT',
        title: 'Task Assigned',
        message: `You have been assigned to task: "${updatedTask.title}"`,
        resourceType: 'task',
        resourceId: updatedTask.id,
      });
    }

    return updatedTask;
  }

  async remove(id: string, user: { id: string; tenantId: string }) {
    const existing = await this.prisma.task.findFirst({
      where: { id, tenantId: user.tenantId },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('Task not found');
    }

    return this.prisma.task.delete({ where: { id } });
  }
}

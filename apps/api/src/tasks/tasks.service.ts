import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTaskDto, UpdateTaskDto } from './dto/create-task.dto';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class TasksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService
  ) {}

  async create(createDto: CreateTaskDto, user: { id: string; tenantId: string }) {
    const task = await this.prisma.task.create({
      data: {
        ...createDto,
        tenantId: user.tenantId,
      },
      include: {
        assignee: { select: { id: true, firstName: true, email: true } },
      },
    });

    // Notify Assignee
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

  async findAll(user: { id: string; tenantId: string }, query: any) {
    const where: any = { tenantId: user.tenantId };
    
    // Filters
    if (query.projectId) where.projectId = query.projectId;
    if (query.shootId) where.shootId = query.shootId;
    if (query.assigneeId === 'me') where.assigneeId = user.id;
    else if (query.assigneeId) where.assigneeId = query.assigneeId;
    
    if (query.status) where.status = query.status;

    return this.prisma.task.findMany({
      where,
      include: {
        assignee: { select: { id: true, firstName: true } },
        project: { select: { id: true, title: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async update(id: string, updateDto: UpdateTaskDto, user: { id: string; tenantId: string }) {
    const existing = await this.prisma.task.findUnique({ where: { id } });
    if (!existing || existing.tenantId !== user.tenantId) {
        throw new NotFoundException('Task not found');
    }

    const updatedTask = await this.prisma.task.update({
      where: { id },
      data: updateDto,
      include: {
          assignee: { select: { id: true, firstName: true } }
      }
    });
    
    // Notify if Re-Assigned
    if (updateDto.assigneeId && updateDto.assigneeId !== existing.assigneeId && updateDto.assigneeId !== user.id) {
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
}

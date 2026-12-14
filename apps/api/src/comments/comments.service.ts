import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuthUser, Permission, hasPermissions, isAssignedOnlyUser } from '@lumi/shared';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCommentDto } from './dto/create-comment.dto';

@Injectable()
export class CommentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
  ) {}

  private async assertTargetBelongsToTenant(
    target: { projectId?: string | null; shootId?: string | null; maintenanceLogId?: string | null },
    tenantId: string,
    actor?: AuthUser,
  ): Promise<void> {
    if (!target.projectId && !target.shootId && !target.maintenanceLogId) {
      throw new BadRequestException(
        'A comment must specify a target projectId, shootId, or maintenanceLogId',
      );
    }

    const assignedOnly = actor ? isAssignedOnlyUser(actor.roles) : false;

    if (target.projectId) {
      const project = await this.prisma.project.findFirst({
        where: { id: target.projectId, tenantId },
        select: { id: true },
      });
      if (!project) {
        throw new NotFoundException('Target project not found');
      }
      if (assignedOnly && actor) {
        const assignedProject = await this.prisma.project.findFirst({
          where: {
            id: target.projectId,
            tenantId,
            OR: [
              {
                shoots: {
                  some: {
                    deletedAt: null,
                    assignments: { some: { userId: actor.id, deletedAt: null } },
                  },
                },
              },
              { tasks: { some: { assigneeId: actor.id } } },
              { deliverables: { some: { deletedAt: null, assigneeId: actor.id } } },
            ],
          },
          select: { id: true },
        });
        if (!assignedProject) {
          throw new ForbiddenException('You are not assigned to this project');
        }
      }
    }

    if (target.shootId) {
      const shoot = await this.prisma.shoot.findFirst({
        where: { id: target.shootId, project: { tenantId } },
        select: {
          id: true,
          ...(assignedOnly && actor
            ? {
                assignments: {
                  where: { userId: actor.id, deletedAt: null },
                  select: { id: true },
                },
              }
            : {}),
        },
      });
      if (!shoot) {
        throw new NotFoundException('Target shoot not found');
      }
      if (assignedOnly && ((shoot as any).assignments?.length ?? 0) === 0) {
        throw new ForbiddenException('You are not assigned to this shoot');
      }
    }

    if (target.maintenanceLogId) {
      if (assignedOnly) {
        throw new ForbiddenException('Freelancers cannot access maintenance log comments');
      }
      const log = await this.prisma.maintenanceLog.findFirst({
        where: { id: target.maintenanceLogId, equipment: { tenantId } },
        select: { id: true },
      });
      if (!log) {
        throw new NotFoundException('Target maintenance log not found');
      }
    }
  }

  async create(createDto: CreateCommentDto, actor: AuthUser) {
    await this.assertTargetBelongsToTenant(createDto, actor.tenantId, actor);

    const comment = await this.prisma.comment.create({
      data: {
        content: createDto.content,
        authorId: actor.id,
        projectId: createDto.projectId,
        shootId: createDto.shootId,
        maintenanceLogId: createDto.maintenanceLogId,
      },
      include: {
        author: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        maintenanceLog: {
          select: { id: true, reportedByUserId: true },
        },
      },
    });

    if (comment.maintenanceLog?.reportedByUserId) {
      const recipientId = comment.maintenanceLog.reportedByUserId;
      if (recipientId !== actor.id) {
        await this.notificationsService.create({
          userId: recipientId,
          type: 'COMMENT',
          title: 'New Comment on Maintenance Log',
          message: `${comment.author.firstName || comment.author.email} commented: "${comment.content.substring(0, 40)}"`,
          resourceType: 'maintenance',
          resourceId: comment.maintenanceLogId || undefined,
        });
      }
    }

    return comment;
  }

  async findAll(
    tenantId: string,
    query: { projectId?: string; shootId?: string; maintenanceLogId?: string },
    actor?: AuthUser,
  ) {
    if (!query.projectId && !query.shootId && !query.maintenanceLogId) {
      return [];
    }

    await this.assertTargetBelongsToTenant(query, tenantId, actor);

    return this.prisma.comment.findMany({
      where: {
        ...(query.projectId ? { projectId: query.projectId } : {}),
        ...(query.shootId ? { shootId: query.shootId } : {}),
        ...(query.maintenanceLogId ? { maintenanceLogId: query.maintenanceLogId } : {}),
      },
      include: {
        author: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
      },
      orderBy: { createdAt: 'asc' },
      take: 200,
    });
  }

  async remove(id: string, actor: AuthUser) {
    const comment = await this.prisma.comment.findUnique({ where: { id } });
    if (!comment) {
      throw new NotFoundException('Comment not found');
    }

    await this.assertTargetBelongsToTenant(comment, actor.tenantId);

    const canModerate = hasPermissions(actor.roles, [Permission.COMMENTS_MODERATE]);
    if (comment.authorId !== actor.id && !canModerate) {
      throw new ForbiddenException('You can only delete your own comments');
    }

    return this.prisma.comment.delete({ where: { id } });
  }
}

import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCommentDto } from './dto/create-comment.dto';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class CommentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService
  ) {}

  async create(createDto: CreateCommentDto, userId: string) {
    const comment = await this.prisma.comment.create({
      data: {
        content: createDto.content,
        authorId: userId,
        projectId: createDto.projectId,
        shootId: createDto.shootId,
        maintenanceLogId: createDto.maintenanceLogId,
      },
      include: {
        author: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        // Include relations to find recipients
        maintenanceLog: true, 
      },
    });

    // --- Notification Logic ---
    // 1. Maintenance Log Notification
    if (comment.maintenanceLog && comment.maintenanceLog.reportedByUserId) {
        const recipientId = comment.maintenanceLog.reportedByUserId;
        
        // Don't notify self
        if (recipientId !== userId) {
            await this.notificationsService.create({
                userId: recipientId,
                type: 'COMMENT',
                title: 'New Comment on Maintenance Log',
                message: `${comment.author.firstName} commented: "${comment.content.substring(0, 30)}..."`,
                resourceType: 'maintenance',
                resourceId: comment.maintenanceLogId || undefined,
            });
        }
    }

    return comment;
  }

  async findAll(query: { projectId?: string; shootId?: string; maintenanceLogId?: string }) {
    // Ensure at least one filter is present
    if (!query.projectId && !query.shootId && !query.maintenanceLogId) {
        return [];
    }

    return this.prisma.comment.findMany({
      where: query,
      include: {
        author: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
      },
      orderBy: { createdAt: 'asc' }, // Oldest first (chat style)
    });
  }

  async remove(id: string, userId: string) {
    const comment = await this.prisma.comment.findUnique({ where: { id } });
    if (!comment) throw new NotFoundException('Comment not found');

    // Only allow author to delete (for now)
    // In future, Admins could delete too
    if (comment.authorId !== userId) {
        throw new ForbiddenException('You can only delete your own comments');
    }

    return this.prisma.comment.delete({ where: { id } });
  }
}

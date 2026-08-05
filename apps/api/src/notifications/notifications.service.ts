import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  // Internal Use Only (triggered by other services)
  async create(data: {
    userId: string;
    type: string;
    title: string;
    message: string;
    resourceType?: string;
    resourceId?: string;
  }) {
    return this.prisma.notification.create({
      data,
    });
  }

  // Get User's Notifications
  async findAll(userId: string) {
    return this.prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 20, // Limit to last 20
    });
  }
  
  // Get Unread Count
  async getUnreadCount(userId: string) {
      return this.prisma.notification.count({
          where: { userId, isRead: false }
      });
  }

  // Mark as Read
  async markAsRead(id: string, userId: string) {
    return this.prisma.notification.update({
      where: { id, userId }, // Security: Ensure ownership
      data: { isRead: true },
    });
  }
  
  // Mark All as Read
  async markAllAsRead(userId: string) {
      return this.prisma.notification.updateMany({
          where: { userId, isRead: false },
          data: { isRead: true }
      });
  }
}

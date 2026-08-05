import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AuditService {
  constructor(private prisma: PrismaService) {}

  async logAction(params: {
    userId: string;
    tenantId: string;
    action: string;
    resourceId?: string;
    details?: any;
    ipAddress?: string;
    userAgent?: string;
    status?: string;
  }) {
    // In a real high-scale app, this might go to a queue (details: Kafka/RabbitMQ)
    // For now, writing directly to DB is fine.
    
    try {
      await this.prisma.auditLog.create({
        data: {
          userId: params.userId,
          tenantId: params.tenantId,
          action: params.action,
          resourceId: params.resourceId,
          details: params.details,
          ipAddress: params.ipAddress,
          userAgent: params.userAgent,
          status: params.status || 'SUCCESS',
        },
      });
    } catch (error) {
      console.error('Failed to write audit log', error);
      // Don't crash the request if audit fails, but ensure alerting exists
    }
  }

  async getLogs(tenantId?: string) {
    const where = tenantId ? { tenantId } : {};
    return this.prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 100, // Limit to recent 100
      include: {
        user: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
          }
        },
        tenant: {
          select: {
            id: true,
            name: true,
          }
        }
      }
    });
  }
}

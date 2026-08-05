import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service';
import { EquipmentStatus } from '@prisma/client';

import { CreateEquipmentDto } from './dto/create-equipment.dto';
import { UpdateEquipmentDto } from './dto/update-equipment.dto';

@Injectable()
export class EquipmentService {
  constructor(private readonly prisma: PrismaService) {}

  async create(createDto: CreateEquipmentDto, tenantId: string) {
    // Validate category ownership
    const category = await this.prisma.equipmentCategory.findFirst({
      where: { id: createDto.categoryId, tenantId },
    });
    if (!category) {
      throw new BadRequestException('Invalid Category ID');
    }

    return this.prisma.equipment.create({
      data: {
        ...createDto,
        tenantId,
        status: createDto.status || EquipmentStatus.AVAILABLE,
      },
    });
  }

  async findAll(tenantId: string) {
    return this.prisma.equipment.findMany({
      where: { tenantId },
      include: {
        category: true,
        assignments: {
          where: { checkedInAt: null }, // Only active assignment
          include: { shoot: true, user: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string, tenantId: string) {
    const equipment = await this.prisma.equipment.findFirst({
      where: { id, tenantId },
      include: {
        category: true,
        assignments: {
          orderBy: { checkedOutAt: 'desc' },
          take: 5, // Last 5 assignments
          include: { shoot: true, user: true },
        },
      },
    });

    if (!equipment) {
      throw new NotFoundException(`Equipment not found`);
    }

    return equipment;
  }

  async update(id: string, updateDto: UpdateEquipmentDto, tenantId: string) {
    await this.findOne(id, tenantId);
    return this.prisma.equipment.update({
      where: { id },
      data: updateDto,
    });
  }

  async remove(id: string, tenantId: string) {
    await this.findOne(id, tenantId);
    return this.prisma.equipment.delete({
      where: { id },
    });
  }

  // Action: Check Out
  async checkOut(id: string, tenantId: string, shootId?: string, userId?: string, dueAt?: Date) {
    const equipment = await this.findOne(id, tenantId);

    if (equipment.status !== EquipmentStatus.AVAILABLE) {
      throw new ConflictException(`Equipment is currently ${equipment.status}`);
    }

    if (!shootId && !userId) {
      throw new BadRequestException('Must assign to either a Shoot or a User');
    }

    return this.prisma.$transaction(async (tx) => {
      // 1. Create Assignment
      await tx.equipmentAssignment.create({
        data: {
          equipmentId: id,
          shootId,
          userId,
          dueAt,
          checkedOutAt: new Date(),
        },
      });

      // 2. Update Status
      return tx.equipment.update({
        where: { id },
        data: { status: EquipmentStatus.IN_USE },
      });
    });
  }

  // Action: Check In
  async checkIn(id: string, tenantId: string, status: EquipmentStatus = EquipmentStatus.AVAILABLE) {
    const equipment = await this.findOne(id, tenantId);

    // Find active assignment
    const activeAssignment = await this.prisma.equipmentAssignment.findFirst({
      where: { equipmentId: id, checkedInAt: null },
    });

    return this.prisma.$transaction(async (tx) => {
      // 1. Close Assignment
      if (activeAssignment) {
        await tx.equipmentAssignment.update({
          where: { id: activeAssignment.id },
          data: { checkedInAt: new Date() },
        });
      }

      // 2. Update Status
      return tx.equipment.update({
        where: { id },
        data: { status },
      });
    });
  }
  // Calendar Events
  async getCalendarEvents(startStr?: string, endStr?: string) {
    // If dates provided, filter. Otherwise return recent.
    const whereClause: any = {};
    
    if (startStr && endStr) {
        const start = new Date(startStr);
        const end = new Date(endStr);
        
        whereClause.OR = [
            // Started within range
            { checkedOutAt: { gte: start, lte: end } },
            // Ended within range (if checked in)
            { checkedInAt: { gte: start, lte: end } },
            // Spans the range (Started before, Ended after or still active)
            {
                checkedOutAt: { lt: start },
                OR: [
                    { checkedInAt: { gt: end } },
                    { checkedInAt: null } // Still out
                ]
            }
        ];
    }

    const assignments = await this.prisma.equipmentAssignment.findMany({
      where: whereClause,
      include: {
        equipment: true,
        shoot: true,
        user: true,
      },
      orderBy: { checkedOutAt: 'desc' },
      take: 500, // Limit to prevent massive payloads
    });

    // Transform for Frontend (or return raw)
    // Let's return raw, frontend maps it to BigCalendar events
    return assignments;
  }

  // --- Maintenance ---
  async reportIssue(
      equipmentId: string, 
      userId: string, 
      data: { type: string; description?: string; cost?: number }
  ) {
      return this.prisma.$transaction(async (tx) => {
          // 1. Create Log
          const log = await tx.maintenanceLog.create({
              data: {
                  equipmentId,
                  reportedByUserId: userId,
                  type: data.type, // DAMAGE, REPAIR, etc
                  description: data.description,
                  cost: data.cost,
                  status: 'OPEN'
              }
          });

          // 2. Set Status to MAINTENANCE (if it's a damage report)
          // If cost > 0 or type is DAMAGE, we likely assume it's out of commission
          // We can force status to MAINTENANCE to block booking
          await tx.equipment.update({
              where: { id: equipmentId },
              data: { status: EquipmentStatus.MAINTENANCE }
          });

          return log;
      });
  }

  async getMaintenanceHistory(equipmentId: string) {
      return this.prisma.maintenanceLog.findMany({
          where: { equipmentId },
          include: { reportedByUser: true },
          orderBy: { createdAt: 'desc' }
      });
  }

  async resolveIssue(logId: string) {
      const log = await this.prisma.maintenanceLog.findUnique({ where: { id: logId } });
      if (!log) throw new NotFoundException('Maintenance Log not found');

      return this.prisma.$transaction(async (tx) => {
          // 1. Close Log
          const updatedLog = await tx.maintenanceLog.update({
              where: { id: logId },
              data: {
                  status: 'RESOLVED',
                  resolvedAt: new Date(),
              }
          });

          // 2. Set Equipment back to AVAILABLE
          // We assume resolving the issue makes it ready for use.
          await tx.equipment.update({
              where: { id: log.equipmentId },
              data: { status: EquipmentStatus.AVAILABLE }
          });

          return updatedLog;
      });
  }

  // --- Analytics ---
  async getUsageStats(id: string) {
      // 1. Get raw data
      const equipment = await this.prisma.equipment.findUnique({
          where: { id },
          include: {
              assignments: { where: { checkedInAt: { not: null } } }, // Only completed ones for historical utilization
              maintenanceLogs: true
          }
      });

      if (!equipment) throw new NotFoundException('Equipment not found');

      // 2. Calculate Utilization
      // Simple metric: How many days was it out in the last 30 days?
      const now = new Date();
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(now.getDate() - 30);

      const daysOut = equipment.assignments.reduce((acc, assignment) => {
          const out = new Date(assignment.checkedOutAt);
          const inDate = new Date(assignment.checkedInAt!);
          
          // Overlap with last 30 days
          if (inDate < thirtyDaysAgo) return acc; // Too old
          
          const start = out < thirtyDaysAgo ? thirtyDaysAgo : out;
          const end = inDate;
          
          const diffTime = Math.abs(end.getTime() - start.getTime());
          const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)); 
          return acc + diffDays;
      }, 0);

      const utilizationRate = Math.min(100, Math.round((daysOut / 30) * 100)); // Cap at 100%

      // 3. Maintenance Costs
      const totalMaintenanceCost = equipment.maintenanceLogs.reduce((acc, log) => {
          return acc + (log.cost ? Number(log.cost) : 0);
      }, 0);

      return {
          totalAssignments: equipment.assignments.length,
          utilizationRate30d: utilizationRate,
          totalMaintenanceCost,
          reliabilityScore: 100 - (equipment.maintenanceLogs.length * 10), // Arbitrary score: start at 100, deduct 10 per repair
          daysOutLast30: daysOut
      };

  }
}

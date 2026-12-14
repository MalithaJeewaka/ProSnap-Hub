import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DeliverableStage, Prisma } from '@prisma/client';
import type { DeliverableSummaryDto } from '@lumi/shared';
import { PrismaService } from '../prisma/prisma.service';
import { SAFE_USER_SELECT } from '../users/users.service';
import {
  CreateDeliverableDto,
  ListDeliverablesQueryDto,
  UpdateDeliverableDto,
} from './dto/create-deliverable.dto';

const DELIVERABLE_INCLUDE = {
  project: {
    select: {
      id: true,
      title: true,
      client: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
        },
      },
    },
  },
  assignee: {
    select: SAFE_USER_SELECT,
  },
} satisfies Prisma.DeliverableInclude;

@Injectable()
export class DeliverablesService {
  constructor(private readonly prisma: PrismaService) {}

  private async assertProjectBelongsToTenant(projectId: string, tenantId: string): Promise<void> {
    const project = await this.prisma.project.findFirst({
      where: { id: projectId, tenantId },
      select: { id: true },
    });
    if (!project) {
      throw new NotFoundException('Project not found in this studio');
    }
  }

  private async assertAssigneeBelongsToTenant(
    assigneeId: string | null | undefined,
    tenantId: string,
  ): Promise<void> {
    if (!assigneeId) return;
    const user = await this.prisma.user.findFirst({
      where: { id: assigneeId, tenantId },
      select: { id: true },
    });
    if (!user) {
      throw new BadRequestException('Assigned editor does not belong to this studio');
    }
  }

  async findAll(tenantId: string, query: ListDeliverablesQueryDto, assignedUserId?: string) {
    const now = new Date();
    const where: Prisma.DeliverableWhereInput = {
      tenantId,
      ...(query.projectId ? { projectId: query.projectId } : {}),
      ...(query.stage ? { stage: query.stage as DeliverableStage } : {}),
      ...(assignedUserId
        ? { assigneeId: assignedUserId }
        : query.unassignedOnly || query.assigneeId === 'unassigned'
          ? { assigneeId: null }
          : query.assigneeId
            ? { assigneeId: query.assigneeId }
            : {}),
      ...(query.type ? { type: query.type as any } : {}),
    };

    if (query.overdueOnly) {
      where.dueDate = { lt: now };
      where.stage = { not: DeliverableStage.DELIVERED };
    }

    if (query.search) {
      where.OR = [
        { title: { contains: query.search, mode: 'insensitive' } },
        { project: { title: { contains: query.search, mode: 'insensitive' } } },
      ];
    }

    return this.prisma.deliverable.findMany({
      where,
      include: DELIVERABLE_INCLUDE,
      orderBy: [{ position: 'asc' }, { dueDate: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async getSummary(tenantId: string, assigneeId?: string): Promise<DeliverableSummaryDto> {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfNextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const scopeWhere: Prisma.DeliverableWhereInput = {
      tenantId,
      ...(assigneeId ? { assigneeId } : {}),
    };

    const [activeCount, overdueCount, awaitingProofingCount, deliveredThisMonthCount] =
      await Promise.all([
        this.prisma.deliverable.count({
          where: { ...scopeWhere, stage: { not: DeliverableStage.DELIVERED } },
        }),
        this.prisma.deliverable.count({
          where: {
            ...scopeWhere,
            stage: { not: DeliverableStage.DELIVERED },
            dueDate: { lt: now },
          },
        }),
        this.prisma.deliverable.count({
          where: { ...scopeWhere, stage: DeliverableStage.CLIENT_PROOFING },
        }),
        this.prisma.deliverable.count({
          where: {
            ...scopeWhere,
            stage: DeliverableStage.DELIVERED,
            deliveredAt: { gte: startOfMonth, lt: startOfNextMonth },
          },
        }),
      ]);

    return {
      activeCount,
      overdueCount,
      awaitingProofingCount,
      deliveredThisMonthCount,
    };
  }

  async create(tenantId: string, dto: CreateDeliverableDto, assignedUserId?: string) {
    if (assignedUserId) {
      throw new ForbiddenException('Freelancers cannot create studio deliverables');
    }
    await this.assertProjectBelongsToTenant(dto.projectId, tenantId);
    await this.assertAssigneeBelongsToTenant(dto.assigneeId, tenantId);

    const stage = (dto.stage as DeliverableStage) ?? DeliverableStage.RAW_BACKUP;
    const deliveredAt = stage === DeliverableStage.DELIVERED ? new Date() : null;

    return this.prisma.deliverable.create({
      data: {
        tenantId,
        projectId: dto.projectId,
        assigneeId: dto.assigneeId ?? null,
        title: dto.title,
        type: dto.type as any,
        stage,
        dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
        deliveredAt,
        deliveryUrl: dto.deliveryUrl ?? null,
        notes: dto.notes ?? null,
        position: dto.position ?? 0,
      },
      include: DELIVERABLE_INCLUDE,
    });
  }

  async update(
    id: string,
    tenantId: string,
    dto: UpdateDeliverableDto,
    assignedUserId?: string,
  ) {
    const existing = await this.prisma.deliverable.findFirst({
      where: { id, tenantId },
    });
    if (!existing) {
      throw new NotFoundException('Deliverable not found');
    }

    if (assignedUserId) {
      if (existing.assigneeId !== assignedUserId) {
        throw new ForbiddenException('You can only update deliverables assigned to you');
      }
    }

    if (!assignedUserId && dto.assigneeId !== undefined) {
      await this.assertAssigneeBelongsToTenant(dto.assigneeId, tenantId);
    }

    let deliveredAtUpdate: Date | null | undefined = undefined;
    if (dto.stage !== undefined) {
      if (
        dto.stage === DeliverableStage.DELIVERED &&
        existing.stage !== DeliverableStage.DELIVERED
      ) {
        deliveredAtUpdate = new Date();
      } else if (
        dto.stage !== DeliverableStage.DELIVERED &&
        existing.stage === DeliverableStage.DELIVERED
      ) {
        deliveredAtUpdate = null;
      }
    }

    return this.prisma.deliverable.update({
      where: { id },
      data: {
        ...(!assignedUserId && dto.title !== undefined ? { title: dto.title } : {}),
        ...(!assignedUserId && dto.type !== undefined ? { type: dto.type as any } : {}),
        ...(dto.stage !== undefined ? { stage: dto.stage as DeliverableStage } : {}),
        ...(!assignedUserId && dto.assigneeId !== undefined ? { assigneeId: dto.assigneeId } : {}),
        ...(!assignedUserId && dto.dueDate !== undefined
          ? { dueDate: dto.dueDate ? new Date(dto.dueDate) : null }
          : {}),
        ...(dto.deliveryUrl !== undefined ? { deliveryUrl: dto.deliveryUrl } : {}),
        ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
        ...(!assignedUserId && dto.position !== undefined ? { position: dto.position } : {}),
        ...(deliveredAtUpdate !== undefined ? { deliveredAt: deliveredAtUpdate } : {}),
      },
      include: DELIVERABLE_INCLUDE,
    });
  }

  async remove(id: string, tenantId: string, assignedUserId?: string) {
    if (assignedUserId) {
      throw new ForbiddenException('Freelancers cannot delete studio deliverables');
    }
    const existing = await this.prisma.deliverable.findFirst({
      where: { id, tenantId },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('Deliverable not found');
    }

    return this.prisma.deliverable.delete({
      where: { id },
    });
  }
}

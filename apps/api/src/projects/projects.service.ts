import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes } from 'crypto';
import { Prisma } from '@prisma/client';
import {
  DeliverableStage,
  InvoiceStatus,
  type ProjectProfitabilityDto,
  type PublicClientPortalDto,
} from '@lumi/shared';
import { sumMoney, ZERO_DECIMAL } from '../finance/decimal.util';
import {
  assertOptimisticVersion,
  formatMaybePaginated,
  ListQueryOptions,
  resolvePaginationParams,
} from '../common/utils/pagination.util';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProjectDto } from './dto/create-project.dto';
import { QuickBookProjectDto } from './dto/quick-book-project.dto';
import { UpdateProjectDto } from './dto/update-project.dto';

@Injectable()
export class ProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  private async assertClientOwnership(clientId: string, tenantId: string): Promise<void> {
    const client = await this.prisma.client.findFirst({
      where: { id: clientId, tenantId },
      select: { id: true },
    });
    if (!client) {
      throw new BadRequestException('Client not found in this studio');
    }
  }

  async create(data: CreateProjectDto, tenantId: string) {
    const { clientId, startDate, endDate, ...rest } = data;
    await this.assertClientOwnership(clientId, tenantId);

    return this.prisma.project.create({
      data: {
        ...rest,
        startDate: startDate ? new Date(startDate) : undefined,
        endDate: endDate ? new Date(endDate) : undefined,
        client: { connect: { id: clientId } },
        tenant: { connect: { id: tenantId } },
      },
      include: { client: true },
    });
  }

  async quickBook(dto: QuickBookProjectDto, tenantId: string) {
    if (!dto.clientId && !dto.newClient) {
      throw new BadRequestException('Either clientId or newClient must be provided');
    }

    return this.prisma.$transaction(async (tx) => {
      let resolvedClientId = dto.clientId;

      if (dto.newClient) {
        const parts = dto.newClient.name.trim().split(/\s+/);
        const firstName = parts[0] || dto.newClient.name.trim();
        const lastName = parts.slice(1).join(' ') || 'Client';
        const createdClient = await tx.client.create({
          data: {
            firstName,
            lastName,
            email: dto.newClient.email,
            phone: dto.newClient.phone,
            status: 'ACTIVE',
            tenantId,
          },
        });
        resolvedClientId = createdClient.id;
      } else if (resolvedClientId) {
        const existing = await tx.client.findFirst({
          where: { id: resolvedClientId, tenantId },
          select: { id: true },
        });
        if (!existing) {
          throw new BadRequestException('Client not found in this studio');
        }
      }

      const project = await tx.project.create({
        data: {
          title: dto.title,
          description: dto.description,
          status: (dto.status as any) || 'CONFIRMED',
          clientId: resolvedClientId!,
          tenantId,
        },
        include: { client: true },
      });

      let createdShoot: any = null;
      if (dto.initialShoot) {
        const [year, month, day] = dto.initialShoot.date.split('-').map(Number);
        const [startH, startM] = dto.initialShoot.startTime.split(':').map(Number);
        const startsAt = new Date(year, (month || 1) - 1, day || 1, startH || 9, startM || 0);
        let endsAt = new Date(startsAt.getTime() + 2 * 60 * 60 * 1000);
        if (dto.initialShoot.endTime) {
          const [endH, endM] = dto.initialShoot.endTime.split(':').map(Number);
          endsAt = new Date(year, (month || 1) - 1, day || 1, endH || startH || 11, endM || 0);
          if (endsAt <= startsAt) {
            endsAt = new Date(startsAt.getTime() + 2 * 60 * 60 * 1000);
          }
        }

        const assigneeIds = Array.from(new Set(dto.initialShoot.assigneeIds ?? []));
        if (assigneeIds.length > 0) {
          const validUsers = await tx.user.findMany({
            where: { id: { in: assigneeIds }, tenantId },
            select: { id: true },
          });
          if (validUsers.length !== assigneeIds.length) {
            throw new BadRequestException('One or more assigned staff members do not belong to this studio');
          }

          const crewConflict = await tx.assignment.findFirst({
            where: {
              userId: { in: assigneeIds },
              deletedAt: null,
              shoot: {
                deletedAt: null,
                project: { tenantId },
                startsAt: { lt: endsAt },
                endsAt: { gt: startsAt },
              },
            },
            include: {
              shoot: { select: { title: true } },
              user: { select: { firstName: true, lastName: true, email: true } },
            },
          });
          if (crewConflict) {
            const crewName =
              [crewConflict.user.firstName, crewConflict.user.lastName].filter(Boolean).join(' ') ||
              crewConflict.user.email;
            throw new ConflictException(
              `${crewName} is already assigned to "${crewConflict.shoot.title}" during this time.`,
            );
          }
        }

        createdShoot = await tx.shoot.create({
          data: {
            projectId: project.id,
            title: dto.initialShoot.title || project.title,
            startsAt,
            endsAt,
            location: dto.initialShoot.location,
            assignments:
              assigneeIds.length > 0
                ? {
                    create: assigneeIds.map((userId) => ({
                      userId,
                      role: 'Photographer',
                    })),
                  }
                : undefined,
          },
        });
      }

      return {
        ...project,
        shoots: createdShoot ? [createdShoot] : [],
      };
    });
  }

  async findAll(
    tenantId: string,
    query?: ListQueryOptions,
    canViewClients = true,
    assignedUserId?: string,
  ) {
    const pagination = resolvePaginationParams(query);
    const where: Prisma.ProjectWhereInput = { tenantId };
    const andFilters: Prisma.ProjectWhereInput[] = [];

    if (pagination.search) {
      andFilters.push({
        OR: [
          { title: { contains: pagination.search, mode: 'insensitive' } },
          { description: { contains: pagination.search, mode: 'insensitive' } },
          { client: { firstName: { contains: pagination.search, mode: 'insensitive' } } },
          { client: { lastName: { contains: pagination.search, mode: 'insensitive' } } },
        ],
      });
    }

    if (assignedUserId) {
      andFilters.push({
        OR: [
          {
            shoots: {
              some: {
                deletedAt: null,
                assignments: { some: { userId: assignedUserId, deletedAt: null } },
              },
            },
          },
          { tasks: { some: { assigneeId: assignedUserId } } },
          { deliverables: { some: { deletedAt: null, assigneeId: assignedUserId } } },
        ],
      });
    }

    if (andFilters.length > 0) {
      where.AND = andFilters;
    }

    const [items, total] = await Promise.all([
      this.prisma.project.findMany({
        where,
        include: {
          client: canViewClients
            ? { select: { id: true, firstName: true, lastName: true, email: true } }
            : { select: { id: true, firstName: true, lastName: true } },
          _count: { select: { shoots: { where: { deletedAt: null } } } },
        },
        orderBy: { updatedAt: 'desc' },
        skip: pagination.skip,
        take: pagination.take,
      }),
      pagination.isPaginated ? this.prisma.project.count({ where }) : Promise.resolve(0),
    ]);

    return formatMaybePaginated(items, total, pagination);
  }

  async findOne(
    id: string,
    tenantId: string,
    canViewClients = true,
    assignedUserId?: string,
  ) {
    const project = await this.prisma.project.findFirst({
      where: { id, tenantId },
      include: {
        client: canViewClients
          ? true
          : { select: { id: true, firstName: true, lastName: true } },
        shoots: {
          where: {
            deletedAt: null,
            ...(assignedUserId
              ? { assignments: { some: { userId: assignedUserId, deletedAt: null } } }
              : {}),
          },
          orderBy: { startsAt: 'asc' },
          include: {
            assignments: {
              where: { deletedAt: null },
              include: {
                user: {
                  select: {
                    id: true,
                    firstName: true,
                    lastName: true,
                    email: true,
                    roles: true,
                  },
                },
              },
            },
          },
        },
        ...(assignedUserId
          ? {
              tasks: {
                where: { assigneeId: assignedUserId },
                select: { id: true },
              },
              deliverables: {
                where: { deletedAt: null, assigneeId: assignedUserId },
                select: { id: true },
              },
            }
          : {}),
      },
    });

    if (!project) {
      throw new NotFoundException(`Project with ID ${id} not found`);
    }

    if (assignedUserId) {
      const assignedShoots = ((project as any).shoots ?? []).filter((s: any) =>
        s.assignments?.some((a: any) => a.userId === assignedUserId),
      );
      const hasAssignment =
        assignedShoots.length > 0 ||
        ((project as any).tasks?.length ?? 0) > 0 ||
        ((project as any).deliverables?.length ?? 0) > 0;
      if (!hasAssignment) {
        throw new ForbiddenException('You are not assigned to this project');
      }
      return {
        ...project,
        shoots: assignedShoots,
      };
    }

    return project;
  }

  async update(id: string, updateProjectDto: UpdateProjectDto, tenantId: string) {
    const existing = await this.findOne(id, tenantId);
    assertOptimisticVersion(existing.version, updateProjectDto.version, 'Project');

    if (updateProjectDto.clientId) {
      await this.assertClientOwnership(updateProjectDto.clientId, tenantId);
    }

    const { startDate, endDate, version: _ignoredVersion, ...rest } = updateProjectDto;

    return this.prisma.project.update({
      where: { id },
      data: {
        ...rest,
        ...(startDate !== undefined ? { startDate: startDate ? new Date(startDate) : null } : {}),
        ...(endDate !== undefined ? { endDate: endDate ? new Date(endDate) : null } : {}),
        version: { increment: 1 },
      },
      include: { client: true },
    });
  }

  async remove(id: string, tenantId: string) {
    await this.findOne(id, tenantId);
    return this.prisma.project.delete({
      where: { id },
    });
  }

  async getProfitability(id: string, tenantId: string): Promise<ProjectProfitabilityDto> {
    const project = await this.prisma.project.findFirst({
      where: { id, tenantId },
      select: { id: true },
    });
    if (!project) {
      throw new NotFoundException('Project not found');
    }

    const [invoices, expenses] = await Promise.all([
      this.prisma.invoice.findMany({
        where: {
          projectId: id,
          tenantId,
          status: { not: InvoiceStatus.VOID },
        },
        select: {
          total: true,
          payments: {
            where: { tenantId },
            select: { amount: true },
          },
        },
      }),
      this.prisma.expense.findMany({
        where: { projectId: id, tenantId },
        select: { amount: true, status: true },
      }),
    ]);

    const totalBilled = sumMoney(invoices.map((inv) => inv.total));
    const totalCollected = sumMoney(
      invoices.flatMap((inv) => inv.payments.map((p) => p.amount)),
    );
    const totalExpenses = sumMoney(expenses.map((e) => e.amount));
    const pendingPayouts = sumMoney(
      expenses.filter((e) => e.status === 'PENDING').map((e) => e.amount),
    );
    const netProfit = totalCollected.minus(totalExpenses);
    const marginPercent = totalCollected.gt(ZERO_DECIMAL)
      ? netProfit.div(totalCollected).mul(100).toDecimalPlaces(1)
      : ZERO_DECIMAL;

    return {
      totalBilled: totalBilled.toFixed(2),
      totalCollected: totalCollected.toFixed(2),
      totalExpenses: totalExpenses.toFixed(2),
      pendingPayouts: pendingPayouts.toFixed(2),
      netProfit: netProfit.toFixed(2),
      marginPercent: marginPercent.toFixed(1),
    };
  }

  async updatePortal(id: string, tenantId: string, dto: { portalEnabled: boolean }) {
    const existing = await this.prisma.project.findFirst({
      where: { id, tenantId },
      select: { id: true, portalToken: true },
    });
    if (!existing) {
      throw new NotFoundException('Project not found');
    }

    const portalToken =
      dto.portalEnabled && !existing.portalToken
        ? randomBytes(32).toString('base64url')
        : existing.portalToken;

    return this.prisma.project.update({
      where: { id },
      data: {
        portalEnabled: dto.portalEnabled,
        portalToken,
      },
      select: {
        id: true,
        portalEnabled: true,
        portalToken: true,
      },
    });
  }

  async regeneratePortal(id: string, tenantId: string) {
    const existing = await this.prisma.project.findFirst({
      where: { id, tenantId },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('Project not found');
    }

    const portalToken = randomBytes(32).toString('base64url');
    return this.prisma.project.update({
      where: { id },
      data: { portalToken },
      select: {
        id: true,
        portalEnabled: true,
        portalToken: true,
      },
    });
  }

  async getPublicPortal(token: string): Promise<PublicClientPortalDto> {
    if (!token || token.length < 16) {
      throw new NotFoundException('Client portal not found');
    }

    const project = await this.prisma.project.findFirst({
      where: {
        portalToken: token,
        portalEnabled: true,
      },
      select: {
        title: true,
        status: true,
        tenant: {
          select: {
            name: true,
            logoUrl: true,
            brandColor: true,
            currencyCode: true,
            bankName: true,
            bankAccountName: true,
            bankAccountNumber: true,
            bankBranch: true,
            paymentInstructions: true,
          },
        },
        client: {
          select: { firstName: true, lastName: true },
        },
        shoots: {
          orderBy: { startsAt: 'asc' },
          select: {
            title: true,
            startsAt: true,
            endsAt: true,
            location: true,
          },
        },
        deliverables: {
          orderBy: [{ position: 'asc' }, { dueDate: 'asc' }],
          select: {
            title: true,
            type: true,
            stage: true,
            dueDate: true,
            deliveryUrl: true,
          },
        },
        invoices: {
          where: { status: { not: InvoiceStatus.VOID } },
          orderBy: { issuedDate: 'desc' },
          select: {
            number: true,
            status: true,
            issuedDate: true,
            dueDate: true,
            total: true,
            balanceDue: true,
            payments: {
              select: { amount: true },
            },
          },
        },
      },
    });

    if (!project) {
      throw new NotFoundException('Client portal not found or disabled');
    }

    const totalBilledDec = sumMoney(project.invoices.map((inv) => inv.total));
    const totalPaidDec = sumMoney(
      project.invoices.flatMap((inv) => inv.payments.map((p) => p.amount)),
    );
    const balanceDueDec = totalBilledDec.minus(totalPaidDec).gt(ZERO_DECIMAL)
      ? totalBilledDec.minus(totalPaidDec)
      : ZERO_DECIMAL;

    return {
      studioName: project.tenant.name,
      studioLogoUrl: project.tenant.logoUrl,
      brandColor: project.tenant.brandColor,
      currencyCode: project.tenant.currencyCode,
      bankDetails: {
        bankName: project.tenant.bankName,
        bankAccountName: project.tenant.bankAccountName,
        bankAccountNumber: project.tenant.bankAccountNumber,
        bankBranch: project.tenant.bankBranch,
        paymentInstructions: project.tenant.paymentInstructions,
      },
      projectTitle: project.title,
      projectStatus: project.status,
      clientName: [project.client.firstName, project.client.lastName].filter(Boolean).join(' '),
      shoots: project.shoots.map((s) => ({
        title: s.title,
        date: s.startsAt.toISOString(),
        startTime: s.startsAt.toISOString(),
        endTime: s.endsAt.toISOString(),
        location: s.location,
      })),
      deliverables: project.deliverables.map((d) => ({
        title: d.title,
        type: d.type,
        stage: d.stage,
        dueDate: d.dueDate ? d.dueDate.toISOString() : null,
        deliveryUrl:
          d.stage === DeliverableStage.CLIENT_PROOFING || d.stage === DeliverableStage.DELIVERED
            ? d.deliveryUrl
            : null,
      })),
      invoices: project.invoices.map((inv) => {
        const paid = sumMoney(inv.payments.map((p) => p.amount));
        return {
          invoiceNumber: inv.number,
          status: inv.status,
          issueDate: inv.issuedDate.toISOString(),
          dueDate: inv.dueDate.toISOString(),
          total: new Prisma.Decimal(inv.total).toFixed(2),
          amountPaid: paid.toFixed(2),
          balanceDue: new Prisma.Decimal(inv.balanceDue).toFixed(2),
        };
      }),
      financialSummary: {
        totalBilled: totalBilledDec.toFixed(2),
        totalPaid: totalPaidDec.toFixed(2),
        balanceDue: balanceDueDec.toFixed(2),
      },
    };
  }
}

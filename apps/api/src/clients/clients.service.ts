import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { InvoiceStatus } from '@lumi/shared';
import {
  assertOptimisticVersion,
  formatMaybePaginated,
  ListQueryOptions,
  resolvePaginationParams,
} from '../common/utils/pagination.util';
import { sumMoney, ZERO_DECIMAL } from '../finance/decimal.util';
import { PrismaService } from '../prisma/prisma.service';
import { CreateClientDto } from './dto/create-client.dto';
import { CreateClientContactDto } from './dto/create-client-contact.dto';
import { CreateNoteDto } from './dto/create-note.dto';
import { UpdateClientDto } from './dto/update-client.dto';

@Injectable()
export class ClientsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(createClientDto: CreateClientDto, tenantId: string) {
    return this.prisma.client.create({
      data: {
        ...createClientDto,
        tenantId,
      },
    });
  }

  async findAll(tenantId: string, query?: ListQueryOptions, canViewFinance = true) {
    const pagination = resolvePaginationParams(query);
    const where: Prisma.ClientWhereInput = { tenantId };

    if (pagination.search) {
      where.OR = [
        { firstName: { contains: pagination.search, mode: 'insensitive' } },
        { lastName: { contains: pagination.search, mode: 'insensitive' } },
        { email: { contains: pagination.search, mode: 'insensitive' } },
        { phone: { contains: pagination.search, mode: 'insensitive' } },
      ];
    }

    const now = new Date();
    const [items, total] = await Promise.all([
      this.prisma.client.findMany({
        where,
        include: {
          projects: {
            select: {
              id: true,
              status: true,
              shoots: {
                where: { startsAt: { gte: now }, status: 'SCHEDULED' },
                orderBy: { startsAt: 'asc' },
                take: 1,
                select: { startsAt: true },
              },
            },
          },
          invoices: {
            where: { status: { not: InvoiceStatus.VOID } },
            select: {
              total: true,
              balanceDue: true,
              dueDate: true,
              status: true,
              payments: { select: { amount: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: pagination.skip,
        take: pagination.take,
      }),
      pagination.isPaginated ? this.prisma.client.count({ where }) : Promise.resolve(0),
    ]);

    const enriched = items.map((client) => {
      const activeProjectsCount = client.projects.filter(
        (p) => p.status !== 'COMPLETED' && p.status !== 'CANCELLED',
      ).length;
      const totalProjectsCount = client.projects.length;

      const upcomingShoots = client.projects
        .flatMap((p) => p.shoots.map((s) => s.startsAt))
        .sort((a, b) => a.getTime() - b.getTime());
      const nextShootDate = upcomingShoots[0]?.toISOString() ?? null;

      const lifetimeValue = Number(
        sumMoney(client.invoices.flatMap((inv) => inv.payments.map((p) => p.amount))).toFixed(2),
      );
      const balanceDue = Number(sumMoney(client.invoices.map((inv) => inv.balanceDue)).toFixed(2));
      const overdueAmount = Number(
        sumMoney(
          client.invoices
            .filter((inv) => inv.dueDate < now && Number(inv.balanceDue) > 0)
            .map((inv) => inv.balanceDue),
        ).toFixed(2),
      );

      const { projects: _p, invoices: _i, ...rest } = client;
      return {
        ...rest,
        activeProjectsCount,
        totalProjectsCount,
        nextShootDate,
        ...(canViewFinance
          ? {
              lifetimeValue,
              balanceDue,
              overdueAmount,
            }
          : {}),
      };
    });

    return formatMaybePaginated(enriched, total, pagination);
  }

  async findOne(id: string, tenantId: string) {
    const client = await this.prisma.client.findFirst({
      where: { id, tenantId },
      include: {
        notes: {
          include: { author: { select: { id: true, firstName: true, lastName: true } } },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!client) {
      throw new NotFoundException(`Client #${id} not found`);
    }

    return client;
  }

  async getOverview(id: string, tenantId: string, canViewFinance = true) {
    const now = new Date();
    const client = await this.prisma.client.findFirst({
      where: { id, tenantId },
      include: {
        contacts: { orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }] },
        notes: {
          include: { author: { select: { id: true, firstName: true, lastName: true } } },
          orderBy: { createdAt: 'desc' },
        },
        projects: {
          where: { tenantId },
          orderBy: { createdAt: 'desc' },
          include: {
            shoots: {
              orderBy: { startsAt: 'asc' },
            },
          },
        },
        invoices: {
          where: { tenantId },
          orderBy: { issuedDate: 'desc' },
          include: {
            project: { select: { id: true, title: true } },
            payments: {
              where: { tenantId },
              orderBy: { date: 'desc' },
            },
          },
        },
      },
    });

    if (!client) {
      throw new NotFoundException(`Client #${id} not found`);
    }

    const nonVoidInvoices = client.invoices.filter((inv) => inv.status !== InvoiceStatus.VOID);
    const totalBilledDec = sumMoney(nonVoidInvoices.map((inv) => inv.total));
    const allPayments = nonVoidInvoices.flatMap((inv) =>
      inv.payments.map((p) => ({
        ...p,
        invoiceNumber: inv.number,
        invoiceId: inv.id,
      })),
    );
    const totalPaidDec = sumMoney(allPayments.map((p) => p.amount));
    const balanceDueDec = totalBilledDec.minus(totalPaidDec).greaterThan(ZERO_DECIMAL)
      ? totalBilledDec.minus(totalPaidDec)
      : ZERO_DECIMAL;
    const overdueDec = sumMoney(
      nonVoidInvoices
        .filter((inv) => inv.dueDate < now && Number(inv.balanceDue) > 0)
        .map((inv) => inv.balanceDue),
    );

    const allShoots = client.projects.flatMap((p) =>
      p.shoots.map((s) => ({ ...s, projectTitle: p.title })),
    );
    const upcomingShoots = allShoots
      .filter((s) => s.startsAt >= now && s.status === 'SCHEDULED')
      .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());

    const milestones = [
      ...client.projects.map((p) => ({
        id: `proj-${p.id}`,
        type: 'PROJECT_CREATED',
        title: `Project created: ${p.title}`,
        timestamp: p.createdAt,
      })),
      ...(canViewFinance
        ? [
            ...client.invoices.map((inv) => ({
              id: `inv-${inv.id}`,
              type: 'INVOICE_ISSUED',
              title: `Invoice ${inv.number} (${inv.status}) — $${Number(inv.total).toFixed(2)}`,
              timestamp: inv.issuedDate,
            })),
            ...allPayments.map((pay) => ({
              id: `pay-${pay.id}`,
              type: 'PAYMENT_RECEIVED',
              title: `Payment received ($${Number(pay.amount).toFixed(2)}) for ${pay.invoiceNumber}`,
              timestamp: pay.date,
            })),
          ]
        : []),
    ].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

    const { invoices: _invoices, ...clientWithoutInvoices } = client;

    return {
      client: canViewFinance ? client : { ...clientWithoutInvoices, invoices: [] },
      summary: canViewFinance
        ? {
            totalBilled: Number(totalBilledDec.toFixed(2)),
            totalPaid: Number(totalPaidDec.toFixed(2)),
            balanceDue: Number(balanceDueDec.toFixed(2)),
            overdueAmount: Number(overdueDec.toFixed(2)),
            nextShootDate: upcomingShoots[0]?.startsAt.toISOString() ?? null,
          }
        : {
            nextShootDate: upcomingShoots[0]?.startsAt.toISOString() ?? null,
          },
      upcomingShoots,
      payments: canViewFinance
        ? allPayments.sort(
            (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
          )
        : [],
      milestones,
    };
  }

  async addContact(clientId: string, dto: CreateClientContactDto, tenantId: string) {
    await this.findOne(clientId, tenantId);
    return this.prisma.clientContact.create({
      data: {
        ...dto,
        clientId,
        tenantId,
      },
    });
  }

  async removeContact(clientId: string, contactId: string, tenantId: string) {
    await this.findOne(clientId, tenantId);
    const existing = await this.prisma.clientContact.findFirst({
      where: { id: contactId, clientId, tenantId },
    });
    if (!existing) {
      throw new NotFoundException(`Contact #${contactId} not found`);
    }
    return this.prisma.clientContact.delete({ where: { id: contactId } });
  }

  async update(id: string, updateClientDto: UpdateClientDto, tenantId: string) {
    const existing = await this.findOne(id, tenantId);
    assertOptimisticVersion(existing.version, updateClientDto.version, 'Client');

    const { version: _ignoredVersion, ...rest } = updateClientDto;

    return this.prisma.client.update({
      where: { id },
      data: {
        ...rest,
        version: { increment: 1 },
      },
    });
  }

  async remove(id: string, tenantId: string) {
    await this.findOne(id, tenantId);
    return this.prisma.client.delete({
      where: { id },
    });
  }

  async addNote(
    clientId: string,
    createNoteDto: CreateNoteDto,
    userId: string,
    tenantId: string,
  ) {
    await this.findOne(clientId, tenantId);

    return this.prisma.clientNote.create({
      data: {
        ...createNoteDto,
        clientId,
        authorId: userId,
      },
    });
  }

  async findAllGlobal(query?: ListQueryOptions) {
    const pagination = resolvePaginationParams(query);
    const where: Prisma.ClientWhereInput = {};

    if (pagination.search) {
      where.OR = [
        { firstName: { contains: pagination.search, mode: 'insensitive' } },
        { lastName: { contains: pagination.search, mode: 'insensitive' } },
        { email: { contains: pagination.search, mode: 'insensitive' } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.client.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: pagination.skip,
        take: pagination.take,
        include: {
          tenant: { select: { name: true, slug: true } },
        },
      }),
      pagination.isPaginated ? this.prisma.client.count({ where }) : Promise.resolve(0),
    ]);

    return formatMaybePaginated(items, total, pagination);
  }

  async findOneGlobal(id: string) {
    const client = await this.prisma.client.findUnique({
      where: { id },
      include: {
        tenant: { select: { name: true, slug: true } },
        notes: {
          include: { author: { select: { id: true, firstName: true, lastName: true } } },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!client) {
      throw new NotFoundException(`Client #${id} not found`);
    }

    return client;
  }

}

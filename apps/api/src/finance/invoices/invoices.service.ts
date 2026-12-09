import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { InvoiceStatus } from '@lumi/shared';
import {
  assertOptimisticVersion,
  formatMaybePaginated,
  ListQueryOptions,
  resolvePaginationParams,
} from '../../common/utils/pagination.util';
import { PrismaService } from '../../prisma/prisma.service';
import { calculateExactInvoiceTotals, sumMoney, ZERO_DECIMAL } from '../decimal.util';
import { CreateInvoiceDto } from './dto/create-invoice.dto';
import { UpdateInvoiceDto } from './dto/update-invoice.dto';

@Injectable()
export class InvoicesService {
  constructor(private readonly prisma: PrismaService) {}

  private async assertRelationsBelongToTenant(
    tenantId: string,
    clientId?: string,
    projectId?: string | null,
  ): Promise<void> {
    if (clientId) {
      const client = await this.prisma.client.findFirst({
        where: { id: clientId, tenantId },
        select: { id: true },
      });
      if (!client) {
        throw new BadRequestException('Client not found in this studio');
      }
    }
    if (projectId) {
      const project = await this.prisma.project.findFirst({
        where: { id: projectId, tenantId },
        select: { id: true },
      });
      if (!project) {
        throw new BadRequestException('Project not found in this studio');
      }
    }
  }

  private async nextInvoiceNumber(
    tx: Prisma.TransactionClient,
    tenantId: string,
  ): Promise<string> {
    const tenant = await tx.tenant.update({
      where: { id: tenantId },
      data: { invoiceSeq: { increment: 1 } },
      select: { invoiceSeq: true },
    });

    let seq = tenant.invoiceSeq;

    // Backfill sequence safely on studios that already created legacy invoices before Phase 3
    if (seq === 1) {
      const existingCount = await tx.invoice.count({
        where: { tenantId },
      });
      if (existingCount >= 1) {
        const bumped = await tx.tenant.update({
          where: { id: tenantId },
          data: { invoiceSeq: existingCount + 1 },
          select: { invoiceSeq: true },
        });
        seq = bumped.invoiceSeq;
      }
    }

    return `INV-${String(seq).padStart(4, '0')}`;
  }

  async create(tenantId: string, _userId: string, createInvoiceDto: CreateInvoiceDto) {
    let resolvedClientId = createInvoiceDto.clientId;

    if (createInvoiceDto.projectId) {
      const project = await this.prisma.project.findFirst({
        where: { id: createInvoiceDto.projectId, tenantId },
        select: { id: true, clientId: true },
      });
      if (!project) {
        throw new BadRequestException('Project not found in this studio');
      }
      if (createInvoiceDto.clientId && createInvoiceDto.clientId !== project.clientId) {
        throw new BadRequestException('Provided clientId does not match the selected project');
      }
      resolvedClientId = project.clientId;
    } else {
      if (!resolvedClientId) {
        throw new BadRequestException('Either clientId or projectId must be provided');
      }
      await this.assertRelationsBelongToTenant(tenantId, resolvedClientId, undefined);
    }

    const dueDate = new Date(createInvoiceDto.dueDate);
    if (Number.isNaN(dueDate.getTime())) {
      throw new BadRequestException('Invalid invoice due date');
    }

    const totals = calculateExactInvoiceTotals({
      items: createInvoiceDto.items,
      taxRate: createInvoiceDto.taxRate ?? 0,
      discount: createInvoiceDto.discount ?? 0,
      paidAmount: ZERO_DECIMAL,
    });

    const initialStatus = createInvoiceDto.status || InvoiceStatus.DRAFT;
    const balanceDue = initialStatus === InvoiceStatus.VOID ? ZERO_DECIMAL : totals.balanceDue;

    return this.prisma.$transaction(async (tx) => {
      const number = await this.nextInvoiceNumber(tx, tenantId);

      return tx.invoice.create({
        data: {
          tenantId,
          number,
          clientId: resolvedClientId!,
          projectId: createInvoiceDto.projectId ?? null,
          status: initialStatus,
          dueDate,
          issuedDate: createInvoiceDto.issuedDate ? new Date(createInvoiceDto.issuedDate) : undefined,
          notes: createInvoiceDto.notes,
          terms: createInvoiceDto.terms,
          subtotal: totals.subtotal,
          taxRate: totals.taxRate,
          taxAmount: totals.taxAmount,
          discount: totals.discount,
          total: totals.total,
          balanceDue,
          items: {
            create: totals.lines.map((line) => ({
              description: line.description,
              quantity: line.quantity,
              unitPrice: line.unitPrice,
              total: line.total,
            })),
          },
        },
        include: { items: true, client: true },
      });
    });
  }

  async findAll(
    tenantId: string,
    projectId?: string,
    status?: string,
    query?: ListQueryOptions,
  ) {
    const pagination = resolvePaginationParams(query);
    const where: Prisma.InvoiceWhereInput = { tenantId };

    if (projectId) {
      where.projectId = projectId;
    }

    if (status) {
      if (status === InvoiceStatus.OVERDUE) {
        where.status = { notIn: [InvoiceStatus.PAID, InvoiceStatus.VOID, InvoiceStatus.DRAFT] };
        where.dueDate = { lt: new Date() };
      } else {
        where.status = status;
      }
    }

    if (pagination.search) {
      where.OR = [
        { number: { contains: pagination.search, mode: 'insensitive' } },
        { client: { firstName: { contains: pagination.search, mode: 'insensitive' } } },
        { client: { lastName: { contains: pagination.search, mode: 'insensitive' } } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.invoice.findMany({
        where,
        orderBy: { dueDate: 'asc' },
        skip: pagination.skip,
        take: pagination.take,
        include: {
          client: true,
        },
      }),
      pagination.isPaginated ? this.prisma.invoice.count({ where }) : Promise.resolve(0),
    ]);

    return formatMaybePaginated(items, total, pagination);
  }

  async findOne(id: string, tenantId: string) {
    const invoice = await this.prisma.invoice.findFirst({
      where: { id, tenantId },
      include: {
        items: true,
        payments: { where: { deletedAt: null }, orderBy: { date: 'desc' } },
        client: true,
      },
    });
    if (!invoice) {
      throw new NotFoundException('Invoice not found');
    }
    return invoice;
  }

  async sendInvoice(id: string, tenantId: string) {
    const existing = await this.findOne(id, tenantId);
    if (existing.status === InvoiceStatus.VOID) {
      throw new BadRequestException('Cannot send a voided invoice');
    }
    if (existing.status === InvoiceStatus.PAID) {
      return existing;
    }

    const nextStatus = existing.balanceDue.lte(ZERO_DECIMAL)
      ? InvoiceStatus.PAID
      : existing.payments.length > 0
        ? InvoiceStatus.PARTIAL
        : InvoiceStatus.SENT;

    return this.prisma.invoice.update({
      where: { id },
      data: {
        status: nextStatus,
        issuedDate: existing.status === InvoiceStatus.DRAFT ? new Date() : existing.issuedDate,
        version: { increment: 1 },
      },
      include: { items: true, client: true, payments: { where: { deletedAt: null } } },
    });
  }

  async voidInvoice(id: string, tenantId: string) {
    const existing = await this.findOne(id, tenantId);
    if (existing.status === InvoiceStatus.VOID) {
      return existing;
    }

    const paidTotal = sumMoney(existing.payments.map((p) => p.amount));
    if (paidTotal.gt(ZERO_DECIMAL)) {
      throw new ConflictException(
        'Cannot void an invoice that has recorded payments. Remove or refund payments first.',
      );
    }

    return this.prisma.invoice.update({
      where: { id },
      data: {
        status: InvoiceStatus.VOID,
        balanceDue: ZERO_DECIMAL,
        version: { increment: 1 },
      },
      include: { items: true, client: true, payments: { where: { deletedAt: null } } },
    });
  }

  async update(id: string, tenantId: string, dto: UpdateInvoiceDto) {
    const existing = await this.findOne(id, tenantId);
    assertOptimisticVersion(existing.version, dto.version, 'Invoice');

    if (existing.status === InvoiceStatus.VOID && dto.status !== InvoiceStatus.VOID) {
      throw new BadRequestException('Voided invoices are locked and cannot be modified');
    }

    if (dto.status === InvoiceStatus.VOID) {
      return this.voidInvoice(id, tenantId);
    }

    await this.assertRelationsBelongToTenant(tenantId, dto.clientId, dto.projectId);

    const paidSoFar = sumMoney(existing.payments.map((p) => p.amount));
    const hasFinancialChanges =
      dto.items !== undefined || dto.taxRate !== undefined || dto.discount !== undefined;

    const sourceItems =
      dto.items ??
      existing.items.map((item) => ({
        description: item.description,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
      }));

    const calculated = hasFinancialChanges
      ? calculateExactInvoiceTotals({
          items: sourceItems,
          taxRate: dto.taxRate !== undefined ? dto.taxRate : existing.taxRate,
          discount: dto.discount !== undefined ? dto.discount : existing.discount,
          paidAmount: paidSoFar,
        })
      : {
          lines: [],
          subtotal: existing.subtotal,
          taxRate: existing.taxRate,
          taxAmount: existing.taxAmount,
          discount: existing.discount,
          total: existing.total,
          balanceDue: existing.balanceDue,
        };

    // Derive mathematically consistent status
    let resolvedStatus = dto.status ?? existing.status;
    if (resolvedStatus !== InvoiceStatus.VOID) {
      if (paidSoFar.gt(ZERO_DECIMAL)) {
        resolvedStatus = calculated.balanceDue.isZero()
          ? InvoiceStatus.PAID
          : InvoiceStatus.PARTIAL;
      } else if (resolvedStatus === InvoiceStatus.PAID && !calculated.balanceDue.isZero()) {
        resolvedStatus = InvoiceStatus.SENT;
      }
    }

    const updateData: Prisma.InvoiceUncheckedUpdateInput = {
      ...(dto.clientId !== undefined ? { clientId: dto.clientId } : {}),
      ...(dto.projectId !== undefined ? { projectId: dto.projectId } : {}),
      ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
      ...(dto.terms !== undefined ? { terms: dto.terms } : {}),
      ...(dto.dueDate !== undefined ? { dueDate: new Date(dto.dueDate) } : {}),
      ...(dto.issuedDate !== undefined ? { issuedDate: new Date(dto.issuedDate) } : {}),
      status: resolvedStatus,
      subtotal: calculated.subtotal,
      taxRate: calculated.taxRate,
      taxAmount: calculated.taxAmount,
      discount: calculated.discount,
      total: calculated.total,
      balanceDue: calculated.balanceDue,
      version: { increment: 1 },
    };

    if (dto.items) {
      return this.prisma.$transaction(async (tx) => {
        await tx.invoiceItem.deleteMany({ where: { invoiceId: id } });
        await tx.invoiceItem.createMany({
          data: calculated.lines.map((line) => ({
            invoiceId: id,
            description: line.description,
            quantity: line.quantity,
            unitPrice: line.unitPrice,
            total: line.total,
          })),
        });
        return tx.invoice.update({
          where: { id },
          data: updateData,
          include: { items: true, client: true, payments: { where: { deletedAt: null } } },
        });
      });
    }

    return this.prisma.invoice.update({
      where: { id },
      data: updateData,
      include: { items: true, client: true, payments: { where: { deletedAt: null } } },
    });
  }

  async remove(id: string, tenantId: string) {
    const existing = await this.findOne(id, tenantId);
    if (existing.payments.length > 0) {
      throw new ConflictException(
        'Cannot delete an invoice that has recorded payments. Remove payments or void the invoice instead.',
      );
    }

    return this.prisma.invoice.delete({
      where: { id },
    });
  }
}

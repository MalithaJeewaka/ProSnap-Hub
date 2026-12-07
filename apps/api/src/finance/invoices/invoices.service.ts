import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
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

  private calculateTotals(dto: {
    items: Array<{ quantity: number; unitPrice: number }>;
    taxRate?: number;
    discount?: number;
  }) {
    let subtotal = 0;
    for (const item of dto.items) {
      subtotal += item.quantity * item.unitPrice;
    }

    const taxRate = dto.taxRate || 0;
    const discount = dto.discount || 0;
    const taxAmount = (subtotal * taxRate) / 100;
    const total = Math.max(0, subtotal + taxAmount - discount);

    return { subtotal, taxAmount, total, balanceDue: total };
  }

  async create(tenantId: string, _userId: string, createInvoiceDto: CreateInvoiceDto) {
    await this.assertRelationsBelongToTenant(
      tenantId,
      createInvoiceDto.clientId,
      createInvoiceDto.projectId,
    );

    const totals = this.calculateTotals(createInvoiceDto);
    const number = `INV-${Date.now().toString().slice(-6)}`;

    return this.prisma.invoice.create({
      data: {
        tenantId,
        number,
        clientId: createInvoiceDto.clientId,
        projectId: createInvoiceDto.projectId ?? null,
        status: createInvoiceDto.status || 'DRAFT',
        dueDate: new Date(createInvoiceDto.dueDate),
        issuedDate: createInvoiceDto.issuedDate ? new Date(createInvoiceDto.issuedDate) : undefined,
        notes: createInvoiceDto.notes,
        terms: createInvoiceDto.terms,
        subtotal: totals.subtotal,
        taxRate: createInvoiceDto.taxRate || 0,
        taxAmount: totals.taxAmount,
        discount: createInvoiceDto.discount || 0,
        total: totals.total,
        balanceDue: totals.balanceDue,
        items: {
          create: createInvoiceDto.items.map((item) => ({
            description: item.description,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            total: item.quantity * item.unitPrice,
          })),
        },
      },
      include: { items: true, client: true },
    });
  }

  async findAll(tenantId: string, projectId?: string, status?: string) {
    const where: Prisma.InvoiceWhereInput = { tenantId };

    if (projectId) {
      where.projectId = projectId;
    }

    if (status) {
      if (status === 'OVERDUE') {
        where.status = { notIn: ['PAID', 'VOID', 'DRAFT'] };
        where.dueDate = { lt: new Date() };
      } else {
        where.status = status;
      }
    }

    return this.prisma.invoice.findMany({
      where,
      orderBy: { dueDate: 'asc' },
      include: {
        client: true,
      },
    });
  }

  async findOne(id: string, tenantId: string) {
    const invoice = await this.prisma.invoice.findFirst({
      where: { id, tenantId },
      include: { items: true, payments: true, client: true },
    });
    if (!invoice) {
      throw new NotFoundException('Invoice not found');
    }
    return invoice;
  }

  async update(id: string, tenantId: string, dto: UpdateInvoiceDto) {
    const existing = await this.findOne(id, tenantId);
    await this.assertRelationsBelongToTenant(tenantId, dto.clientId, dto.projectId);

    const paidSoFar = existing.payments.reduce((sum, p) => sum + Number(p.amount), 0);

    let totals = {
      subtotal: Number(existing.subtotal),
      taxAmount: Number(existing.taxAmount),
      total: Number(existing.total),
      balanceDue: Number(existing.balanceDue),
    };

    if (dto.items) {
      const taxRate = dto.taxRate !== undefined ? dto.taxRate : Number(existing.taxRate);
      const discount = dto.discount !== undefined ? dto.discount : Number(existing.discount);
      const computed = this.calculateTotals({ items: dto.items, taxRate, discount });
      totals = {
        ...computed,
        balanceDue: Math.max(0, computed.total - paidSoFar),
      };
    } else if (dto.taxRate !== undefined || dto.discount !== undefined) {
      const taxRate = dto.taxRate !== undefined ? dto.taxRate : Number(existing.taxRate);
      const discount = dto.discount !== undefined ? dto.discount : Number(existing.discount);
      const subtotal = Number(existing.subtotal);
      const taxAmount = (subtotal * taxRate) / 100;
      const total = Math.max(0, subtotal + taxAmount - discount);
      totals = {
        subtotal,
        taxAmount,
        total,
        balanceDue: Math.max(0, total - paidSoFar),
      };
    }

    const updateData: Prisma.InvoiceUncheckedUpdateInput = {
      ...(dto.clientId !== undefined ? { clientId: dto.clientId } : {}),
      ...(dto.projectId !== undefined ? { projectId: dto.projectId } : {}),
      ...(dto.status !== undefined ? { status: dto.status } : {}),
      ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
      ...(dto.terms !== undefined ? { terms: dto.terms } : {}),
      ...(dto.dueDate !== undefined ? { dueDate: new Date(dto.dueDate) } : {}),
      ...(dto.taxRate !== undefined ? { taxRate: dto.taxRate } : {}),
      ...(dto.discount !== undefined ? { discount: dto.discount } : {}),
      ...totals,
    };

    if (dto.items) {
      const itemsToCreate = dto.items;
      return this.prisma.$transaction(async (tx) => {
        await tx.invoiceItem.deleteMany({ where: { invoiceId: id } });
        await tx.invoiceItem.createMany({
          data: itemsToCreate.map((item) => ({
            invoiceId: id,
            description: item.description,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            total: item.quantity * item.unitPrice,
          })),
        });
        return tx.invoice.update({
          where: { id },
          data: updateData,
          include: { items: true, client: true, payments: true },
        });
      });
    }

    return this.prisma.invoice.update({
      where: { id },
      data: updateData,
      include: { items: true, client: true, payments: true },
    });
  }

  async remove(id: string, tenantId: string) {
    await this.findOne(id, tenantId);
    return this.prisma.invoice.delete({
      where: { id },
    });
  }
}

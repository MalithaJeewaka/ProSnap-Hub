import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateInvoiceDto } from './dto/create-invoice.dto';
import { Prisma } from '@prisma/client';

@Injectable()
export class InvoicesService {
  constructor(private readonly prisma: PrismaService) {}

  private calculateTotals(dto: CreateInvoiceDto) {
    let subtotal = 0;
    dto.items.forEach(item => {
        subtotal += item.quantity * item.unitPrice;
    });

    const taxRate = dto.taxRate || 0;
    const discount = dto.discount || 0;

    const taxAmount = (subtotal * taxRate) / 100;
    const total = subtotal + taxAmount - discount;
    const balanceDue = total; // Assuming no initial payment

    return { subtotal, taxAmount, total, balanceDue };
  }

  async create(tenantId: string, userId: string, createInvoiceDto: CreateInvoiceDto) {
    const totals = this.calculateTotals(createInvoiceDto);

    // sequential number logic (simple version: INV-{timestamp})
    // In prod, use a separate counter or max(number) + 1
    const number = `INV-${Date.now().toString().slice(-6)}`; 

    return this.prisma.invoice.create({
      data: {
        tenantId,
        number,
        clientId: createInvoiceDto.clientId,
        projectId: createInvoiceDto.projectId,
        status: createInvoiceDto.status || 'DRAFT',
        dueDate: new Date(createInvoiceDto.dueDate),
        notes: createInvoiceDto.notes,
        terms: createInvoiceDto.terms,
        
        subtotal: totals.subtotal,
        taxRate: createInvoiceDto.taxRate || 0,
        taxAmount: totals.taxAmount,
        discount: createInvoiceDto.discount || 0,
        total: totals.total,
        balanceDue: totals.balanceDue,

        items: {
            create: createInvoiceDto.items.map(item => ({
                description: item.description,
                quantity: item.quantity,
                unitPrice: item.unitPrice,
                total: item.quantity * item.unitPrice
            }))
        }
      },
      include: { items: true, client: true }
    });
  }

  async findAll(tenantId: string, projectId?: string, status?: string) {
    const where: any = { tenantId };

    if (projectId) {
        where.projectId = projectId;
    }

    if (status) {
        if (status === 'OVERDUE') {
            where.status = { not: 'PAID' };
            where.dueDate = { lt: new Date() };
        } else {
            where.status = status;
        }
    }

    return this.prisma.invoice.findMany({
      where,
      orderBy: { dueDate: 'asc' }, // Urgent things first
      include: {
        client: true, // Include client details for list view
      }
    });
  }

  async findOne(id: string, tenantId: string) {
    const invoice = await this.prisma.invoice.findFirst({
        where: { id, tenantId },
        include: { items: true, payments: true, client: true }
    });
    if (!invoice) throw new NotFoundException('Invoice not found');
    return invoice;
  }

  async update(id: string, tenantId: string, dto: any) {
    // 1. Get existing invoice to verify ownership
    const existing = await this.findOne(id, tenantId);

    // 2. If items are being updated, we need to recalculate totals
    let totals = {
        subtotal: Number(existing.subtotal),
        taxAmount: Number(existing.taxAmount),
        total: Number(existing.total),
        balanceDue: Number(existing.balanceDue)
    };

    if (dto.items) {
        // This is a simplified "replace all" approach or specific update logic?
        // For simplicity in this MVP, if items are provided, we Recalculate based on the NEW list 
        // (assuming the FE sends the full current state of items). 
        // ACTUALLY, mixing update/create/delete in one go is hard with Prisma's neat nested writes unless we replace all.
        // Strategy: Delete all existing items for this invoice and recreate them.
        
        // Calculate new totals from DTO items
        let newSubtotal = 0;
        dto.items.forEach((item: any) => {
            newSubtotal += item.quantity * item.unitPrice;
        });
        
        const taxRate = dto.taxRate !== undefined ? dto.taxRate : Number(existing.taxRate);
        const discount = dto.discount !== undefined ? dto.discount : Number(existing.discount);
        
        const newTaxAmount = (newSubtotal * taxRate) / 100;
        const newTotal = newSubtotal + newTaxAmount - discount;
        
        totals = {
            subtotal: newSubtotal,
            taxAmount: newTaxAmount,
            total: newTotal,
            balanceDue: newTotal // Logic for partial payments would need to subtract existing payments here
        };
    } else if (dto.taxRate !== undefined || dto.discount !== undefined) {
         // Recalc only tax/discount changes
         const taxRate = dto.taxRate !== undefined ? dto.taxRate : Number(existing.taxRate);
         const discount = dto.discount !== undefined ? dto.discount : Number(existing.discount);
         
         const subtotal = Number(existing.subtotal);
         const taxAmount = (subtotal * taxRate) / 100;
         const total = subtotal + taxAmount - discount;

         totals = { subtotal, taxAmount, total, balanceDue: total };
    }

    // Prepare update data
    const updateData: any = {
        status: dto.status,
        notes: dto.notes,
        terms: dto.terms,
        dueDate: dto.dueDate ? new Date(dto.dueDate) : undefined,
        taxRate: dto.taxRate,
        discount: dto.discount,
        ...totals
    };

    // If items are present, use a transaction to replace them
    if (dto.items) {
        return this.prisma.$transaction(async (tx) => {
            // Delete old items
            await tx.invoiceItem.deleteMany({ where: { invoiceId: id } });
            
            // Create new items
            await tx.invoiceItem.createMany({
                data: dto.items.map((item: any) => ({
                    invoiceId: id,
                    description: item.description,
                    quantity: item.quantity,
                    unitPrice: item.unitPrice,
                    total: item.quantity * item.unitPrice
                }))
            });

            // Update Invoice Header
            return tx.invoice.update({
                where: { id },
                data: updateData,
                include: { items: true, client: true }
            });
        });
    }

    // Simple update without items
    return this.prisma.invoice.update({
        where: { id },
        data: updateData,
        include: { items: true, client: true }
    });
  }

  async remove(id: string, tenantId: string) {
      // Check existence
      await this.findOne(id, tenantId);
      
      return this.prisma.invoice.delete({
          where: { id }
      });
  }
}

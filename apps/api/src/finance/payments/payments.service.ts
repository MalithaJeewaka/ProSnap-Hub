import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreatePaymentDto } from './dto/create-payment.dto';

@Injectable()
export class PaymentsService {
  constructor(private readonly prisma: PrismaService) {}

  // Helper to recalculate invoice balance based on all current payments
  private async recalculateInvoiceBalance(invoiceId: string, tx: any) {
      const invoice = await tx.invoice.findUnique({
          where: { id: invoiceId },
          include: { payments: true }
      });
      
      if (!invoice) return;

      const totalPaid = invoice.payments.reduce((sum, p) => sum + Number(p.amount), 0);
      const balanceDue = Number(invoice.total) - totalPaid;

      let status = 'PARTIAL';
      if (balanceDue <= 0) {
          status = 'PAID';
      } else if (totalPaid === 0) {
          status = 'SENT'; 
      }

      await tx.invoice.update({
          where: { id: invoiceId },
          data: {
              balanceDue: balanceDue,
              status: status
          }
      });
  }

  async create(tenantId: string, userId: string, dto: CreatePaymentDto) {
      // 1. Get invoice
      const invoice = await this.prisma.invoice.findFirst({
        where: { id: dto.invoiceId, tenantId }
      });
      if (!invoice) throw new NotFoundException('Invoice not found');

      // 2. Transaction
      await this.prisma.$transaction(async (tx) => {
          await tx.payment.create({
              data: {
                  tenantId,
                  invoiceId: dto.invoiceId,
                  amount: dto.amount,
                  method: dto.method,
                  reference: dto.reference,
                  date: new Date(dto.date),
                  recordedBy: userId
              }
          });
          
          await this.recalculateInvoiceBalance(dto.invoiceId, tx);
      });

      return { success: true };
  }

  async update(id: string, tenantId: string, userId: string, dto: CreatePaymentDto) {
      const payment = await this.prisma.payment.findFirst({
          where: { id, tenantId }
      });

      if (!payment) throw new NotFoundException('Payment not found');

      await this.prisma.$transaction(async (tx) => {
          await tx.payment.update({
              where: { id },
              data: {
                  amount: dto.amount,
                  method: dto.method,
                  reference: dto.reference,
                  date: new Date(dto.date),
              }
          });

          await this.recalculateInvoiceBalance(payment.invoiceId, tx);
      });

      return { success: true };
  }

  async remove(id: string, tenantId: string) {
      const payment = await this.prisma.payment.findFirst({
          where: { id, tenantId }
      });

      if (!payment) throw new NotFoundException('Payment not found');

      await this.prisma.$transaction(async (tx) => {
          await tx.payment.delete({ where: { id } });
          await this.recalculateInvoiceBalance(payment.invoiceId, tx);
      });

      return { success: true };
  }

  async findByInvoice(invoiceId: string, tenantId: string) {
      return this.prisma.payment.findMany({
          where: { invoiceId, tenantId },
          orderBy: { date: 'desc' },
          include: { invoice: true }
      });
  }
}

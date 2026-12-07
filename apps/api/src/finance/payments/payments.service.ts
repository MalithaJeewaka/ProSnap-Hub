import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreatePaymentDto, UpdatePaymentDto } from './dto/create-payment.dto';

@Injectable()
export class PaymentsService {
  constructor(private readonly prisma: PrismaService) {}

  private async recalculateInvoiceBalance(
    invoiceId: string,
    tx: Prisma.TransactionClient,
    previousStatus?: string,
  ): Promise<void> {
    const invoice = await tx.invoice.findUnique({
      where: { id: invoiceId },
      include: { payments: true },
    });

    if (!invoice) return;

    const totalPaid = invoice.payments.reduce((sum, p) => sum + Number(p.amount), 0);
    const balanceDue = Math.max(0, Number(invoice.total) - totalPaid);

    let status = invoice.status;
    if (status !== 'VOID') {
      if (balanceDue <= 0.005) {
        status = 'PAID';
      } else if (totalPaid > 0) {
        status = 'PARTIAL';
      } else {
        status = previousStatus === 'DRAFT' ? 'DRAFT' : 'SENT';
      }
    }

    await tx.invoice.update({
      where: { id: invoiceId },
      data: {
        balanceDue,
        status,
      },
    });
  }

  async create(tenantId: string, userId: string, dto: CreatePaymentDto) {
    const invoice = await this.prisma.invoice.findFirst({
      where: { id: dto.invoiceId, tenantId },
    });
    if (!invoice) {
      throw new NotFoundException('Invoice not found');
    }
    if (invoice.status === 'VOID') {
      throw new BadRequestException('Cannot record a payment against a voided invoice');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.payment.create({
        data: {
          tenantId,
          invoiceId: dto.invoiceId,
          amount: dto.amount,
          method: dto.method,
          reference: dto.reference,
          date: dto.date ? new Date(dto.date) : new Date(),
          recordedBy: userId,
        },
      });

      await this.recalculateInvoiceBalance(dto.invoiceId, tx, invoice.status);
    });

    return { success: true };
  }

  async update(id: string, tenantId: string, _userId: string, dto: UpdatePaymentDto) {
    const payment = await this.prisma.payment.findFirst({
      where: { id, tenantId },
      include: { invoice: { select: { status: true } } },
    });

    if (!payment) {
      throw new NotFoundException('Payment not found');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.payment.update({
        where: { id },
        data: {
          ...(dto.amount !== undefined ? { amount: dto.amount } : {}),
          ...(dto.method !== undefined ? { method: dto.method } : {}),
          ...(dto.reference !== undefined ? { reference: dto.reference } : {}),
          ...(dto.date !== undefined ? { date: new Date(dto.date) } : {}),
        },
      });

      await this.recalculateInvoiceBalance(payment.invoiceId, tx, payment.invoice.status);
    });

    return { success: true };
  }

  async remove(id: string, tenantId: string) {
    const payment = await this.prisma.payment.findFirst({
      where: { id, tenantId },
      include: { invoice: { select: { status: true } } },
    });

    if (!payment) {
      throw new NotFoundException('Payment not found');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.payment.delete({ where: { id } });
      await this.recalculateInvoiceBalance(payment.invoiceId, tx, payment.invoice.status);
    });

    return { success: true };
  }

  async findByInvoice(invoiceId: string, tenantId: string) {
    await this.prisma.invoice.findFirstOrThrow({
      where: { id: invoiceId, tenantId },
      select: { id: true },
    });

    return this.prisma.payment.findMany({
      where: { invoiceId, tenantId },
      orderBy: { date: 'desc' },
      include: { invoice: true },
    });
  }
}

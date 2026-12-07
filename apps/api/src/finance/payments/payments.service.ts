import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { InvoiceStatus } from '@lumi/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { sumMoney, toMoney, ZERO_DECIMAL } from '../decimal.util';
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
      include: {
        payments: { where: { deletedAt: null } },
      },
    });

    if (!invoice) return;

    const totalPaid = sumMoney(invoice.payments.map((p) => p.amount));
    const invoiceTotal = toMoney(invoice.total);
    const rawRemaining = invoiceTotal.minus(totalPaid);
    const balanceDue = rawRemaining.lt(ZERO_DECIMAL) ? ZERO_DECIMAL : toMoney(rawRemaining);

    let status = invoice.status;
    if (status !== InvoiceStatus.VOID) {
      if (balanceDue.isZero()) {
        status = InvoiceStatus.PAID;
      } else if (totalPaid.gt(ZERO_DECIMAL)) {
        status = InvoiceStatus.PARTIAL;
      } else {
        status = previousStatus === InvoiceStatus.DRAFT ? InvoiceStatus.DRAFT : InvoiceStatus.SENT;
      }
    }

    await tx.invoice.update({
      where: { id: invoiceId },
      data: {
        balanceDue,
        status,
        version: { increment: 1 },
      },
    });
  }

  async create(tenantId: string, userId: string, dto: CreatePaymentDto) {
    const paymentAmount = toMoney(dto.amount);
    if (paymentAmount.lte(ZERO_DECIMAL)) {
      throw new BadRequestException('Payment amount must be greater than zero');
    }

    await this.prisma.$transaction(async (tx) => {
      const invoice = await tx.invoice.findFirst({
        where: { id: dto.invoiceId, tenantId, deletedAt: null },
        include: { payments: { where: { deletedAt: null } } },
      });
      if (!invoice) {
        throw new NotFoundException('Invoice not found');
      }
      if (invoice.status === InvoiceStatus.VOID) {
        throw new BadRequestException('Cannot record a payment against a voided invoice');
      }

      const paidSoFar = sumMoney(invoice.payments.map((p) => p.amount));
      const remaining = toMoney(toMoney(invoice.total).minus(paidSoFar));

      if (paymentAmount.gt(remaining)) {
        throw new BadRequestException(
          `Payment amount (${paymentAmount.toFixed(2)}) exceeds remaining balance due (${remaining.toFixed(2)})`,
        );
      }

      await tx.payment.create({
        data: {
          tenantId,
          invoiceId: dto.invoiceId,
          amount: paymentAmount,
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
    await this.prisma.$transaction(async (tx) => {
      const payment = await tx.payment.findFirst({
        where: { id, tenantId, deletedAt: null },
        include: {
          invoice: {
            include: { payments: { where: { deletedAt: null } } },
          },
        },
      });

      if (!payment) {
        throw new NotFoundException('Payment not found');
      }

      if (dto.amount !== undefined) {
        const nextAmount = toMoney(dto.amount);
        if (nextAmount.lte(ZERO_DECIMAL)) {
          throw new BadRequestException('Payment amount must be greater than zero');
        }
        const otherPaymentsSum = sumMoney(
          payment.invoice.payments.filter((p) => p.id !== id).map((p) => p.amount),
        );
        const maxAllowed = toMoney(toMoney(payment.invoice.total).minus(otherPaymentsSum));
        if (nextAmount.gt(maxAllowed)) {
          throw new BadRequestException(
            `Updated payment amount (${nextAmount.toFixed(2)}) exceeds allowed invoice balance (${maxAllowed.toFixed(2)})`,
          );
        }
      }

      await tx.payment.update({
        where: { id },
        data: {
          ...(dto.amount !== undefined ? { amount: toMoney(dto.amount) } : {}),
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
    await this.prisma.$transaction(async (tx) => {
      const payment = await tx.payment.findFirst({
        where: { id, tenantId, deletedAt: null },
        include: { invoice: { select: { status: true } } },
      });

      if (!payment) {
        throw new NotFoundException('Payment not found');
      }

      await tx.payment.update({
        where: { id },
        data: { deletedAt: new Date() },
      });
      await this.recalculateInvoiceBalance(payment.invoiceId, tx, payment.invoice.status);
    });

    return { success: true };
  }

  async findByInvoice(invoiceId: string, tenantId: string) {
    const invoice = await this.prisma.invoice.findFirst({
      where: { id: invoiceId, tenantId },
      select: { id: true },
    });
    if (!invoice) {
      throw new NotFoundException('Invoice not found');
    }

    return this.prisma.payment.findMany({
      where: { invoiceId, tenantId },
      orderBy: { date: 'desc' },
      include: { invoice: true },
    });
  }
}

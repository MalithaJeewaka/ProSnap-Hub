import { Injectable } from '@nestjs/common';
import { FinanceStats, InvoiceStatus } from '@lumi/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { toMoney, ZERO_DECIMAL } from '../decimal.util';

@Injectable()
export class FinanceStatsService {
  constructor(private readonly prisma: PrismaService) {}

  async getStats(tenantId: string, projectId?: string): Promise<FinanceStats> {
    const now = new Date();

    const [revenueAgg, expensesAgg, outstandingAgg, overdueCount] = await Promise.all([
      this.prisma.payment.aggregate({
        where: {
          tenantId,
          deletedAt: null,
          invoice: {
            deletedAt: null,
            status: { not: InvoiceStatus.VOID },
            ...(projectId ? { projectId } : {}),
          },
        },
        _sum: { amount: true },
      }),
      this.prisma.expense.aggregate({
        where: {
          tenantId,
          deletedAt: null,
          ...(projectId ? { projectId } : {}),
        },
        _sum: { amount: true },
      }),
      this.prisma.invoice.aggregate({
        where: {
          tenantId,
          deletedAt: null,
          status: { notIn: [InvoiceStatus.DRAFT, InvoiceStatus.PAID, InvoiceStatus.VOID] },
          ...(projectId ? { projectId } : {}),
        },
        _sum: { balanceDue: true },
      }),
      this.prisma.invoice.count({
        where: {
          tenantId,
          deletedAt: null,
          status: { notIn: [InvoiceStatus.DRAFT, InvoiceStatus.PAID, InvoiceStatus.VOID] },
          dueDate: { lt: now },
          ...(projectId ? { projectId } : {}),
        },
      }),
    ]);

    const totalRevenueDec = toMoney(revenueAgg._sum.amount ?? ZERO_DECIMAL);
    const totalExpensesDec = toMoney(expensesAgg._sum.amount ?? ZERO_DECIMAL);
    const netProfitDec = toMoney(totalRevenueDec.minus(totalExpensesDec));
    const outstandingDec = toMoney(outstandingAgg._sum.balanceDue ?? ZERO_DECIMAL);

    return {
      totalRevenue: Number(totalRevenueDec.toFixed(2)),
      totalExpenses: Number(totalExpensesDec.toFixed(2)),
      netProfit: Number(netProfitDec.toFixed(2)),
      outstanding: Number(outstandingDec.toFixed(2)),
      overdueCount,
    };
  }
}

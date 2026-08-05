import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class FinanceStatsService {
  constructor(private readonly prisma: PrismaService) {}

  async getStats(tenantId: string, projectId?: string) {
    // 1. Total Revenue: Sum of all payments
    // Using simple aggregations. In large scale, this should be cached or materialized.
    const revenueAgg = await this.prisma.payment.aggregate({
        where: { tenantId },
        _sum: { amount: true }
    });
    const totalRevenue = Number(revenueAgg._sum.amount || 0);

    // 2. Total Expenses
    const expensesAgg = await this.prisma.expense.aggregate({
        where: { tenantId, projectId }, // If project filtering is needed
        _sum: { amount: true }
    });
    const totalExpenses = Number(expensesAgg._sum.amount || 0);

    // 3. Outstanding (Unpaid Invoices)
    // Invoices that are not PAID and not DRAFT (Drafts technically not owed yet?) -> Usually confirmed invoices.
    // Let's assume all invoices except DRAFT contribute to potential revenue.
    // Or just all invoices where balanceDue > 0.
    const invoices = await this.prisma.invoice.findMany({
        where: { 
            tenantId,
            status: { not: 'PAID' }, // Optimization
            // status: { not: 'DRAFT' } // Optional: exclude drafts? usually yes.
        },
        select: { balanceDue: true, status: true }
    });
    
    // Filter out DRAFTs if needed, or if business logic says Drafts don't count towards AR (Accounts Receivable)
    const outstanding = invoices
        .filter(i => i.status !== 'DRAFT')
        .reduce((sum, i) => sum + Number(i.balanceDue), 0);

    // 4. Net Profit
    const netProfit = totalRevenue - totalExpenses;

    return {
        totalRevenue,
        totalExpenses,
        netProfit,
        outstanding
    };
  }
}

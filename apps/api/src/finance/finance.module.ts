import { Module } from '@nestjs/common';
import { InvoicesService } from './invoices/invoices.service';
import { InvoicesController } from './invoices/invoices.controller';
import { ExpensesService } from './expenses/expenses.service';
import { ExpensesController } from './expenses/expenses.controller';
import { PaymentsService } from './payments/payments.service';
import { PaymentsController } from './payments/payments.controller';
import { FinanceStatsService } from './stats/finance-stats.service';
import { FinanceStatsController } from './stats/finance-stats.controller';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [InvoicesController, ExpensesController, PaymentsController, FinanceStatsController],
  providers: [InvoicesService, ExpensesService, PaymentsService, FinanceStatsService],
  exports: [InvoicesService]
})
export class FinanceModule {}

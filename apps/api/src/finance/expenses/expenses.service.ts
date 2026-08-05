import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateExpenseDto } from './dto/create-expense.dto';

@Injectable()
export class ExpensesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(tenantId: string, userId: string, dto: CreateExpenseDto) {
      return this.prisma.expense.create({
          data: {
              tenantId,
              amount: dto.amount,
              category: dto.category,
              description: dto.description,
              date: new Date(dto.date),
              projectId: dto.projectId,
              receiptUrl: dto.receiptUrl
          }
      });
  }

  async findAll(tenantId: string, projectId?: string) {
      return this.prisma.expense.findMany({
          where: {
              tenantId,
              projectId: projectId || undefined
          },
          include: { project: true },
          orderBy: { date: 'desc' }
      });
  }

  async findOne(id: string, tenantId: string) {
      const expense = await this.prisma.expense.findFirst({
          where: { id, tenantId },
          include: { project: true }
      });
      if (!expense) throw new NotFoundException('Expense not found');
      return expense;
  }

  async update(id: string, tenantId: string, dto: any) {
      await this.findOne(id, tenantId);
      return this.prisma.expense.update({
          where: { id },
          data: {
              amount: dto.amount,
              category: dto.category,
              description: dto.description,
              date: dto.date ? new Date(dto.date) : undefined,
              projectId: dto.projectId,
              receiptUrl: dto.receiptUrl
          }
      });
  }

  async remove(id: string, tenantId: string) {
      await this.findOne(id, tenantId);
      return this.prisma.expense.delete({ where: { id } });
  }
}

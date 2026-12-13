import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  assertOptimisticVersion,
  formatMaybePaginated,
  ListQueryOptions,
  resolvePaginationParams,
} from '../../common/utils/pagination.util';
import { ExpenseStatus as SharedExpenseStatus } from '@lumi/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { toMoney } from '../decimal.util';
import { CreateExpenseDto, UpdateExpenseDto } from './dto/create-expense.dto';

@Injectable()
export class ExpensesService {
  constructor(private readonly prisma: PrismaService) {}

  private async assertProjectBelongsToTenant(
    projectId: string | null | undefined,
    tenantId: string,
  ): Promise<void> {
    if (!projectId) return;
    const project = await this.prisma.project.findFirst({
      where: { id: projectId, tenantId },
      select: { id: true },
    });
    if (!project) {
      throw new BadRequestException('Project not found in this studio');
    }
  }

  async create(tenantId: string, _userId: string, dto: CreateExpenseDto) {
    await this.assertProjectBelongsToTenant(dto.projectId, tenantId);

    return this.prisma.expense.create({
      data: {
        tenantId,
        amount: toMoney(dto.amount),
        category: dto.category,
        description: dto.description,
        date: new Date(dto.date),
        projectId: dto.projectId ?? null,
        status: (dto.status as any) ?? SharedExpenseStatus.PAID,
        payeeName: dto.payeeName,
        receiptUrl: dto.receiptUrl,
      },
    });
  }

  async findAll(tenantId: string, projectId?: string, status?: string, query?: ListQueryOptions) {
    const pagination = resolvePaginationParams(query);
    const where: Prisma.ExpenseWhereInput = {
      tenantId,
      ...(projectId ? { projectId } : {}),
      ...(status ? { status: status as any } : {}),
    };

    if (pagination.search) {
      where.OR = [
        { category: { contains: pagination.search, mode: 'insensitive' } },
        { description: { contains: pagination.search, mode: 'insensitive' } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.expense.findMany({
        where,
        include: { project: true },
        orderBy: { date: 'desc' },
        skip: pagination.skip,
        take: pagination.take,
      }),
      pagination.isPaginated ? this.prisma.expense.count({ where }) : Promise.resolve(0),
    ]);

    return formatMaybePaginated(items, total, pagination);
  }

  async findOne(id: string, tenantId: string) {
    const expense = await this.prisma.expense.findFirst({
      where: { id, tenantId },
      include: { project: true },
    });
    if (!expense) {
      throw new NotFoundException('Expense not found');
    }
    return expense;
  }

  async update(id: string, tenantId: string, dto: UpdateExpenseDto) {
    const existing = await this.findOne(id, tenantId);
    assertOptimisticVersion(existing.version, dto.version, 'Expense');

    if (dto.projectId) {
      await this.assertProjectBelongsToTenant(dto.projectId, tenantId);
    }

    return this.prisma.expense.update({
      where: { id },
      data: {
        ...(dto.amount !== undefined ? { amount: toMoney(dto.amount) } : {}),
        ...(dto.category !== undefined ? { category: dto.category } : {}),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
        ...(dto.date !== undefined ? { date: new Date(dto.date) } : {}),
        ...(dto.projectId !== undefined ? { projectId: dto.projectId } : {}),
        ...(dto.status !== undefined ? { status: dto.status as any } : {}),
        ...(dto.payeeName !== undefined ? { payeeName: dto.payeeName } : {}),
        ...(dto.receiptUrl !== undefined ? { receiptUrl: dto.receiptUrl } : {}),
        version: { increment: 1 },
      },
    });
  }

  async remove(id: string, tenantId: string) {
    await this.findOne(id, tenantId);
    return this.prisma.expense.delete({ where: { id } });
  }
}

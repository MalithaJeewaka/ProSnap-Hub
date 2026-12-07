import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Plan, Prisma, Role } from '@prisma/client';
import * as argon2 from 'argon2';
import { PLAN_LIMITS } from '../auth/plans';
import {
  assertOptimisticVersion,
  formatMaybePaginated,
  ListQueryOptions,
  resolvePaginationParams,
} from '../common/utils/pagination.util';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTenantDto } from './dto/create-tenant.dto';
import { UpdateTenantDto } from './dto/update-tenant.dto';

@Injectable()
export class TenantsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(createTenantDto: CreateTenantDto) {
    const { name, slug, adminEmail, adminPassword } = createTenantDto;
    const normalizedSlug = slug.trim().toLowerCase();

    const existingSlug = await this.prisma.tenant.findUnique({
      where: { slug: normalizedSlug },
    });
    if (existingSlug) {
      throw new ConflictException('Tenant slug already exists');
    }

    const hashedPassword = await argon2.hash(adminPassword);

    return this.prisma.$transaction(
      async (tx) => {
        const planName: Plan = createTenantDto.subscriptionPlan ?? Plan.BASIC;
        const limits = PLAN_LIMITS[planName] || PLAN_LIMITS.BASIC;

        const tenant = await tx.tenant.create({
          data: {
            name: name.trim(),
            slug: normalizedSlug,
            subscriptionPlan: planName,
            maxUsers: limits.maxUsers,
            maxStorage: limits.storage,
          },
        });

        const user = await tx.user.create({
          data: {
            email: adminEmail.trim().toLowerCase(),
            passwordHash: hashedPassword,
            firstName: 'Admin',
            lastName: 'User',
            roles: [Role.OWNER],
            tenantId: tenant.id,
          },
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            roles: true,
            tenantId: true,
            createdAt: true,
          },
        });

        return { tenant, user };
      },
      {
        maxWait: 5000,
        timeout: 25000,
      },
    );
  }

  async findAll(query?: ListQueryOptions) {
    const pagination = resolvePaginationParams(query);
    const where: Prisma.TenantWhereInput = {};

    if (pagination.search) {
      where.OR = [
        { name: { contains: pagination.search, mode: 'insensitive' } },
        { slug: { contains: pagination.search, mode: 'insensitive' } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.tenant.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: pagination.skip,
        take: pagination.take,
      }),
      pagination.isPaginated ? this.prisma.tenant.count({ where }) : Promise.resolve(0),
    ]);

    return formatMaybePaginated(items, total, pagination);
  }

  async findOne(id: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id },
      include: {
        users: {
          where: { deletedAt: null },
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            roles: true,
            createdAt: true,
          },
        },
      },
    });
    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    }
    return tenant;
  }

  async update(id: string, updateTenantDto: UpdateTenantDto) {
    const existing = await this.findOne(id);
    assertOptimisticVersion(existing.version, updateTenantDto.version, 'Tenant');

    const { version: _ignoredVersion, ...rest } = updateTenantDto;
    return this.prisma.tenant.update({
      where: { id },
      data: {
        ...rest,
        version: { increment: 1 },
      },
    });
  }
}

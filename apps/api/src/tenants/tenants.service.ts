import { Injectable, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTenantDto } from './dto/create-tenant.dto';
import { UpdateTenantDto } from './dto/update-tenant.dto';
import * as argon2 from 'argon2';
import { Plan, Role } from '@prisma/client';
import { PLAN_LIMITS } from '../auth/plans';

@Injectable()
export class TenantsService {
  constructor(private prisma: PrismaService) {}

  async create(createTenantDto: CreateTenantDto) {
    const { name, slug, adminEmail, adminPassword } = createTenantDto;

    // Check if slug exists
    const existingSlug = await this.prisma.tenant.findUnique({
      where: { slug },
    });
    if (existingSlug) {
      throw new ConflictException('Tenant slug already exists');
    }

    const hashedPassword = await argon2.hash(adminPassword);

    // Transaction: Create Tenant + Owner
    return this.prisma.$transaction(async (tx) => {
      const planName = createTenantDto.subscriptionPlan as Plan || 'BASIC';
      const limits = PLAN_LIMITS[planName] || PLAN_LIMITS.BASIC;

      const tenant = await tx.tenant.create({
        data: {
          name,
          slug,
          subscriptionPlan: planName, // Start with selected plan
          maxUsers: limits.maxUsers,
          maxStorage: limits.storage,
        },
      });

      const user = await tx.user.create({
        data: {
          email: adminEmail,
          passwordHash: hashedPassword,
          firstName: 'Admin',
          lastName: 'User',
          roles: [Role.OWNER],
          tenantId: tenant.id,
        },
      });

      return { tenant, user };
    }, {
      maxWait: 5000, // default: 2000
      timeout: 25000, // default: 5000
    });
  }

  async findAll() {
    return this.prisma.tenant.findMany();
  }

  async findOne(id: string) {
    return this.prisma.tenant.findUnique({
      where: { id },
      include: {
        users: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            roles: true,
            createdAt: true,
          }
        }
      }
    });
  }

  async update(id: string, updateTenantDto: UpdateTenantDto) {
    return this.prisma.tenant.update({
      where: { id },
      data: updateTenantDto,
    });
  }
}

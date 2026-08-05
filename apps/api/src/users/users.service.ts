import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { User, Prisma } from '@prisma/client';

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  async findOne(email: string, tenantId?: string): Promise<(User & { tenant: any }) | null> {
    if (tenantId) {
      return this.prisma.user.findUnique({
        where: {
          tenantId_email: {
            tenantId,
            email,
          },
        },
        include: { tenant: true }
      });
    }

    // Global search (find first user with this email)
    return this.prisma.user.findFirst({
      where: { email },
      include: { tenant: true }
    });
  }

  async create(data: Prisma.UserCreateInput): Promise<User> {
    // Check usage limits
    if (data.tenant && data.tenant.connect && data.tenant.connect.id) {
       const tenantId = data.tenant.connect.id;
       
       // Get Tenant Limits
       const tenant = await this.prisma.tenant.findUnique({ where: { id: tenantId } });
       if (tenant) {
          const userCount = await this.prisma.user.count({ where: { tenantId } });
          
          if (userCount >= tenant.maxUsers) {
             throw new Error(`Plan limit reached. Your plan allows max ${tenant.maxUsers} users.`);
          }
       }
    }

    return this.prisma.user.create({
      data,
    });
  }

  async findAllByTenant(tenantId: string): Promise<User[]> {
    return this.prisma.user.findMany({
      where: { tenantId },
    });
  }

  async findAllGlobal(): Promise<(User & { tenant: { name: string; slug: string } })[]> {
    return this.prisma.user.findMany({
      include: {
        tenant: {
          select: {
            name: true,
            slug: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }
  async update(id: string, data: Prisma.UserUpdateInput): Promise<User> {
    return this.prisma.user.update({
      where: { id },
      data,
    });
  }

  async remove(id: string): Promise<User> {
    return this.prisma.user.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }
}

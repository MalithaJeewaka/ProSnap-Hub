import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, Role as PrismaRole, User } from '@prisma/client';
import * as argon2 from 'argon2';
import { AuthUser, isExecutiveRole, Role, TENANT_ASSIGNABLE_ROLES } from '@lumi/shared';
import {
  assertOptimisticVersion,
  formatMaybePaginated,
  ListQueryOptions,
  resolvePaginationParams,
} from '../common/utils/pagination.util';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';

export const SAFE_USER_SELECT = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  roles: true,
  tenantId: true,
  version: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  private assertAssignableRoles(roles: readonly string[] | undefined, actor: AuthUser): PrismaRole[] | undefined {
    if (!roles) return undefined;
    for (const role of roles) {
      if (!(TENANT_ASSIGNABLE_ROLES as readonly string[]).includes(role)) {
        throw new ForbiddenException(`Cannot assign restricted platform role "${role}"`);
      }
      if (
        isExecutiveRole(role) &&
        !actor.roles.includes(Role.OWNER) &&
        !actor.roles.includes(Role.SUPER_ADMIN)
      ) {
        throw new ForbiddenException('Only a Studio Owner can assign the OWNER or ADMIN role');
      }
    }
    return roles as PrismaRole[];
  }

  async findOne(email: string, tenantId?: string): Promise<(User & { tenant: unknown }) | null> {
    const normalizedEmail = email.trim().toLowerCase();
    return this.prisma.user.findFirst({
      where: {
        email: { equals: normalizedEmail, mode: 'insensitive' },
        deletedAt: null,
        ...(tenantId ? { tenantId } : {}),
      },
      include: { tenant: true },
    });
  }

  async createForTenant(dto: CreateUserDto, actor: AuthUser) {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const safeRoles = this.assertAssignableRoles(dto.roles, actor) ?? [PrismaRole.MEMBER];
    const passwordHash = await argon2.hash(dto.password);

    return this.prisma.$transaction(async (tx) => {
      const tenant = await tx.tenant.findUnique({ where: { id: actor.tenantId } });
      if (!tenant || !tenant.isActive || tenant.deletedAt !== null) {
        throw new ForbiddenException('Studio is not active');
      }

      const existing = await tx.user.findFirst({
        where: {
          tenantId: actor.tenantId,
          email: { equals: normalizedEmail, mode: 'insensitive' },
        },
      });
      if (existing) {
        throw new ConflictException('A staff member with this email already exists in your studio');
      }

      const userCount = await tx.user.count({ where: { tenantId: actor.tenantId } });
      if (userCount >= tenant.maxUsers) {
        throw new ForbiddenException(
          `Plan limit reached. Your plan allows a maximum of ${tenant.maxUsers} users.`,
        );
      }

      return tx.user.create({
        data: {
          email: normalizedEmail,
          passwordHash,
          firstName: dto.firstName?.trim() || null,
          lastName: dto.lastName?.trim() || null,
          tenantId: actor.tenantId,
          roles: safeRoles,
        },
        select: SAFE_USER_SELECT,
      });
    });
  }

  async findAllByTenant(tenantId: string, query?: ListQueryOptions) {
    const pagination = resolvePaginationParams(query);
    const where: Prisma.UserWhereInput = { tenantId };

    if (pagination.search) {
      where.OR = [
        { email: { contains: pagination.search, mode: 'insensitive' } },
        { firstName: { contains: pagination.search, mode: 'insensitive' } },
        { lastName: { contains: pagination.search, mode: 'insensitive' } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        select: SAFE_USER_SELECT,
        orderBy: { createdAt: 'desc' },
        skip: pagination.skip,
        take: pagination.take,
      }),
      pagination.isPaginated ? this.prisma.user.count({ where }) : Promise.resolve(0),
    ]);

    return formatMaybePaginated(items, total, pagination);
  }

  async findAllGlobal(query?: ListQueryOptions) {
    const pagination = resolvePaginationParams(query);
    const where: Prisma.UserWhereInput = {};

    if (pagination.search) {
      where.OR = [
        { email: { contains: pagination.search, mode: 'insensitive' } },
        { firstName: { contains: pagination.search, mode: 'insensitive' } },
        { lastName: { contains: pagination.search, mode: 'insensitive' } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        select: {
          ...SAFE_USER_SELECT,
          tenant: {
            select: {
              name: true,
              slug: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: pagination.skip,
        take: pagination.take,
      }),
      pagination.isPaginated ? this.prisma.user.count({ where }) : Promise.resolve(0),
    ]);

    return formatMaybePaginated(items, total, pagination);
  }

  async updateForTenant(id: string, dto: UpdateUserDto, actor: AuthUser) {
    const isSuperAdmin = actor.roles.includes(Role.SUPER_ADMIN);
    const target = await this.prisma.user.findFirst({
      where: isSuperAdmin ? { id } : { id, tenantId: actor.tenantId },
    });

    if (!target) {
      throw new NotFoundException('User not found');
    }

    assertOptimisticVersion(target.version, dto.version, 'User');

    if (
      target.roles.some((r) => isExecutiveRole(r)) &&
      !actor.roles.includes(Role.OWNER) &&
      !isSuperAdmin
    ) {
      throw new ForbiddenException('Only a Studio Owner can modify an Owner or Admin account');
    }

    if (target.roles.includes(PrismaRole.SUPER_ADMIN) && !isSuperAdmin) {
      throw new ForbiddenException('Cannot modify a Super Admin account');
    }

    const safeRoles = this.assertAssignableRoles(dto.roles, actor);

    if (
      target.roles.includes(PrismaRole.OWNER) &&
      safeRoles !== undefined &&
      !safeRoles.includes(PrismaRole.OWNER)
    ) {
      const ownerCount = await this.prisma.user.count({
        where: {
          tenantId: target.tenantId,
          roles: { has: PrismaRole.OWNER },
        },
      });
      if (ownerCount <= 1) {
        throw new BadRequestException('Cannot remove the OWNER role from the last active Studio Owner');
      }
    }
    const updateData: Prisma.UserUpdateInput = {
      version: { increment: 1 },
    };

    if (dto.firstName !== undefined) updateData.firstName = dto.firstName.trim();
    if (dto.lastName !== undefined) updateData.lastName = dto.lastName.trim();
    if (dto.email !== undefined) updateData.email = dto.email.trim().toLowerCase();
    if (safeRoles !== undefined) updateData.roles = safeRoles;
    if (dto.password !== undefined) {
      updateData.passwordHash = await argon2.hash(dto.password);
    }

    return this.prisma.user.update({
      where: { id: target.id },
      data: updateData,
      select: SAFE_USER_SELECT,
    });
  }

  async removeForTenant(id: string, actor: AuthUser) {
    if (id === actor.id) {
      throw new BadRequestException('You cannot delete your own active account');
    }

    const isSuperAdmin = actor.roles.includes(Role.SUPER_ADMIN);
    const target = await this.prisma.user.findFirst({
      where: isSuperAdmin ? { id } : { id, tenantId: actor.tenantId },
    });

    if (!target) {
      throw new NotFoundException('User not found');
    }

    if (
      target.roles.some((r) => isExecutiveRole(r)) &&
      !actor.roles.includes(Role.OWNER) &&
      !isSuperAdmin
    ) {
      throw new ForbiddenException('Only a Studio Owner can remove an Owner or Admin account');
    }

    if (target.roles.includes(PrismaRole.SUPER_ADMIN) && !isSuperAdmin) {
      throw new ForbiddenException('Cannot remove a Super Admin account');
    }

    if (target.roles.includes(PrismaRole.OWNER)) {
      const ownerCount = await this.prisma.user.count({
        where: {
          tenantId: target.tenantId,
          roles: { has: PrismaRole.OWNER },
        },
      });
      if (ownerCount <= 1) {
        throw new BadRequestException('Cannot remove the last active Studio Owner');
      }
    }

    return this.prisma.$transaction(async (tx) => {
      // Revoke all active sessions immediately when removing a user
      await tx.session.deleteMany({ where: { userId: target.id } });

      return tx.user.update({
        where: { id: target.id },
        data: { deletedAt: new Date() },
        select: SAFE_USER_SELECT,
      });
    });
  }
}

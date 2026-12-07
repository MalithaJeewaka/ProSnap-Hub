import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  assertOptimisticVersion,
  formatMaybePaginated,
  ListQueryOptions,
  resolvePaginationParams,
} from '../common/utils/pagination.util';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProjectDto } from './dto/create-project.dto';
import { UpdateProjectDto } from './dto/update-project.dto';

@Injectable()
export class ProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  private async assertClientOwnership(clientId: string, tenantId: string): Promise<void> {
    const client = await this.prisma.client.findFirst({
      where: { id: clientId, tenantId },
      select: { id: true },
    });
    if (!client) {
      throw new BadRequestException('Client not found in this studio');
    }
  }

  async create(data: CreateProjectDto, tenantId: string) {
    const { clientId, startDate, endDate, ...rest } = data;
    await this.assertClientOwnership(clientId, tenantId);

    return this.prisma.project.create({
      data: {
        ...rest,
        startDate: startDate ? new Date(startDate) : undefined,
        endDate: endDate ? new Date(endDate) : undefined,
        client: { connect: { id: clientId } },
        tenant: { connect: { id: tenantId } },
      },
      include: { client: true },
    });
  }

  async findAll(tenantId: string, query?: ListQueryOptions) {
    const pagination = resolvePaginationParams(query);
    const where: Prisma.ProjectWhereInput = { tenantId };

    if (pagination.search) {
      where.OR = [
        { title: { contains: pagination.search, mode: 'insensitive' } },
        { description: { contains: pagination.search, mode: 'insensitive' } },
        { client: { firstName: { contains: pagination.search, mode: 'insensitive' } } },
        { client: { lastName: { contains: pagination.search, mode: 'insensitive' } } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.project.findMany({
        where,
        include: {
          client: { select: { id: true, firstName: true, lastName: true, email: true } },
          _count: { select: { shoots: { where: { deletedAt: null } } } },
        },
        orderBy: { updatedAt: 'desc' },
        skip: pagination.skip,
        take: pagination.take,
      }),
      pagination.isPaginated ? this.prisma.project.count({ where }) : Promise.resolve(0),
    ]);

    return formatMaybePaginated(items, total, pagination);
  }

  async findOne(id: string, tenantId: string) {
    const project = await this.prisma.project.findFirst({
      where: { id, tenantId },
      include: {
        client: true,
        shoots: {
          where: { deletedAt: null },
          orderBy: { startsAt: 'asc' },
          include: {
            assignments: {
              where: { deletedAt: null },
              include: {
                user: {
                  select: {
                    id: true,
                    firstName: true,
                    lastName: true,
                    email: true,
                    roles: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!project) {
      throw new NotFoundException(`Project not found`);
    }

    return project;
  }

  async update(id: string, updateProjectDto: UpdateProjectDto, tenantId: string) {
    const existing = await this.findOne(id, tenantId);
    assertOptimisticVersion(existing.version, updateProjectDto.version, 'Project');

    if (updateProjectDto.clientId) {
      await this.assertClientOwnership(updateProjectDto.clientId, tenantId);
    }

    const { startDate, endDate, version: _ignoredVersion, ...rest } = updateProjectDto;

    return this.prisma.project.update({
      where: { id },
      data: {
        ...rest,
        ...(startDate !== undefined ? { startDate: startDate ? new Date(startDate) : null } : {}),
        ...(endDate !== undefined ? { endDate: endDate ? new Date(endDate) : null } : {}),
        version: { increment: 1 },
      },
      include: { client: true },
    });
  }

  async remove(id: string, tenantId: string) {
    await this.findOne(id, tenantId);
    return this.prisma.project.delete({
      where: { id },
    });
  }
}

import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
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

  async findAll(tenantId: string) {
    return this.prisma.project.findMany({
      where: { tenantId },
      include: {
        client: { select: { id: true, firstName: true, lastName: true, email: true } },
        _count: { select: { shoots: true } },
      },
      orderBy: { updatedAt: 'desc' },
    });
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
    await this.findOne(id, tenantId);
    if (updateProjectDto.clientId) {
      await this.assertClientOwnership(updateProjectDto.clientId, tenantId);
    }

    const { startDate, endDate, ...rest } = updateProjectDto;

    return this.prisma.project.update({
      where: { id },
      data: {
        ...rest,
        ...(startDate !== undefined ? { startDate: startDate ? new Date(startDate) : null } : {}),
        ...(endDate !== undefined ? { endDate: endDate ? new Date(endDate) : null } : {}),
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

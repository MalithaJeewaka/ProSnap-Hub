import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProjectDto } from './dto/create-project.dto';
import { UpdateProjectDto } from './dto/update-project.dto';
import { Prisma } from '@prisma/client';

@Injectable()
export class ProjectsService {
  constructor(private prisma: PrismaService) {}

  async create(data: CreateProjectDto, tenantId: string) {
    const { clientId, ...rest } = data;
    return this.prisma.project.create({
      data: {
        ...rest,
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
        client: { select: { firstName: true, lastName: true, email: true } },
        _count: { select: { shoots: true } }
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async findOne(id: string, tenantId: string) {
    return this.prisma.project.findFirst({
      where: { id, tenantId }, // Ensure tenant isolation
      include: {
        client: true,
        shoots: { 
            orderBy: { startsAt: 'asc' },
            include: {
                assignments: {
                    include: {
                        user: {
                            select: {
                                id: true,
                                firstName: true,
                                lastName: true,
                                email: true,
                                roles: true
                            }
                        }
                    }
                }
            }
        },
      },
    });
  }

  async update(id: string, updateProjectDto: UpdateProjectDto, tenantId: string) {
    return this.prisma.project.update({
      where: { id, tenantId }, // Ensure tenant isolation prevents updating others' projects
      data: updateProjectDto,
    });
  }

  async remove(id: string, tenantId: string) {
    return this.prisma.project.delete({
      where: { id, tenantId },
    });
  }
}

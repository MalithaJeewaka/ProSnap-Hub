import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateChecklistDto } from './dto/create-checklist.dto';
import { UpdateChecklistDto } from './dto/update-checklist.dto';

@Injectable()
export class ChecklistsService {
  constructor(private readonly prisma: PrismaService) {}

  private async validateShootOwnership(shootId: string, tenantId: string) {
    const shoot = await this.prisma.shoot.findFirst({
      where: {
        id: shootId,
        project: { tenantId },
      },
      select: { id: true },
    });

    if (!shoot) {
      throw new NotFoundException('Shoot not found');
    }

    return shoot;
  }

  private async validateChecklistOwnership(id: string, tenantId: string) {
    const checklist = await this.prisma.checklist.findFirst({
      where: {
        id,
        shoot: {
          project: { tenantId },
        },
      },
      select: { id: true },
    });

    if (!checklist) {
      throw new NotFoundException('Checklist not found');
    }

    return checklist;
  }

  async create(createChecklistDto: CreateChecklistDto, tenantId: string) {
    await this.validateShootOwnership(createChecklistDto.shootId, tenantId);

    return this.prisma.checklist.create({
      data: {
        shootId: createChecklistDto.shootId,
        title: createChecklistDto.title,
        items: (createChecklistDto.items ?? []) as unknown as Prisma.InputJsonValue,
      },
    });
  }

  async findAll(shootId: string, tenantId: string) {
    await this.validateShootOwnership(shootId, tenantId);

    return this.prisma.checklist.findMany({
      where: { shootId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async update(id: string, updateChecklistDto: UpdateChecklistDto, tenantId: string) {
    await this.validateChecklistOwnership(id, tenantId);

    return this.prisma.checklist.update({
      where: { id },
      data: {
        title: updateChecklistDto.title,
        items: updateChecklistDto.items
          ? (updateChecklistDto.items as unknown as Prisma.InputJsonValue)
          : undefined,
      },
    });
  }

  async remove(id: string, tenantId: string) {
    await this.validateChecklistOwnership(id, tenantId);

    return this.prisma.checklist.delete({
      where: { id },
    });
  }
}

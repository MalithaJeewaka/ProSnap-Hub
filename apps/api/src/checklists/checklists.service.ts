import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateChecklistDto } from './dto/create-checklist.dto';
import { UpdateChecklistDto } from './dto/update-checklist.dto';

@Injectable()
export class ChecklistsService {
  constructor(private prisma: PrismaService) {}

  private async validateShootOwnership(shootId: string, tenantId: string) {
    const shoot = await this.prisma.shoot.findUnique({
      where: { id: shootId },
      include: { project: true }
    });
    
    if (!shoot) throw new NotFoundException('Shoot not found');
    if (shoot.project.tenantId !== tenantId) throw new ForbiddenException('Access denied');
    
    return shoot;
  }

  private async validateChecklistOwnership(id: string, tenantId: string) {
    const checklist = await this.prisma.checklist.findUnique({
        where: { id },
        include: { shoot: { include: { project: true } } }
    });

    if (!checklist) throw new NotFoundException('Checklist not found');
    if (checklist.shoot.project.tenantId !== tenantId) throw new ForbiddenException('Access denied');

    return checklist;
  }

  async create(createChecklistDto: CreateChecklistDto, tenantId: string) {
    await this.validateShootOwnership(createChecklistDto.shootId, tenantId);

    return this.prisma.checklist.create({
      data: {
        shootId: createChecklistDto.shootId,
        title: createChecklistDto.title,
        items: createChecklistDto.items as any, // Cast to JSON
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
        items: updateChecklistDto.items ? (updateChecklistDto.items as any) : undefined,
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

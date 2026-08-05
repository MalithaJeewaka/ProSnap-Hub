import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { CreateShootDto } from './dto/create-shoot.dto';
import { UpdateShootDto } from './dto/update-shoot.dto';
import { PrismaService } from '../prisma/prisma.service';
import { AssignUserDto } from './dto/assign-user.dto';

@Injectable()
export class ShootsService {
  constructor(private readonly prisma: PrismaService) {}

  async checkAvailability(tenantId: string, startsAt: string, endsAt: string) {
    const start = new Date(startsAt);
    const end = new Date(endsAt);

    const assignments = await this.prisma.assignment.findMany({
        where: {
            shoot: {
                project: { tenantId },
                startsAt: { lte: end },
                endsAt: { gte: start }
            }
        },
        include: { shoot: true }
    });

    // Map to simple structure: userId -> conflicting shoot info
    const busyUsers = assignments.map(a => ({
        userId: a.userId,
        shootTitle: a.shoot.title,
        shootId: a.shootId
    }));

    return busyUsers;
  }

  private async validateAssignmentConflict(userId: string, startsAt: Date, endsAt: Date, excludeShootId?: string) {
    const conflictingAssignment = await this.prisma.assignment.findFirst({
        where: {
            userId: userId,
            shoot: {
                id: excludeShootId ? { not: excludeShootId } : undefined,
                startsAt: { lte: endsAt },
                endsAt: { gte: startsAt }
            }
        },
        include: { shoot: true }
    });

    if (conflictingAssignment) {
        throw new ConflictException(`User is already assigned to "${conflictingAssignment.shoot.title}" during this time.`);
    }
  }

  async create(createShootDto: CreateShootDto) {
    const start = new Date(createShootDto.startsAt);
    const end = new Date(createShootDto.endsAt);

    // Validate all assignments before creation
    if (createShootDto.assignments) {
        for (const assignment of createShootDto.assignments) {
            await this.validateAssignmentConflict(assignment.userId, start, end);
        }
    }

    return this.prisma.shoot.create({
      data: {
        title: createShootDto.title,
        description: createShootDto.description,
        location: createShootDto.location,
        startsAt: start,
        endsAt: end,
        projectId: createShootDto.projectId,
        assignments: {
            create: createShootDto.assignments?.map(a => ({
                userId: a.userId,
                role: a.role
            }))
        },
        checklists: {
            create: createShootDto.checklists?.map(c => ({
                title: c.title,
                items: c.items as any || []
            }))
        }
      },
      include: {
        project: true,
        assignments: {
            include: { user: true }
        },
        checklists: true
      }
    });
  }

  async findAll(tenantId: string, projectId?: string, scope?: 'upcoming' | 'all', limit?: number) {
    const where: any = {
        project: {
            tenantId: tenantId,
            ...(projectId ? { id: projectId } : {})
        }
    };

    let orderBy: any = { startsAt: 'desc' }; // Default current logic

    if (scope === 'upcoming') {
        where.startsAt = { gte: new Date() };
        orderBy = { startsAt: 'asc' }; // Upcoming should be nearest first
    }

    return this.prisma.shoot.findMany({
        where,
        orderBy,
        take: limit ? Number(limit) : undefined,
        include: {
            project: { select: { title: true } },
            assignments: { include: { user: { select: { firstName: true, lastName: true } } } }
        }
    });
  }

  async findOne(id: string, tenantId: string) {
    const shoot = await this.prisma.shoot.findFirst({
      where: {
        id,
        project: {
            tenantId
        }
      },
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
    });
    
    if (!shoot) {
        throw new NotFoundException(`Shoot with ID ${id} not found`);
    }

    return shoot;
  }

  async update(id: string, tenantId: string, updateShootDto: UpdateShootDto) {
    await this.findOne(id, tenantId);
    // Separate assignments if present, as update handles them differently or not at all here
    // For now, we utilize the specific assignment endpoints for updates, so we strip it.
    const { assignments, ...rest } = updateShootDto as any;

    return this.prisma.shoot.update({
      where: { id },
      data: {
        ...rest,
        startsAt: rest.startsAt ? new Date(rest.startsAt) : undefined,
        endsAt: rest.endsAt ? new Date(rest.endsAt) : undefined,
      },
    });
  }

  async remove(id: string, tenantId: string) {
    await this.findOne(id, tenantId);
    return this.prisma.shoot.delete({
      where: { id },
    });
  }

  async assignUser(id: string, tenantId: string, assignUserDto: AssignUserDto) {
    const shoot = await this.findOne(id, tenantId); // Check ownership & get times

    await this.validateAssignmentConflict(
        assignUserDto.userId, 
        shoot.startsAt, 
        shoot.endsAt, 
        id
    );

    return this.prisma.assignment.upsert({
        where: {
            userId_shootId: {
                userId: assignUserDto.userId,
                shootId: id
            }
        },
        update: {
            role: assignUserDto.role
        },
        create: {
            shootId: id,
            userId: assignUserDto.userId,
            role: assignUserDto.role
        },
        include: {
            user: {
                 select: {
                    id: true,
                    firstName: true,
                    lastName: true,
                    email: true
                }
            }
        }
    });
  }

  async removeAssignment(id: string, userId: string, tenantId: string) {
    await this.findOne(id, tenantId); // Check ownership
    
    return this.prisma.assignment.delete({
        where: {
            userId_shootId: {
                userId,
                shootId: id
            }
        }
    });
  }
}

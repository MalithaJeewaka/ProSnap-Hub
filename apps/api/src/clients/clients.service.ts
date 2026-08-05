import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateClientDto } from './dto/create-client.dto';
import { UpdateClientDto } from './dto/update-client.dto';
import { CreateNoteDto } from './dto/create-note.dto';

@Injectable()
export class ClientsService {
  constructor(private prisma: PrismaService) {}

  async create(createClientDto: CreateClientDto, tenantId: string) {
    return this.prisma.client.create({
      data: {
        ...createClientDto,
        tenantId,
      },
    });
  }

  async findAll(tenantId: string) {
    return this.prisma.client.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string, tenantId: string) {
    const client = await this.prisma.client.findFirst({
      where: { id, tenantId },
      include: {
        notes: {
          include: { author: { select: { firstName: true, lastName: true } } },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!client) {
      throw new NotFoundException(`Client #${id} not found`);
    }

    return client;
  }

  async update(id: string, updateClientDto: UpdateClientDto, tenantId: string) {
    // Verify existence and ownership
    await this.findOne(id, tenantId);

    return this.prisma.client.update({
      where: { id },
      data: updateClientDto,
    });
  }

  async remove(id: string, tenantId: string) {
    await this.findOne(id, tenantId);
    return this.prisma.client.delete({
      where: { id },
    });
  }

  async addNote(clientId: string, createNoteDto: CreateNoteDto, userId: string, tenantId: string) {
    // Verify client exists and belongs to tenant
    await this.findOne(clientId, tenantId);

    return this.prisma.clientNote.create({
      data: {
        ...createNoteDto,
        clientId,
        authorId: userId,
      },
    });
  }

  // Super Admin Methods
  async findAllGlobal() {
    return this.prisma.client.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        tenant: { select: { name: true, slug: true } }
      }
    });
  }

  async findOneGlobal(id: string) {
    const client = await this.prisma.client.findUnique({
      where: { id },
      include: {
        tenant: { select: { name: true, slug: true } },
        notes: {
          include: { author: { select: { firstName: true, lastName: true } } },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!client) {
      throw new NotFoundException(`Client #${id} not found`);
    }

    return client;
  }
}

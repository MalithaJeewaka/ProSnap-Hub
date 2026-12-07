import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  assertOptimisticVersion,
  formatMaybePaginated,
  ListQueryOptions,
  resolvePaginationParams,
} from '../common/utils/pagination.util';
import { PrismaService } from '../prisma/prisma.service';
import { CreateClientDto } from './dto/create-client.dto';
import { CreateNoteDto } from './dto/create-note.dto';
import { UpdateClientDto } from './dto/update-client.dto';

@Injectable()
export class ClientsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(createClientDto: CreateClientDto, tenantId: string) {
    return this.prisma.client.create({
      data: {
        ...createClientDto,
        tenantId,
      },
    });
  }

  async findAll(tenantId: string, query?: ListQueryOptions) {
    const pagination = resolvePaginationParams(query);
    const where: Prisma.ClientWhereInput = { tenantId };

    if (pagination.search) {
      where.OR = [
        { firstName: { contains: pagination.search, mode: 'insensitive' } },
        { lastName: { contains: pagination.search, mode: 'insensitive' } },
        { email: { contains: pagination.search, mode: 'insensitive' } },
        { phone: { contains: pagination.search, mode: 'insensitive' } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.client.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: pagination.skip,
        take: pagination.take,
      }),
      pagination.isPaginated ? this.prisma.client.count({ where }) : Promise.resolve(0),
    ]);

    return formatMaybePaginated(items, total, pagination);
  }

  async findOne(id: string, tenantId: string) {
    const client = await this.prisma.client.findFirst({
      where: { id, tenantId },
      include: {
        notes: {
          include: { author: { select: { id: true, firstName: true, lastName: true } } },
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
    const existing = await this.findOne(id, tenantId);
    assertOptimisticVersion(existing.version, updateClientDto.version, 'Client');

    const { version: _ignoredVersion, ...rest } = updateClientDto;

    return this.prisma.client.update({
      where: { id },
      data: {
        ...rest,
        version: { increment: 1 },
      },
    });
  }

  async remove(id: string, tenantId: string) {
    await this.findOne(id, tenantId);
    return this.prisma.client.delete({
      where: { id },
    });
  }

  async addNote(
    clientId: string,
    createNoteDto: CreateNoteDto,
    userId: string,
    tenantId: string,
  ) {
    await this.findOne(clientId, tenantId);

    return this.prisma.clientNote.create({
      data: {
        ...createNoteDto,
        clientId,
        authorId: userId,
      },
    });
  }

  async findAllGlobal(query?: ListQueryOptions) {
    const pagination = resolvePaginationParams(query);
    const where: Prisma.ClientWhereInput = {};

    if (pagination.search) {
      where.OR = [
        { firstName: { contains: pagination.search, mode: 'insensitive' } },
        { lastName: { contains: pagination.search, mode: 'insensitive' } },
        { email: { contains: pagination.search, mode: 'insensitive' } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.client.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: pagination.skip,
        take: pagination.take,
        include: {
          tenant: { select: { name: true, slug: true } },
        },
      }),
      pagination.isPaginated ? this.prisma.client.count({ where }) : Promise.resolve(0),
    ]);

    return formatMaybePaginated(items, total, pagination);
  }

  async findOneGlobal(id: string) {
    const client = await this.prisma.client.findUnique({
      where: { id },
      include: {
        tenant: { select: { name: true, slug: true } },
        notes: {
          include: { author: { select: { id: true, firstName: true, lastName: true } } },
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

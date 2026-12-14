import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Request,
} from '@nestjs/common';
import { Permission, Role, hasPermissions } from '@lumi/shared';
import { RequirePermissions } from '../auth/guards/permissions.guard';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import type { AuthenticatedRequest } from '../common/interfaces/authenticated-request.interface';
import { ClientsService } from './clients.service';
import { CreateClientDto } from './dto/create-client.dto';
import { CreateClientContactDto } from './dto/create-client-contact.dto';
import { CreateNoteDto } from './dto/create-note.dto';
import { UpdateClientDto } from './dto/update-client.dto';

@Controller('clients')
export class ClientsController {
  constructor(private readonly clientsService: ClientsService) {}

  @Post()
  @RequirePermissions(Permission.CLIENTS_MANAGE)
  create(@Body() createClientDto: CreateClientDto, @Request() req: AuthenticatedRequest) {
    return this.clientsService.create(createClientDto, req.user.tenantId);
  }

  @Get()
  @RequirePermissions(Permission.CLIENTS_VIEW)
  findAll(@Request() req: AuthenticatedRequest, @Query() pagination: PaginationQueryDto) {
    const canViewFinance = hasPermissions(req.user.roles, [Permission.FINANCE_VIEW]);
    if (req.user.roles.includes(Role.SUPER_ADMIN)) {
      return this.clientsService.findAllGlobal(pagination);
    }
    return this.clientsService.findAll(req.user.tenantId, pagination, canViewFinance);
  }

  @Get(':id/overview')
  @RequirePermissions(Permission.CLIENTS_VIEW)
  getOverview(@Param('id', ParseUUIDPipe) id: string, @Request() req: AuthenticatedRequest) {
    const canViewFinance = hasPermissions(req.user.roles, [Permission.FINANCE_VIEW]);
    return this.clientsService.getOverview(id, req.user.tenantId, canViewFinance);
  }

  @Get(':id')
  @RequirePermissions(Permission.CLIENTS_VIEW)
  findOne(@Param('id', ParseUUIDPipe) id: string, @Request() req: AuthenticatedRequest) {
    if (req.user.roles.includes(Role.SUPER_ADMIN)) {
      return this.clientsService.findOneGlobal(id);
    }
    return this.clientsService.findOne(id, req.user.tenantId);
  }

  @Patch(':id')
  @RequirePermissions(Permission.CLIENTS_MANAGE)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateClientDto: UpdateClientDto,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.clientsService.update(id, updateClientDto, req.user.tenantId);
  }

  @Delete(':id')
  @RequirePermissions(Permission.CLIENTS_MANAGE)
  remove(@Param('id', ParseUUIDPipe) id: string, @Request() req: AuthenticatedRequest) {
    return this.clientsService.remove(id, req.user.tenantId);
  }

  @Post(':id/notes')
  @RequirePermissions(Permission.CLIENTS_MANAGE)
  addNote(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() createNoteDto: CreateNoteDto,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.clientsService.addNote(id, createNoteDto, req.user.id, req.user.tenantId);
  }

  @Post(':id/contacts')
  @RequirePermissions(Permission.CLIENTS_MANAGE)
  addContact(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateClientContactDto,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.clientsService.addContact(id, dto, req.user.tenantId);
  }

  @Delete(':id/contacts/:contactId')
  @RequirePermissions(Permission.CLIENTS_MANAGE)
  removeContact(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('contactId', ParseUUIDPipe) contactId: string,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.clientsService.removeContact(id, contactId, req.user.tenantId);
  }
}

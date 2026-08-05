import { Controller, Get, Post, Body, Patch, Param, Delete, UseGuards, Request } from '@nestjs/common';
import { ClientsService } from './clients.service';
import { CreateClientDto } from './dto/create-client.dto';
import { UpdateClientDto } from './dto/update-client.dto';
import { CreateNoteDto } from './dto/create-note.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PermissionsGuard, RequirePermissions } from '../auth/guards/permissions.guard';
import { Permission } from '../auth/permissions';
// Actually it is common/guards/jwt-auth.guard usually based on previous files. 
// Let's check common folder or auth/guards. 
// Step 1786 showed import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
// But older files showed import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
// I'll check step 1786 again. Yes: import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';

@Controller('clients')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class ClientsController {
  constructor(private readonly clientsService: ClientsService) {}

  @Post()
  @RequirePermissions(Permission.CLIENTS_MANAGE)
  create(@Body() createClientDto: CreateClientDto, @Request() req) {
    return this.clientsService.create(createClientDto, req.user.tenantId);
  }

  @Get()
  @RequirePermissions(Permission.CLIENTS_VIEW)
  findAll(@Request() req) {
    if (req.user.roles.includes('SUPER_ADMIN')) {
      return this.clientsService.findAllGlobal();
    }
    return this.clientsService.findAll(req.user.tenantId);
  }

  @Get(':id')
  @RequirePermissions(Permission.CLIENTS_VIEW)
  findOne(@Param('id') id: string, @Request() req) {
    if (req.user.roles.includes('SUPER_ADMIN')) {
      return this.clientsService.findOneGlobal(id);
    }
    return this.clientsService.findOne(id, req.user.tenantId);
  }

  @Patch(':id')
  @RequirePermissions(Permission.CLIENTS_MANAGE)
  update(@Param('id') id: string, @Body() updateClientDto: UpdateClientDto, @Request() req) {
    return this.clientsService.update(id, updateClientDto, req.user.tenantId);
  }

  @Delete(':id')
  @RequirePermissions(Permission.CLIENTS_MANAGE)
  remove(@Param('id') id: string, @Request() req) {
    return this.clientsService.remove(id, req.user.tenantId);
  }

  @Post(':id/notes')
  @RequirePermissions(Permission.CLIENTS_MANAGE)
  addNote(@Param('id') id: string, @Body() createNoteDto: CreateNoteDto, @Request() req) {
    return this.clientsService.addNote(id, createNoteDto, req.user.id, req.user.tenantId);
  }
}

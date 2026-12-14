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
import { Permission, isAssignedOnlyUser } from '@lumi/shared';
import { RequirePermissions } from '../auth/guards/permissions.guard';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import type { AuthenticatedRequest } from '../common/interfaces/authenticated-request.interface';
import { AssignUserDto } from './dto/assign-user.dto';
import { CreateShootDto } from './dto/create-shoot.dto';
import { UpdateCallSheetDto } from './dto/update-call-sheet.dto';
import { UpdateShootDto } from './dto/update-shoot.dto';
import { ShootsService } from './shoots.service';

@Controller('shoots')
export class ShootsController {
  constructor(private readonly shootsService: ShootsService) {}

  @Post()
  @RequirePermissions(Permission.SHOOTS_MANAGE)
  create(@Request() req: AuthenticatedRequest, @Body() createShootDto: CreateShootDto) {
    return this.shootsService.create(createShootDto, req.user.tenantId);
  }

  @Get('availability')
  @RequirePermissions(Permission.SHOOTS_VIEW)
  checkAvailability(
    @Request() req: AuthenticatedRequest,
    @Query('start') start: string,
    @Query('end') end: string,
  ) {
    return this.shootsService.checkAvailability(req.user.tenantId, start, end);
  }

  @Get('crew-availability')
  @RequirePermissions(Permission.SHOOTS_VIEW)
  getCrewAvailability(
    @Request() req: AuthenticatedRequest,
    @Query('start') start: string,
    @Query('end') end: string,
    @Query('excludeShootId') excludeShootId?: string,
  ) {
    return this.shootsService.getCrewAvailability(req.user.tenantId, start, end, excludeShootId);
  }

  @Get()
  @RequirePermissions(Permission.SHOOTS_VIEW)
  findAll(
    @Request() req: AuthenticatedRequest,
    @Query() pagination: PaginationQueryDto,
    @Query('projectId') projectId?: string,
    @Query('scope') scope?: 'upcoming' | 'all',
  ) {
    const assignedUserId = isAssignedOnlyUser(req.user.roles) ? req.user.id : undefined;
    return this.shootsService.findAll(req.user.tenantId, projectId, scope, pagination, assignedUserId);
  }

  @Get(':id')
  @RequirePermissions(Permission.SHOOTS_VIEW)
  findOne(@Param('id', ParseUUIDPipe) id: string, @Request() req: AuthenticatedRequest) {
    const assignedUserId = isAssignedOnlyUser(req.user.roles) ? req.user.id : undefined;
    return this.shootsService.findOne(id, req.user.tenantId, assignedUserId);
  }

  @Patch(':id')
  @RequirePermissions(Permission.SHOOTS_MANAGE)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateShootDto: UpdateShootDto,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.shootsService.update(id, req.user.tenantId, updateShootDto);
  }

  @Delete(':id')
  @RequirePermissions(Permission.SHOOTS_MANAGE)
  remove(@Param('id', ParseUUIDPipe) id: string, @Request() req: AuthenticatedRequest) {
    return this.shootsService.remove(id, req.user.tenantId);
  }

  @Post(':id/assignments')
  @RequirePermissions(Permission.SHOOTS_MANAGE)
  assignUser(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() assignUserDto: AssignUserDto,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.shootsService.assignUser(id, req.user.tenantId, assignUserDto);
  }

  @Delete(':id/assignments/:userId')
  @RequirePermissions(Permission.SHOOTS_MANAGE)
  removeAssignment(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.shootsService.removeAssignment(id, userId, req.user.tenantId);
  }

  @Patch(':id/call-sheet')
  @RequirePermissions(Permission.SHOOTS_MANAGE)
  updateCallSheet(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCallSheetDto,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.shootsService.updateCallSheet(id, req.user.tenantId, dto);
  }

  @Post(':id/call-sheet/regenerate')
  @RequirePermissions(Permission.SHOOTS_MANAGE)
  regenerateCallSheet(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.shootsService.regenerateCallSheet(id, req.user.tenantId);
  }

  @Post(':id/equipment/checkout-all')
  @RequirePermissions(Permission.EQUIPMENT_CHECKOUT)
  checkoutAllEquipment(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: AuthenticatedRequest,
  ) {
    const assignedUserId = isAssignedOnlyUser(req.user.roles) ? req.user.id : undefined;
    return this.shootsService.checkoutAllEquipment(id, req.user.tenantId, assignedUserId);
  }

  @Post(':id/equipment/checkin-all')
  @RequirePermissions(Permission.EQUIPMENT_CHECKOUT)
  checkinAllEquipment(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: AuthenticatedRequest,
  ) {
    const assignedUserId = isAssignedOnlyUser(req.user.roles) ? req.user.id : undefined;
    return this.shootsService.checkinAllEquipment(id, req.user.tenantId, assignedUserId);
  }
}

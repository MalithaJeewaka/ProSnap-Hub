import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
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
import {
  CheckInEquipmentDto,
  CheckoutEquipmentDto,
  CreateEquipmentDto,
  ReportMaintenanceDto,
} from './dto/create-equipment.dto';
import { UpdateEquipmentDto } from './dto/update-equipment.dto';
import { EquipmentService } from './equipment.service';

@Controller('equipment')
export class EquipmentController {
  constructor(private readonly equipmentService: EquipmentService) {}

  @Get('calendar')
  @RequirePermissions(Permission.EQUIPMENT_VIEW)
  getCalendar(
    @Request() req: AuthenticatedRequest,
    @Query('start') start?: string,
    @Query('end') end?: string,
  ) {
    if (isAssignedOnlyUser(req.user.roles)) {
      throw new ForbiddenException('Freelancers cannot access the studio equipment Command Center');
    }
    return this.equipmentService.getCalendarEvents(req.user.tenantId, start, end);
  }

  @Post()
  @RequirePermissions(Permission.EQUIPMENT_MANAGE)
  create(@Body() createDto: CreateEquipmentDto, @Request() req: AuthenticatedRequest) {
    return this.equipmentService.create(createDto, req.user.tenantId);
  }

  @Get()
  @RequirePermissions(Permission.EQUIPMENT_VIEW)
  findAll(@Request() req: AuthenticatedRequest, @Query() pagination: PaginationQueryDto) {
    const assignedUserId = isAssignedOnlyUser(req.user.roles) ? req.user.id : undefined;
    return this.equipmentService.findAll(req.user.tenantId, pagination, assignedUserId);
  }

  @Get('availability')
  @RequirePermissions(Permission.EQUIPMENT_VIEW)
  getAvailability(
    @Request() req: AuthenticatedRequest,
    @Query('start') start: string,
    @Query('end') end: string,
    @Query('excludeShootId') excludeShootId?: string,
  ) {
    if (isAssignedOnlyUser(req.user.roles)) {
      throw new ForbiddenException('Freelancers cannot access the studio equipment Command Center');
    }
    return this.equipmentService.getAvailability(req.user.tenantId, start, end, excludeShootId);
  }

  @Get(':id')
  @RequirePermissions(Permission.EQUIPMENT_VIEW)
  findOne(@Param('id', ParseUUIDPipe) id: string, @Request() req: AuthenticatedRequest) {
    const assignedUserId = isAssignedOnlyUser(req.user.roles) ? req.user.id : undefined;
    return this.equipmentService.findOne(id, req.user.tenantId, assignedUserId);
  }

  @Patch(':id')
  @RequirePermissions(Permission.EQUIPMENT_MANAGE)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateDto: UpdateEquipmentDto,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.equipmentService.update(id, updateDto, req.user.tenantId);
  }

  @Delete(':id')
  @RequirePermissions(Permission.EQUIPMENT_MANAGE)
  remove(@Param('id', ParseUUIDPipe) id: string, @Request() req: AuthenticatedRequest) {
    return this.equipmentService.remove(id, req.user.tenantId);
  }

  @Post(':id/checkout')
  @RequirePermissions(Permission.EQUIPMENT_CHECKOUT)
  checkOut(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: CheckoutEquipmentDto,
    @Request() req: AuthenticatedRequest,
  ) {
    const assignedUserId = isAssignedOnlyUser(req.user.roles) ? req.user.id : undefined;
    return this.equipmentService.checkOut(
      id,
      req.user.tenantId,
      body.shootId,
      body.userId,
      body.dueAt ? new Date(body.dueAt) : undefined,
      assignedUserId,
    );
  }

  @Post(':id/checkin')
  @RequirePermissions(Permission.EQUIPMENT_CHECKOUT)
  checkIn(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: CheckInEquipmentDto,
    @Request() req: AuthenticatedRequest,
  ) {
    const assignedUserId = isAssignedOnlyUser(req.user.roles) ? req.user.id : undefined;
    return this.equipmentService.checkIn(id, req.user.tenantId, body.status, assignedUserId);
  }

  @Post(':id/maintenance')
  @RequirePermissions(Permission.EQUIPMENT_CHECKOUT)
  reportIssue(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: ReportMaintenanceDto,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.equipmentService.reportIssue(id, req.user.tenantId, req.user.id, body);
  }

  @Get(':id/maintenance')
  @RequirePermissions(Permission.EQUIPMENT_VIEW)
  getMaintenanceHistory(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.equipmentService.getMaintenanceHistory(id, req.user.tenantId);
  }

  @Patch('maintenance/:logId/resolve')
  @RequirePermissions(Permission.EQUIPMENT_MANAGE)
  resolveIssue(
    @Param('logId', ParseUUIDPipe) logId: string,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.equipmentService.resolveIssue(logId, req.user.tenantId);
  }

  @Get(':id/stats')
  @RequirePermissions(Permission.EQUIPMENT_VIEW)
  getUsageStats(@Param('id', ParseUUIDPipe) id: string, @Request() req: AuthenticatedRequest) {
    return this.equipmentService.getUsageStats(id, req.user.tenantId);
  }
}

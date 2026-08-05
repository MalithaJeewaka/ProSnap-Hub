import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Request,
  Query,
} from '@nestjs/common';
import { EquipmentService } from './equipment.service';
import { CreateEquipmentDto } from './dto/create-equipment.dto';
import { UpdateEquipmentDto } from './dto/update-equipment.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '@prisma/client';

@Controller('equipment')
@UseGuards(JwtAuthGuard, RolesGuard)
export class EquipmentController {
  constructor(private readonly equipmentService: EquipmentService) {}

  @Get('calendar')
  getCalendar(@Query('start') start: string, @Query('end') end: string) {
    return this.equipmentService.getCalendarEvents(start, end);
  }

  @Post()
  @Roles(Role.ADMIN, Role.OWNER, Role.SUPER_ADMIN)
  create(@Body() createDto: CreateEquipmentDto, @Request() req) {
    return this.equipmentService.create(createDto, req.user.tenantId);
  }

  @Get()
  findAll(@Request() req) {
    return this.equipmentService.findAll(req.user.tenantId);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @Request() req) {
    return this.equipmentService.findOne(id, req.user.tenantId);
  }

  @Patch(':id')
  @Roles(Role.ADMIN, Role.OWNER, Role.SUPER_ADMIN)
  update(
    @Param('id') id: string,
    @Body() updateDto: UpdateEquipmentDto,
    @Request() req,
  ) {
    return this.equipmentService.update(id, updateDto, req.user.tenantId);
  }

  @Delete(':id')
  @Roles(Role.ADMIN, Role.OWNER, Role.SUPER_ADMIN)
  remove(@Param('id') id: string, @Request() req) {
    return this.equipmentService.remove(id, req.user.tenantId);
  }

  // Actions
  @Post(':id/checkout')
  @Roles(Role.ADMIN, Role.OWNER, Role.SUPER_ADMIN)
  checkOut(
    @Param('id') id: string,
    @Body() body: { shootId?: string; userId?: string; dueAt?: string },
    @Request() req,
  ) {
    return this.equipmentService.checkOut(
      id,
      req.user.tenantId,
      body.shootId,
      body.userId,
      body.dueAt ? new Date(body.dueAt) : undefined,
    );
  }

  @Post(':id/checkin')
  @Roles(Role.ADMIN, Role.OWNER, Role.SUPER_ADMIN)
  checkIn(
    @Param('id') id: string,
    @Body() body: { status?: any }, // Simplify type
    @Request() req,
  ) {
    return this.equipmentService.checkIn(id, req.user.tenantId, body.status);
  }

  // Maintenance
  @Post(':id/maintenance')
  reportIssue(
    @Param('id') id: string,
    @Body() body: { type: string; description?: string; cost?: number },
    @Request() req,
  ) {
    // Note: Any logged in user (MEMBER) can report an issue
    return this.equipmentService.reportIssue(id, req.user.id, body);
  }

  @Get(':id/maintenance')
  getMaintenanceHistory(@Param('id') id: string) {
    return this.equipmentService.getMaintenanceHistory(id);
  }

  @Patch('maintenance/:logId/resolve')
  @Roles(Role.ADMIN, Role.OWNER, Role.SUPER_ADMIN, Role.MANAGER)
  resolveIssue(@Param('logId') logId: string) {
    return this.equipmentService.resolveIssue(logId);
  }

  // Analytics
  @Get(':id/stats')
  getUsageStats(@Param('id') id: string) {
    return this.equipmentService.getUsageStats(id);
  }
}

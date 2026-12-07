import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Request,
} from '@nestjs/common';
import { Permission } from '@lumi/shared';
import { RequirePermissions } from '../auth/guards/permissions.guard';
import type { AuthenticatedRequest } from '../common/interfaces/authenticated-request.interface';
import { CheckoutEquipmentDto } from '../equipment/dto/create-equipment.dto';
import { CreateEquipmentKitDto } from './dto/create-equipment-kit.dto';
import { UpdateEquipmentKitDto } from './dto/update-equipment-kit.dto';
import { EquipmentKitsService } from './equipment-kits.service';

@Controller('equipment-kits')
export class EquipmentKitsController {
  constructor(private readonly kitsService: EquipmentKitsService) {}

  @Post()
  @RequirePermissions(Permission.EQUIPMENT_MANAGE)
  create(@Request() req: AuthenticatedRequest, @Body() createDto: CreateEquipmentKitDto) {
    return this.kitsService.create(createDto, req.user.tenantId);
  }

  @Get()
  @RequirePermissions(Permission.EQUIPMENT_VIEW)
  findAll(@Request() req: AuthenticatedRequest) {
    return this.kitsService.findAll(req.user.tenantId);
  }

  @Get(':id')
  @RequirePermissions(Permission.EQUIPMENT_VIEW)
  findOne(@Request() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.kitsService.findOne(id, req.user.tenantId);
  }

  @Patch(':id')
  @RequirePermissions(Permission.EQUIPMENT_MANAGE)
  update(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateDto: UpdateEquipmentKitDto,
  ) {
    return this.kitsService.update(id, updateDto, req.user.tenantId);
  }

  @Delete(':id')
  @RequirePermissions(Permission.EQUIPMENT_MANAGE)
  remove(@Request() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.kitsService.remove(id, req.user.tenantId);
  }

  @Post(':id/checkout')
  @RequirePermissions(Permission.EQUIPMENT_CHECKOUT)
  checkOut(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: CheckoutEquipmentDto,
  ) {
    return this.kitsService.checkOut(
      id,
      req.user.tenantId,
      body.shootId,
      body.userId,
      body.dueAt ? new Date(body.dueAt) : undefined,
    );
  }
}

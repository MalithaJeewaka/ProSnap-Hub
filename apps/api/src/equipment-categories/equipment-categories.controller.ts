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
import { CreateEquipmentCategoryDto } from './dto/create-equipment-category.dto';
import { UpdateEquipmentCategoryDto } from './dto/update-equipment-category.dto';
import { EquipmentCategoriesService } from './equipment-categories.service';

@Controller('equipment-categories')
export class EquipmentCategoriesController {
  constructor(private readonly equipmentCategoriesService: EquipmentCategoriesService) {}

  @Post()
  @RequirePermissions(Permission.EQUIPMENT_MANAGE)
  create(@Body() createDto: CreateEquipmentCategoryDto, @Request() req: AuthenticatedRequest) {
    return this.equipmentCategoriesService.create(createDto, req.user.tenantId);
  }

  @Get()
  @RequirePermissions(Permission.EQUIPMENT_VIEW)
  findAll(@Request() req: AuthenticatedRequest) {
    return this.equipmentCategoriesService.findAll(req.user.tenantId);
  }

  @Get(':id')
  @RequirePermissions(Permission.EQUIPMENT_VIEW)
  findOne(@Param('id', ParseUUIDPipe) id: string, @Request() req: AuthenticatedRequest) {
    return this.equipmentCategoriesService.findOne(id, req.user.tenantId);
  }

  @Patch(':id')
  @RequirePermissions(Permission.EQUIPMENT_MANAGE)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateDto: UpdateEquipmentCategoryDto,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.equipmentCategoriesService.update(id, updateDto, req.user.tenantId);
  }

  @Delete(':id')
  @RequirePermissions(Permission.EQUIPMENT_MANAGE)
  remove(@Param('id', ParseUUIDPipe) id: string, @Request() req: AuthenticatedRequest) {
    return this.equipmentCategoriesService.remove(id, req.user.tenantId);
  }
}

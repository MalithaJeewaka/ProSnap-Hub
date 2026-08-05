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
} from '@nestjs/common';
import { EquipmentCategoriesService } from './equipment-categories.service';
import { CreateEquipmentCategoryDto } from './dto/create-equipment-category.dto';
import { UpdateEquipmentCategoryDto } from './dto/update-equipment-category.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '@prisma/client';

@Controller('equipment-categories')
@UseGuards(JwtAuthGuard, RolesGuard)
export class EquipmentCategoriesController {
  constructor(private readonly equipmentCategoriesService: EquipmentCategoriesService) {}

  @Post()
  @Roles(Role.ADMIN, Role.OWNER, Role.SUPER_ADMIN)
  create(@Body() createDto: CreateEquipmentCategoryDto, @Request() req) {
    return this.equipmentCategoriesService.create(createDto, req.user.tenantId);
  }

  @Get()
  findAll(@Request() req) {
    return this.equipmentCategoriesService.findAll(req.user.tenantId);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @Request() req) {
    return this.equipmentCategoriesService.findOne(id, req.user.tenantId);
  }

  @Patch(':id')
  @Roles(Role.ADMIN, Role.OWNER, Role.SUPER_ADMIN)
  update(
    @Param('id') id: string,
    @Body() updateDto: UpdateEquipmentCategoryDto,
    @Request() req,
  ) {
    return this.equipmentCategoriesService.update(id, updateDto, req.user.tenantId);
  }

  @Delete(':id')
  @Roles(Role.ADMIN, Role.OWNER, Role.SUPER_ADMIN)
  remove(@Param('id') id: string, @Request() req) {
    return this.equipmentCategoriesService.remove(id, req.user.tenantId);
  }
}

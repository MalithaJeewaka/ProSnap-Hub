import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Req,
  Request,
} from '@nestjs/common';
import { EquipmentKitsService } from './equipment-kits.service';
import { CreateEquipmentKitDto } from './dto/create-equipment-kit.dto';
import { UpdateEquipmentKitDto } from './dto/update-equipment-kit.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '@prisma/client';

@Controller('equipment-kits')
@UseGuards(JwtAuthGuard, RolesGuard)
export class EquipmentKitsController {
  constructor(private readonly kitsService: EquipmentKitsService) {}

  @Post()
  @Roles(Role.ADMIN, Role.OWNER, Role.SUPER_ADMIN)
  create(@Request() req, @Body() createDto: CreateEquipmentKitDto) {
    return this.kitsService.create(createDto, req.user.tenantId);
  }

  @Get()
  findAll(@Request() req) {
    return this.kitsService.findAll(req.user.tenantId);
  }

  @Get(':id')
  findOne(@Request() req, @Param('id') id: string) {
    return this.kitsService.findOne(id, req.user.tenantId);
  }

  @Patch(':id')
  @Roles(Role.ADMIN, Role.OWNER, Role.SUPER_ADMIN)
  update(
    @Request() req,
    @Param('id') id: string,
    @Body() updateDto: UpdateEquipmentKitDto,
  ) {
    return this.kitsService.update(id, updateDto, req.user.tenantId);
  }

  @Delete(':id')
  @Roles(Role.ADMIN, Role.OWNER, Role.SUPER_ADMIN)
  remove(@Request() req, @Param('id') id: string) {
    return this.kitsService.remove(id, req.user.tenantId);
  }

  @Post(':id/checkout')
  checkOut(
      @Request() req,
      @Param('id') id: string,
      @Body() body: { shootId?: string; userId?: string; dueAt?: string }
  ) {
      return this.kitsService.checkOut(
          id, 
          req.user.tenantId, 
          body.shootId, 
          body.userId, 
          body.dueAt ? new Date(body.dueAt) : undefined
      );
  }
}

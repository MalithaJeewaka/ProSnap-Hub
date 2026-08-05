import { Controller, Get, Post, Body, Patch, Param, Delete, UseGuards, Query, Request } from '@nestjs/common';
import { ShootsService } from './shoots.service';
import { CreateShootDto } from './dto/create-shoot.dto';
import { UpdateShootDto } from './dto/update-shoot.dto';
import { AssignUserDto } from './dto/assign-user.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';

@Controller('shoots')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ShootsController {
  constructor(private readonly shootsService: ShootsService) {}

  @Post()
  create(@Request() req, @Body() createShootDto: CreateShootDto) {
    // Ideally ensure createShootDto.projectId belongs to req.user.tenantId
    return this.shootsService.create(createShootDto);
  }

  @Get('availability')
  checkAvailability(@Request() req, @Query('start') start: string, @Query('end') end: string) {
      return this.shootsService.checkAvailability(req.user.tenantId, start, end);
  }

  @Get()
  findAll(
      @Request() req, 
      @Query('projectId') projectId?: string,
      @Query('scope') scope?: 'upcoming' | 'all',
      @Query('limit') limit?: number
  ) {
    return this.shootsService.findAll(req.user.tenantId, projectId, scope, limit);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @Request() req) {
    return this.shootsService.findOne(id, req.user.tenantId);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateShootDto: UpdateShootDto, @Request() req) {
    return this.shootsService.update(id, req.user.tenantId, updateShootDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @Request() req) {
    return this.shootsService.remove(id, req.user.tenantId);
  }

  @Post(':id/assignments')
  assignUser(@Param('id') id: string, @Body() assignUserDto: AssignUserDto, @Request() req) {
    return this.shootsService.assignUser(id, req.user.tenantId, assignUserDto);
  }

  @Delete(':id/assignments/:userId')
  removeAssignment(@Param('id') id: string, @Param('userId') userId: string, @Request() req) {
    return this.shootsService.removeAssignment(id, userId, req.user.tenantId);
  }
}

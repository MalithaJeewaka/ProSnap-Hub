import { Controller, Get, Post, Body, Patch, Param, Delete, UseGuards, Request, Query } from '@nestjs/common';
import { ChecklistsService } from './checklists.service';
import { CreateChecklistDto } from './dto/create-checklist.dto';
import { UpdateChecklistDto } from './dto/update-checklist.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';

@Controller('checklists')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ChecklistsController {
  constructor(private readonly checklistsService: ChecklistsService) {}

  @Post()
  create(@Request() req, @Body() createChecklistDto: CreateChecklistDto) {
    return this.checklistsService.create(createChecklistDto, req.user.tenantId);
  }

  @Get()
  findAll(@Request() req, @Query('shootId') shootId: string) {
    return this.checklistsService.findAll(shootId, req.user.tenantId);
  }

  @Patch(':id')
  update(@Request() req, @Param('id') id: string, @Body() updateChecklistDto: UpdateChecklistDto) {
    return this.checklistsService.update(id, updateChecklistDto, req.user.tenantId);
  }

  @Delete(':id')
  remove(@Request() req, @Param('id') id: string) {
    return this.checklistsService.remove(id, req.user.tenantId);
  }
}

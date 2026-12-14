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
import type { AuthenticatedRequest } from '../common/interfaces/authenticated-request.interface';
import { ChecklistsService } from './checklists.service';
import { CreateChecklistDto } from './dto/create-checklist.dto';
import { UpdateChecklistDto } from './dto/update-checklist.dto';

@Controller('checklists')
export class ChecklistsController {
  constructor(private readonly checklistsService: ChecklistsService) {}

  @Post()
  @RequirePermissions(Permission.CHECKLISTS_MANAGE)
  create(@Request() req: AuthenticatedRequest, @Body() createChecklistDto: CreateChecklistDto) {
    const assignedUserId = isAssignedOnlyUser(req.user.roles) ? req.user.id : undefined;
    return this.checklistsService.create(createChecklistDto, req.user.tenantId, assignedUserId);
  }

  @Get()
  @RequirePermissions(Permission.CHECKLISTS_VIEW)
  findAll(
    @Request() req: AuthenticatedRequest,
    @Query('shootId', ParseUUIDPipe) shootId: string,
  ) {
    const assignedUserId = isAssignedOnlyUser(req.user.roles) ? req.user.id : undefined;
    return this.checklistsService.findAll(shootId, req.user.tenantId, assignedUserId);
  }

  @Patch(':id')
  @RequirePermissions(Permission.CHECKLISTS_MANAGE)
  update(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateChecklistDto: UpdateChecklistDto,
  ) {
    const assignedUserId = isAssignedOnlyUser(req.user.roles) ? req.user.id : undefined;
    return this.checklistsService.update(id, updateChecklistDto, req.user.tenantId, assignedUserId);
  }

  @Delete(':id')
  @RequirePermissions(Permission.CHECKLISTS_MANAGE)
  remove(@Request() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) {
    const assignedUserId = isAssignedOnlyUser(req.user.roles) ? req.user.id : undefined;
    return this.checklistsService.remove(id, req.user.tenantId, assignedUserId);
  }
}

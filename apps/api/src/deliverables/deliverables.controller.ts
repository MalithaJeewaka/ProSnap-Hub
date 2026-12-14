import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Request,
} from '@nestjs/common';
import { Permission, isAssignedOnlyUser } from '@lumi/shared';
import { RequirePermissions } from '../auth/guards/permissions.guard';
import type { AuthenticatedRequest } from '../common/interfaces/authenticated-request.interface';
import {
  CreateDeliverableDto,
  ListDeliverablesQueryDto,
  UpdateDeliverableDto,
} from './dto/create-deliverable.dto';
import { DeliverablesService } from './deliverables.service';

@Controller('deliverables')
export class DeliverablesController {
  constructor(private readonly deliverablesService: DeliverablesService) {}

  @Get('summary')
  @RequirePermissions(Permission.DELIVERABLES_VIEW)
  getSummary(@Request() req: AuthenticatedRequest, @Query('assigneeId') assigneeId?: string) {
    const forcedAssigneeId = isAssignedOnlyUser(req.user.roles) ? req.user.id : assigneeId;
    return this.deliverablesService.getSummary(req.user.tenantId, forcedAssigneeId);
  }

  @Get()
  @RequirePermissions(Permission.DELIVERABLES_VIEW)
  findAll(@Request() req: AuthenticatedRequest, @Query() query: ListDeliverablesQueryDto) {
    const assignedUserId = isAssignedOnlyUser(req.user.roles) ? req.user.id : undefined;
    return this.deliverablesService.findAll(req.user.tenantId, query, assignedUserId);
  }

  @Post()
  @RequirePermissions(Permission.DELIVERABLES_MANAGE)
  create(@Request() req: AuthenticatedRequest, @Body() dto: CreateDeliverableDto) {
    const assignedUserId = isAssignedOnlyUser(req.user.roles) ? req.user.id : undefined;
    return this.deliverablesService.create(req.user.tenantId, dto, assignedUserId);
  }

  @Patch(':id')
  @RequirePermissions(Permission.DELIVERABLES_MANAGE)
  update(
    @Param('id') id: string,
    @Request() req: AuthenticatedRequest,
    @Body() dto: UpdateDeliverableDto,
  ) {
    const assignedUserId = isAssignedOnlyUser(req.user.roles) ? req.user.id : undefined;
    return this.deliverablesService.update(id, req.user.tenantId, dto, assignedUserId);
  }

  @Delete(':id')
  @RequirePermissions(Permission.DELIVERABLES_MANAGE)
  remove(@Param('id') id: string, @Request() req: AuthenticatedRequest) {
    const assignedUserId = isAssignedOnlyUser(req.user.roles) ? req.user.id : undefined;
    return this.deliverablesService.remove(id, req.user.tenantId, assignedUserId);
  }
}

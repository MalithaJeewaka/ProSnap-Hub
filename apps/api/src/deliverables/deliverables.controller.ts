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
import { Permission } from '@lumi/shared';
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
    return this.deliverablesService.getSummary(req.user.tenantId, assigneeId);
  }

  @Get()
  @RequirePermissions(Permission.DELIVERABLES_VIEW)
  findAll(@Request() req: AuthenticatedRequest, @Query() query: ListDeliverablesQueryDto) {
    return this.deliverablesService.findAll(req.user.tenantId, query);
  }

  @Post()
  @RequirePermissions(Permission.DELIVERABLES_MANAGE)
  create(@Request() req: AuthenticatedRequest, @Body() dto: CreateDeliverableDto) {
    return this.deliverablesService.create(req.user.tenantId, dto);
  }

  @Patch(':id')
  @RequirePermissions(Permission.DELIVERABLES_MANAGE)
  update(
    @Param('id') id: string,
    @Request() req: AuthenticatedRequest,
    @Body() dto: UpdateDeliverableDto,
  ) {
    return this.deliverablesService.update(id, req.user.tenantId, dto);
  }

  @Delete(':id')
  @RequirePermissions(Permission.DELIVERABLES_MANAGE)
  remove(@Param('id') id: string, @Request() req: AuthenticatedRequest) {
    return this.deliverablesService.remove(id, req.user.tenantId);
  }
}

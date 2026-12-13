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
  @RequirePermissions(Permission.PROJECTS_VIEW)
  getSummary(@Request() req: AuthenticatedRequest) {
    return this.deliverablesService.getSummary(req.user.tenantId);
  }

  @Get()
  @RequirePermissions(Permission.PROJECTS_VIEW)
  findAll(@Request() req: AuthenticatedRequest, @Query() query: ListDeliverablesQueryDto) {
    return this.deliverablesService.findAll(req.user.tenantId, query);
  }

  @Post()
  @RequirePermissions(Permission.PROJECTS_EDIT)
  create(@Request() req: AuthenticatedRequest, @Body() dto: CreateDeliverableDto) {
    return this.deliverablesService.create(req.user.tenantId, dto);
  }

  @Patch(':id')
  @RequirePermissions(Permission.PROJECTS_EDIT)
  update(
    @Param('id') id: string,
    @Request() req: AuthenticatedRequest,
    @Body() dto: UpdateDeliverableDto,
  ) {
    return this.deliverablesService.update(id, req.user.tenantId, dto);
  }

  @Delete(':id')
  @RequirePermissions(Permission.PROJECTS_EDIT)
  remove(@Param('id') id: string, @Request() req: AuthenticatedRequest) {
    return this.deliverablesService.remove(id, req.user.tenantId);
  }
}

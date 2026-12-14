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
import { Permission, hasPermissions, isAssignedOnlyUser } from '@lumi/shared';
import { RequirePermissions } from '../auth/guards/permissions.guard';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import type { AuthenticatedRequest } from '../common/interfaces/authenticated-request.interface';
import { CreateProjectDto } from './dto/create-project.dto';
import { QuickBookProjectDto } from './dto/quick-book-project.dto';
import { UpdateProjectPortalDto } from './dto/update-project-portal.dto';
import { UpdateProjectDto } from './dto/update-project.dto';
import { ProjectsService } from './projects.service';

@Controller('projects')
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Post('quick-book')
  @RequirePermissions(Permission.PROJECTS_CREATE)
  quickBook(@Request() req: AuthenticatedRequest, @Body() dto: QuickBookProjectDto) {
    return this.projectsService.quickBook(dto, req.user.tenantId);
  }

  @Post()
  @RequirePermissions(Permission.PROJECTS_CREATE)
  create(@Request() req: AuthenticatedRequest, @Body() createProjectDto: CreateProjectDto) {
    return this.projectsService.create(createProjectDto, req.user.tenantId);
  }

  @Get()
  @RequirePermissions(Permission.PROJECTS_VIEW)
  findAll(@Request() req: AuthenticatedRequest, @Query() pagination: PaginationQueryDto) {
    const canViewClients = hasPermissions(req.user.roles, [Permission.CLIENTS_VIEW]);
    const assignedUserId = isAssignedOnlyUser(req.user.roles) ? req.user.id : undefined;
    return this.projectsService.findAll(req.user.tenantId, pagination, canViewClients, assignedUserId);
  }

  @Get(':id/profitability')
  @RequirePermissions(Permission.FINANCE_VIEW)
  getProfitability(@Param('id', ParseUUIDPipe) id: string, @Request() req: AuthenticatedRequest) {
    return this.projectsService.getProfitability(id, req.user.tenantId);
  }

  @Get(':id')
  @RequirePermissions(Permission.PROJECTS_VIEW)
  findOne(@Param('id', ParseUUIDPipe) id: string, @Request() req: AuthenticatedRequest) {
    const canViewClients = hasPermissions(req.user.roles, [Permission.CLIENTS_VIEW]);
    const assignedUserId = isAssignedOnlyUser(req.user.roles) ? req.user.id : undefined;
    return this.projectsService.findOne(id, req.user.tenantId, canViewClients, assignedUserId);
  }

  @Patch(':id')
  @RequirePermissions(Permission.PROJECTS_EDIT)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateProjectDto: UpdateProjectDto,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.projectsService.update(id, updateProjectDto, req.user.tenantId);
  }

  @Delete(':id')
  @RequirePermissions(Permission.PROJECTS_DELETE)
  remove(@Param('id', ParseUUIDPipe) id: string, @Request() req: AuthenticatedRequest) {
    return this.projectsService.remove(id, req.user.tenantId);
  }

  @Patch(':id/portal')
  @RequirePermissions(Permission.PROJECTS_EDIT)
  updatePortal(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProjectPortalDto,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.projectsService.updatePortal(id, req.user.tenantId, dto);
  }

  @Post(':id/portal/regenerate')
  @RequirePermissions(Permission.PROJECTS_EDIT)
  regeneratePortal(@Param('id', ParseUUIDPipe) id: string, @Request() req: AuthenticatedRequest) {
    return this.projectsService.regeneratePortal(id, req.user.tenantId);
  }
}

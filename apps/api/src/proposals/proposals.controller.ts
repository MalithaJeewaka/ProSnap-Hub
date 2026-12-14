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
  CreateProposalDto,
  ListProposalsQueryDto,
  UpdateProposalDto,
} from './dto/proposal.dto';
import { ProposalsService } from './proposals.service';

@Controller('proposals')
export class ProposalsController {
  constructor(private readonly proposalsService: ProposalsService) {}

  @Get()
  @RequirePermissions(Permission.PROPOSALS_VIEW)
  findAll(@Request() req: AuthenticatedRequest, @Query() query: ListProposalsQueryDto) {
    return this.proposalsService.findAll(req.user.tenantId, query);
  }

  @Get(':id')
  @RequirePermissions(Permission.PROPOSALS_VIEW)
  findOne(@Param('id') id: string, @Request() req: AuthenticatedRequest) {
    return this.proposalsService.findOne(id, req.user.tenantId);
  }

  @Post()
  @RequirePermissions(Permission.PROPOSALS_MANAGE)
  create(@Request() req: AuthenticatedRequest, @Body() dto: CreateProposalDto) {
    return this.proposalsService.create(req.user.tenantId, dto);
  }

  @Patch(':id')
  @RequirePermissions(Permission.PROPOSALS_MANAGE)
  update(
    @Param('id') id: string,
    @Request() req: AuthenticatedRequest,
    @Body() dto: UpdateProposalDto,
  ) {
    return this.proposalsService.update(id, req.user.tenantId, dto);
  }

  @Post(':id/send')
  @RequirePermissions(Permission.PROPOSALS_MANAGE)
  send(@Param('id') id: string, @Request() req: AuthenticatedRequest) {
    return this.proposalsService.send(id, req.user.tenantId);
  }

  @Delete(':id')
  @RequirePermissions(Permission.PROPOSALS_MANAGE)
  remove(@Param('id') id: string, @Request() req: AuthenticatedRequest) {
    return this.proposalsService.remove(id, req.user.tenantId);
  }
}

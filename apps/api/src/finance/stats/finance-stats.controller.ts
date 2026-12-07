import { Controller, Get, Query, Request } from '@nestjs/common';
import { Permission } from '@lumi/shared';
import { RequirePermissions } from '../../auth/guards/permissions.guard';
import type { AuthenticatedRequest } from '../../common/interfaces/authenticated-request.interface';
import { FinanceStatsService } from './finance-stats.service';

@Controller('finance/stats')
export class FinanceStatsController {
  constructor(private readonly statsService: FinanceStatsService) {}

  @Get()
  @RequirePermissions(Permission.FINANCE_VIEW)
  getStats(@Request() req: AuthenticatedRequest, @Query('projectId') projectId?: string) {
    return this.statsService.getStats(req.user.tenantId, projectId);
  }
}

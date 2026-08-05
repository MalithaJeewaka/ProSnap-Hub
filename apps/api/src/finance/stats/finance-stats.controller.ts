import { Controller, Get, UseGuards, Request, Query } from '@nestjs/common';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { FinanceStatsService } from './finance-stats.service';

@Controller('finance/stats')
@UseGuards(JwtAuthGuard, RolesGuard)
export class FinanceStatsController {
  constructor(private readonly statsService: FinanceStatsService) {}

  @Get()
  getStats(@Request() req, @Query('projectId') projectId?: string) {
    return this.statsService.getStats(req.user.tenantId, projectId);
  }
}

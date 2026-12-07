import { Controller, Get, Query, Request } from '@nestjs/common';
import { Permission, Role } from '@lumi/shared';
import { RequirePermissions } from '../auth/guards/permissions.guard';
import type { AuthenticatedRequest } from '../common/interfaces/authenticated-request.interface';
import { AuditService } from './audit.service';

@Controller('audit')
@RequirePermissions(Permission.SETTINGS_MANAGE)
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  @Get('logs')
  getLogs(@Request() req: AuthenticatedRequest, @Query('tenantId') tenantId?: string) {
    const isSuperAdmin = req.user.roles.includes(Role.SUPER_ADMIN);
    const targetTenantId = isSuperAdmin ? tenantId : req.user.tenantId;
    return this.auditService.getLogs(targetTenantId);
  }
}

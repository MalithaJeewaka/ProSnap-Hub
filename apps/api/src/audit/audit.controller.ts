import { Controller, Get, UseGuards, Request, Query } from '@nestjs/common';
import { AuditService } from './audit.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PermissionsGuard, RequirePermissions } from '../auth/guards/permissions.guard';
import { Permission } from '../auth/permissions';

@Controller('audit')
@UseGuards(JwtAuthGuard, PermissionsGuard)
@RequirePermissions(Permission.SETTINGS_MANAGE)
export class AuditController {
  constructor(private auditService: AuditService) {}

  @Get('logs')
  getLogs(@Request() req, @Query('tenantId') tenantId?: string) {
    const isSuperAdmin = req.user.roles.includes('SUPER_ADMIN');
    
    // If Super Admin: Use provided tenantId OR undefined (all)
    // If Regular Admin: Enforce their own tenantId
    const targetTenantId = isSuperAdmin ? tenantId : req.user.tenantId;
    
    return this.auditService.getLogs(targetTenantId);
  }
}

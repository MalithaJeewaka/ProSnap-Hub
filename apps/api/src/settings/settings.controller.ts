import { Body, Controller, Get, Patch, Request } from '@nestjs/common';
import { Permission, hasPermissions } from '@lumi/shared';
import { RequirePermissions } from '../auth/guards/permissions.guard';
import type { AuthenticatedRequest } from '../common/interfaces/authenticated-request.interface';
import { UpdateStudioSettingsDto } from './dto/update-studio-settings.dto';
import { SettingsService } from './settings.service';

@Controller('settings')
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  @Get('studio')
  @RequirePermissions(Permission.PROJECTS_VIEW)
  getStudioSettings(@Request() req: AuthenticatedRequest) {
    const includeBankDetails =
      hasPermissions(req.user.roles, [Permission.FINANCE_VIEW]) ||
      hasPermissions(req.user.roles, [Permission.SETTINGS_MANAGE]);
    return this.settingsService.getStudioSettings(req.user.tenantId, includeBankDetails);
  }

  @Patch('studio')
  @RequirePermissions(Permission.SETTINGS_MANAGE)
  updateStudioSettings(
    @Request() req: AuthenticatedRequest,
    @Body() dto: UpdateStudioSettingsDto,
  ) {
    return this.settingsService.updateStudioSettings(req.user.tenantId, dto, req.user);
  }
}

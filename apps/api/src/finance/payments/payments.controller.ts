import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Request,
} from '@nestjs/common';
import { Permission } from '@lumi/shared';
import { RequirePermissions } from '../../auth/guards/permissions.guard';
import type { AuthenticatedRequest } from '../../common/interfaces/authenticated-request.interface';
import { CreatePaymentDto, UpdatePaymentDto } from './dto/create-payment.dto';
import { PaymentsService } from './payments.service';

@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post()
  @RequirePermissions(Permission.FINANCE_MANAGE)
  create(@Request() req: AuthenticatedRequest, @Body() dto: CreatePaymentDto) {
    return this.paymentsService.create(req.user.tenantId, req.user.id, dto);
  }

  @Patch(':id')
  @RequirePermissions(Permission.FINANCE_MANAGE)
  updatePatch(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: AuthenticatedRequest,
    @Body() dto: UpdatePaymentDto,
  ) {
    return this.paymentsService.update(id, req.user.tenantId, req.user.id, dto);
  }

  @Post(':id')
  @RequirePermissions(Permission.FINANCE_MANAGE)
  updateLegacyPost(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: AuthenticatedRequest,
    @Body() dto: UpdatePaymentDto,
  ) {
    return this.paymentsService.update(id, req.user.tenantId, req.user.id, dto);
  }

  @Delete(':id')
  @RequirePermissions(Permission.FINANCE_MANAGE)
  removeDelete(@Param('id', ParseUUIDPipe) id: string, @Request() req: AuthenticatedRequest) {
    return this.paymentsService.remove(id, req.user.tenantId);
  }

  @Post(':id/remove')
  @RequirePermissions(Permission.FINANCE_MANAGE)
  removeLegacyPost(@Param('id', ParseUUIDPipe) id: string, @Request() req: AuthenticatedRequest) {
    return this.paymentsService.remove(id, req.user.tenantId);
  }

  @Get('invoice/:invoiceId')
  @RequirePermissions(Permission.FINANCE_VIEW)
  findByInvoice(
    @Param('invoiceId', ParseUUIDPipe) invoiceId: string,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.paymentsService.findByInvoice(invoiceId, req.user.tenantId);
  }
}

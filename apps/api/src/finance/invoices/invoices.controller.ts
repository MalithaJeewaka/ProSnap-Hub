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
import { Permission } from '@lumi/shared';
import { RequirePermissions } from '../../auth/guards/permissions.guard';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import type { AuthenticatedRequest } from '../../common/interfaces/authenticated-request.interface';
import { CreateInvoiceDto } from './dto/create-invoice.dto';
import { UpdateInvoiceDto } from './dto/update-invoice.dto';
import { InvoicesService } from './invoices.service';

@Controller('invoices')
export class InvoicesController {
  constructor(private readonly invoicesService: InvoicesService) {}

  @Post()
  @RequirePermissions(Permission.FINANCE_MANAGE)
  create(@Request() req: AuthenticatedRequest, @Body() createInvoiceDto: CreateInvoiceDto) {
    return this.invoicesService.create(req.user.tenantId, req.user.id, createInvoiceDto);
  }

  @Get()
  @RequirePermissions(Permission.FINANCE_VIEW)
  findAll(
    @Request() req: AuthenticatedRequest,
    @Query() pagination: PaginationQueryDto,
    @Query('projectId') projectId?: string,
    @Query('status') status?: string,
  ) {
    return this.invoicesService.findAll(req.user.tenantId, projectId, status, pagination);
  }

  @Get(':id')
  @RequirePermissions(Permission.FINANCE_VIEW)
  findOne(@Param('id', ParseUUIDPipe) id: string, @Request() req: AuthenticatedRequest) {
    return this.invoicesService.findOne(id, req.user.tenantId);
  }

  @Patch(':id/send')
  @RequirePermissions(Permission.FINANCE_MANAGE)
  sendInvoice(@Param('id', ParseUUIDPipe) id: string, @Request() req: AuthenticatedRequest) {
    return this.invoicesService.sendInvoice(id, req.user.tenantId);
  }

  @Patch(':id/void')
  @RequirePermissions(Permission.FINANCE_MANAGE)
  voidInvoice(@Param('id', ParseUUIDPipe) id: string, @Request() req: AuthenticatedRequest) {
    return this.invoicesService.voidInvoice(id, req.user.tenantId);
  }

  @Patch(':id')
  @RequirePermissions(Permission.FINANCE_MANAGE)
  updatePatch(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: AuthenticatedRequest,
    @Body() dto: UpdateInvoiceDto,
  ) {
    return this.invoicesService.update(id, req.user.tenantId, dto);
  }

  // Backward-compatible alias for legacy web client until Phase 4 migration
  @Post(':id')
  @RequirePermissions(Permission.FINANCE_MANAGE)
  updateLegacyPost(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: AuthenticatedRequest,
    @Body() dto: UpdateInvoiceDto,
  ) {
    return this.invoicesService.update(id, req.user.tenantId, dto);
  }

  @Delete(':id')
  @RequirePermissions(Permission.FINANCE_MANAGE)
  removeDelete(@Param('id', ParseUUIDPipe) id: string, @Request() req: AuthenticatedRequest) {
    return this.invoicesService.remove(id, req.user.tenantId);
  }

  // Backward-compatible alias for legacy web client until Phase 4 migration
  @Post(':id/remove')
  @RequirePermissions(Permission.FINANCE_MANAGE)
  removeLegacyPost(@Param('id', ParseUUIDPipe) id: string, @Request() req: AuthenticatedRequest) {
    return this.invoicesService.remove(id, req.user.tenantId);
  }
}

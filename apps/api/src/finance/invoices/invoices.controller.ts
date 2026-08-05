import { Controller, Get, Post, Body, Param, UseGuards, Request, Query } from '@nestjs/common';
import { InvoicesService } from './invoices.service';
import { CreateInvoiceDto } from './dto/create-invoice.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';

@Controller('invoices')
@UseGuards(JwtAuthGuard, RolesGuard)
export class InvoicesController {
  constructor(private readonly invoicesService: InvoicesService) {}

  @Post()
  create(@Request() req, @Body() createInvoiceDto: CreateInvoiceDto) {
    return this.invoicesService.create(req.user.tenantId, req.user.id, createInvoiceDto);
  }

  @Get()
  findAll(
      @Request() req, 
      @Query('projectId') projectId?: string,
      @Query('status') status?: string
  ) {
    return this.invoicesService.findAll(req.user.tenantId, projectId, status);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @Request() req) {
    return this.invoicesService.findOne(id, req.user.tenantId);
  }

  @Post(':id') // Using POST for update to handle potential body complexity easier or sticking to PATCH
  update(@Param('id') id: string, @Request() req, @Body() dto: any) {
      return this.invoicesService.update(id, req.user.tenantId, dto);
  }

  @UseGuards(JwtAuthGuard) 
  @Post(':id/remove') // Explicit remove endpoint
  remove(@Param('id') id: string, @Request() req) {
      return this.invoicesService.remove(id, req.user.tenantId);
  }
}


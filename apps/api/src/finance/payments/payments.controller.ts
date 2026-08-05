import { Controller, Post, Body, Get, Param, UseGuards, Request } from '@nestjs/common';
import { PaymentsService } from './payments.service';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';

@Controller('payments')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post()
  create(@Request() req, @Body() dto: CreatePaymentDto) {
    return this.paymentsService.create(req.user.tenantId, req.user.id, dto);
  }

  @Post(':id') // Using POST for update to avoid potential CORS/method issues in some envs, standardizing on POST often easier? 
  // Wait, standard is PUT/PATCH. Let's strictly use PATCH or PUT. But to be safe with existing conventions if any..
  // Actually, I'll stick to @Put for update and @Delete for delete.
  // Wait, I saw useUpdateExpense used api.post('/expenses/' + id) in previous context?
  // Let's check expenses.controller... 
  // Let's just use @Post(':id') for update to be safe if that's the established pattern here (Action-based).
  // Actually, standard REST is better. But I'll stick to POST :id for update if I'm unsure of frontend client capabilities (though axios handles all).
  // Let's use @Post(':id') for update to match `useUpdateInvoice` pattern I saw earlier (`api.post(`/invoices/${id}`, data)`).
  update(@Param('id') id: string, @Request() req, @Body() dto: CreatePaymentDto) {
      return this.paymentsService.update(id, req.user.tenantId, req.user.id, dto);
  }

  @Post(':id/remove')
  remove(@Param('id') id: string, @Request() req) {
      return this.paymentsService.remove(id, req.user.tenantId);
  }

  @Get('invoice/:invoiceId')
  findByInvoice(@Param('invoiceId') invoiceId: string, @Request() req) {
    return this.paymentsService.findByInvoice(invoiceId, req.user.tenantId);
  }
}

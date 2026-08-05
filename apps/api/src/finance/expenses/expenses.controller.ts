import { Controller, Get, Post, Body, Param, UseGuards, Request, Query } from '@nestjs/common';
import { ExpensesService } from './expenses.service';
import { CreateExpenseDto } from './dto/create-expense.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';

@Controller('expenses')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ExpensesController {
  constructor(private readonly expensesService: ExpensesService) {}

  @Post()
  create(@Request() req, @Body() dto: CreateExpenseDto) {
    return this.expensesService.create(req.user.tenantId, req.user.id, dto);
  }

  @Get()
  findAll(@Request() req, @Query('projectId') projectId?: string) {
    return this.expensesService.findAll(req.user.tenantId, projectId);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @Request() req) {
    return this.expensesService.findOne(id, req.user.tenantId);
  }

  @Post(':id')
  update(@Param('id') id: string, @Request() req, @Body() dto: any) {
      return this.expensesService.update(id, req.user.tenantId, dto);
  }

  @Post(':id/remove')
  remove(@Param('id') id: string, @Request() req) {
      return this.expensesService.remove(id, req.user.tenantId);
  }
}

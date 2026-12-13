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
import { CreateExpenseDto, UpdateExpenseDto } from './dto/create-expense.dto';
import { ExpensesService } from './expenses.service';

@Controller('expenses')
export class ExpensesController {
  constructor(private readonly expensesService: ExpensesService) {}

  @Post()
  @RequirePermissions(Permission.FINANCE_MANAGE)
  create(@Request() req: AuthenticatedRequest, @Body() dto: CreateExpenseDto) {
    return this.expensesService.create(req.user.tenantId, req.user.id, dto);
  }

  @Get()
  @RequirePermissions(Permission.FINANCE_VIEW)
  findAll(
    @Request() req: AuthenticatedRequest,
    @Query() pagination: PaginationQueryDto,
    @Query('projectId') projectId?: string,
    @Query('status') status?: string,
  ) {
    return this.expensesService.findAll(req.user.tenantId, projectId, status, pagination);
  }

  @Get(':id')
  @RequirePermissions(Permission.FINANCE_VIEW)
  findOne(@Param('id', ParseUUIDPipe) id: string, @Request() req: AuthenticatedRequest) {
    return this.expensesService.findOne(id, req.user.tenantId);
  }

  @Patch(':id')
  @RequirePermissions(Permission.FINANCE_MANAGE)
  updatePatch(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: AuthenticatedRequest,
    @Body() dto: UpdateExpenseDto,
  ) {
    return this.expensesService.update(id, req.user.tenantId, dto);
  }

  @Post(':id')
  @RequirePermissions(Permission.FINANCE_MANAGE)
  updateLegacyPost(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: AuthenticatedRequest,
    @Body() dto: UpdateExpenseDto,
  ) {
    return this.expensesService.update(id, req.user.tenantId, dto);
  }

  @Delete(':id')
  @RequirePermissions(Permission.FINANCE_MANAGE)
  removeDelete(@Param('id', ParseUUIDPipe) id: string, @Request() req: AuthenticatedRequest) {
    return this.expensesService.remove(id, req.user.tenantId);
  }

  @Post(':id/remove')
  @RequirePermissions(Permission.FINANCE_MANAGE)
  removeLegacyPost(@Param('id', ParseUUIDPipe) id: string, @Request() req: AuthenticatedRequest) {
    return this.expensesService.remove(id, req.user.tenantId);
  }
}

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
import { RequirePermissions } from '../auth/guards/permissions.guard';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import type { AuthenticatedRequest } from '../common/interfaces/authenticated-request.interface';
import { CreateTaskDto, UpdateTaskDto } from './dto/create-task.dto';
import { TasksService } from './tasks.service';

@Controller('tasks')
export class TasksController {
  constructor(private readonly tasksService: TasksService) {}

  @Post()
  @RequirePermissions(Permission.TASKS_MANAGE)
  create(@Body() createDto: CreateTaskDto, @Request() req: AuthenticatedRequest) {
    return this.tasksService.create(createDto, req.user);
  }

  @Get()
  @RequirePermissions(Permission.TASKS_VIEW)
  findAll(
    @Query() pagination: PaginationQueryDto,
    @Query('projectId') projectId: string | undefined,
    @Query('shootId') shootId: string | undefined,
    @Query('assigneeId') assigneeId: string | undefined,
    @Query('status') status: string | undefined,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.tasksService.findAll(
      req.user,
      { projectId, shootId, assigneeId, status },
      pagination,
    );
  }

  @Patch(':id')
  @RequirePermissions(Permission.TASKS_MANAGE)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateDto: UpdateTaskDto,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.tasksService.update(id, updateDto, req.user);
  }

  @Delete(':id')
  @RequirePermissions(Permission.TASKS_MANAGE)
  remove(@Param('id', ParseUUIDPipe) id: string, @Request() req: AuthenticatedRequest) {
    return this.tasksService.remove(id, req.user);
  }
}

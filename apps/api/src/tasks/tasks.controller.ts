import { Controller, Get, Post, Patch, Body, Param, Query, UseGuards, Request } from '@nestjs/common';
import { TasksService } from './tasks.service';
import { CreateTaskDto, UpdateTaskDto } from './dto/create-task.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';

@Controller('tasks')
@UseGuards(JwtAuthGuard)
export class TasksController {
  constructor(private readonly tasksService: TasksService) {}

  @Post()
  create(@Body() createDto: CreateTaskDto, @Request() req) {
    return this.tasksService.create(createDto, req.user);
  }

  @Get()
  findAll(
    @Query('projectId') projectId: string,
    @Query('shootId') shootId: string,
    @Query('assigneeId') assigneeId: string,
    @Query('status') status: string,
    @Request() req
  ) {
    return this.tasksService.findAll(req.user, { projectId, shootId, assigneeId, status });
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateDto: UpdateTaskDto, @Request() req) {
    return this.tasksService.update(id, updateDto, req.user);
  }
}

import { Controller, Get, Post, Body, Param, Delete, UseGuards, Request, Query } from '@nestjs/common';
import { CommentsService } from './comments.service';
import { CreateCommentDto } from './dto/create-comment.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';

@Controller('comments')
@UseGuards(JwtAuthGuard)
export class CommentsController {
  constructor(private readonly commentsService: CommentsService) {}

  @Post()
  create(@Body() createDto: CreateCommentDto, @Request() req) {
    return this.commentsService.create(createDto, req.user.id);
  }

  @Get()
  findAll(
    @Query('projectId') projectId?: string,
    @Query('shootId') shootId?: string,
    @Query('maintenanceLogId') maintenanceLogId?: string,
  ) {
    return this.commentsService.findAll({ projectId, shootId, maintenanceLogId });
  }

  @Delete(':id')
  remove(@Param('id') id: string, @Request() req) {
    return this.commentsService.remove(id, req.user.id);
  }
}

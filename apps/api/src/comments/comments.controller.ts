import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Request,
} from '@nestjs/common';
import { Permission } from '@lumi/shared';
import { RequirePermissions } from '../auth/guards/permissions.guard';
import type { AuthenticatedRequest } from '../common/interfaces/authenticated-request.interface';
import { CommentsService } from './comments.service';
import { CreateCommentDto } from './dto/create-comment.dto';

@Controller('comments')
export class CommentsController {
  constructor(private readonly commentsService: CommentsService) {}

  @Post()
  @RequirePermissions(Permission.COMMENTS_CREATE)
  create(@Body() createDto: CreateCommentDto, @Request() req: AuthenticatedRequest) {
    return this.commentsService.create(createDto, req.user);
  }

  @Get()
  @RequirePermissions(Permission.COMMENTS_VIEW)
  findAll(
    @Request() req: AuthenticatedRequest,
    @Query('projectId') projectId?: string,
    @Query('shootId') shootId?: string,
    @Query('maintenanceLogId') maintenanceLogId?: string,
  ) {
    return this.commentsService.findAll(
      req.user.tenantId,
      {
        projectId,
        shootId,
        maintenanceLogId,
      },
      req.user,
    );
  }

  @Delete(':id')
  @RequirePermissions(Permission.COMMENTS_CREATE)
  remove(@Param('id', ParseUUIDPipe) id: string, @Request() req: AuthenticatedRequest) {
    return this.commentsService.remove(id, req.user);
  }
}

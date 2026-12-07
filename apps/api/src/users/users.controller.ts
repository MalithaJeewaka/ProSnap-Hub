import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Request,
  forwardRef,
} from '@nestjs/common';
import { Permission, Role } from '@lumi/shared';
import { AuthService } from '../auth/auth.service';
import { InviteStaffDto } from '../auth/dto/invite-staff.dto';
import { RequirePermissions } from '../auth/guards/permissions.guard';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import type { AuthenticatedRequest } from '../common/interfaces/authenticated-request.interface';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UsersService } from './users.service';

@Controller('users')
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    @Inject(forwardRef(() => AuthService))
    private readonly authService: AuthService,
  ) {}

  @Post()
  @RequirePermissions(Permission.USERS_MANAGE)
  create(@Request() req: AuthenticatedRequest, @Body() createUserDto: CreateUserDto) {
    return this.usersService.createForTenant(createUserDto, req.user);
  }

  @Post('invite')
  @RequirePermissions(Permission.USERS_MANAGE)
  invite(@Request() req: AuthenticatedRequest, @Body() inviteDto: InviteStaffDto) {
    return this.authService.createStaffInvite(req.user, inviteDto);
  }

  @Get('profile')
  getProfile(@Request() req: AuthenticatedRequest) {
    return req.user;
  }

  @Get()
  @RequirePermissions(Permission.USERS_VIEW)
  findAll(@Request() req: AuthenticatedRequest, @Query() pagination: PaginationQueryDto) {
    if (req.user.roles.includes(Role.SUPER_ADMIN)) {
      return this.usersService.findAllGlobal(pagination);
    }
    return this.usersService.findAllByTenant(req.user.tenantId, pagination);
  }

  @Patch(':id')
  @RequirePermissions(Permission.USERS_MANAGE)
  update(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateUserDto: UpdateUserDto,
  ) {
    return this.usersService.updateForTenant(id, updateUserDto, req.user);
  }

  @Delete(':id')
  @RequirePermissions(Permission.USERS_MANAGE)
  remove(@Request() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.usersService.removeForTenant(id, req.user);
  }
}

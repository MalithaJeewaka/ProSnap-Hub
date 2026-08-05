import { Controller, Post, Body, UseGuards, Request, Get, Patch, Delete, Param } from '@nestjs/common';
import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '@prisma/client';
import * as argon2 from 'argon2';

@Controller('users')
@UseGuards(JwtAuthGuard, RolesGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Post()
  @Roles(Role.OWNER, Role.ADMIN)
  async create(@Request() req, @Body() createUserDto: CreateUserDto) {
    const user = req.user;
    const { password, ...userData } = createUserDto;
    const hashedPassword = await argon2.hash(password);

    return this.usersService.create({
      ...userData,
      passwordHash: hashedPassword,
      tenant: {
        connect: { id: user.tenantId },
      },
      roles: createUserDto.roles || [Role.MEMBER],
    });
  }

  @Get()
  @Roles(Role.OWNER, Role.ADMIN, Role.SUPER_ADMIN)
  async findAll(@Request() req) {
    if (req.user.roles.includes(Role.SUPER_ADMIN)) {
      return this.usersService.findAllGlobal();
    }
    return this.usersService.findAllByTenant(req.user.tenantId);
  }
  @Patch(':id')
  @Roles(Role.OWNER, Role.ADMIN)
  async update(@Param('id') id: string, @Body() updateUserDto: UpdateUserDto) {
    return this.usersService.update(id, updateUserDto);
  }

  @Delete(':id')
  @Roles(Role.OWNER, Role.ADMIN)
  async remove(@Param('id') id: string) {
    return this.usersService.remove(id);
  }
}

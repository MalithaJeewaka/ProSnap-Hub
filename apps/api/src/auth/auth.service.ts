import { Injectable, UnauthorizedException, BadRequestException } from '@nestjs/common';
import { UsersService } from '../users/users.service';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';

@Injectable()
export class AuthService {
  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
    private auditService: AuditService,
    private prisma: PrismaService,
  ) {}

  async validateUser(email: string, pass: string, tenantId?: string): Promise<any> {
    const user = await this.usersService.findOne(email, tenantId); // ensure usersService.findOne includes tenant
    if (user && (await argon2.verify(user.passwordHash, pass))) {
      const { passwordHash, ...result } = user;
      return result;
    }
    return null;
  }

  async login(loginDto: LoginDto, ipAddress?: string, userAgent?: string) {
    const user = await this.validateUser(loginDto.email, loginDto.password, loginDto.tenantId);
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    // Create Session
    const session = await this.prisma.session.create({
      data: {
        userId: user.id,
        token: 'active-' + Date.now(), // Placeholder for now, or use refresh token hash
        ipAddress,
        deviceInfo: userAgent,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
      }
    });

    // Audit Log
    await this.auditService.logAction({
      userId: user.id,
      tenantId: user.tenantId,
      action: 'USER_LOGIN',
      details: { sessionId: session.id },
      ipAddress,
      userAgent,
    });

    const payload = { 
      email: user.email, 
      sub: user.id, 
      tenantId: user.tenantId, 
      tenantPlan: user.tenant.subscriptionPlan,
      roles: user.roles,
      sid: session.id // Bind JWT to session
    };

    return {
      access_token: this.jwtService.sign(payload),
      user: {
        id: user.id,
        email: user.email,
        roles: user.roles,
        tenantId: user.tenantId,
      },
    };
  }

  async getSessions(userId: string) {
    return this.prisma.session.findMany({
      where: { userId },
      orderBy: { lastActiveAt: 'desc' },
      select: {
          id: true,
          deviceInfo: true,
          ipAddress: true,
          lastActiveAt: true,
      }
    });
  }

  async revokeSession(userId: string, sessionId: string) {
    // Ensure session belongs to user
    const session = await this.prisma.session.findFirst({
        where: { id: sessionId, userId }
    });
    
    if (!session) {
        throw new BadRequestException('Session not found');
    }

    return this.prisma.session.delete({
        where: { id: sessionId }
    });
  }

  async register(registerDto: RegisterDto) {
    // Check if user exists
    const existingUser = await this.usersService.findOne(registerDto.email, registerDto.tenantId);
    if (existingUser) {
      throw new BadRequestException('User already exists in this tenant');
    }

    const hashedPassword = await argon2.hash(registerDto.password);
    
    // Note: In real app, we must check if Tenant exists first!
    // But for now, we assume tenantId is valid or database will throw FK error.

    const newUser = await this.usersService.create({
      email: registerDto.email,
      passwordHash: hashedPassword,
      firstName: registerDto.firstName,
      lastName: registerDto.lastName,
      tenant: {
        connect: { id: registerDto.tenantId }
      },
      roles: ['MEMBER'] // Default role
    });

    const payload = { email: newUser.email, sub: newUser.id, tenantId: newUser.tenantId, roles: newUser.roles };
    return {
      access_token: this.jwtService.sign(payload),
      user: {
        id: newUser.id,
        email: newUser.email,
        roles: newUser.roles,
        tenantId: newUser.tenantId,
      },
    };
  }
}

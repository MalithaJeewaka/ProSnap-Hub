import { createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Role as PrismaRole } from '@prisma/client';
import * as argon2 from 'argon2';
import {
  AuthResponse,
  AuthUser,
  PLAN_LIMITS,
  Permission,
  Plan,
  Role,
  SessionInfo,
  TENANT_ASSIGNABLE_ROLES,
  hasPermissions,
} from '@lumi/shared';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  ACCESS_TOKEN_TTL_SECONDS,
  INVITE_TOKEN_TTL,
  REFRESH_TOKEN_TTL_MS,
  STAFF_INVITE_PURPOSE,
} from './auth.constants';
import { AcceptInviteDto } from './dto/accept-invite.dto';
import { InviteStaffDto } from './dto/invite-staff.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterStudioDto } from './dto/register.dto';

interface StaffInviteJwtPayload {
  jti: string;
  purpose: typeof STAFF_INVITE_PURPOSE;
  tenantId: string;
  email: string;
  roles: Role[];
  invitedBy: string;
}

@Injectable()
export class AuthService {
  private readonly refreshSecret: string;
  private readonly frontendUrl: string;

  constructor(
    private readonly jwtService: JwtService,
    private readonly auditService: AuditService,
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {
    this.refreshSecret = this.configService.getOrThrow<string>('JWT_REFRESH_SECRET');
    this.frontendUrl = this.configService.get<string>('FRONTEND_URL', 'http://localhost:3000');
  }

  private hashRefreshSecret(rawSecret: string): string {
    return createHmac('sha256', this.refreshSecret).update(rawSecret).digest('hex');
  }

  private verifyRefreshHash(rawSecret: string, expectedHash: string): boolean {
    const computed = Buffer.from(this.hashRefreshSecret(rawSecret), 'utf8');
    const expected = Buffer.from(expectedHash, 'utf8');
    if (computed.length !== expected.length) return false;
    return timingSafeEqual(computed, expected);
  }

  private slugifyStudioName(name: string): string {
    const base = name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48);
    return base.length >= 2 ? base : `studio-${randomBytes(3).toString('hex')}`;
  }

  private buildAuthUser(
    user: {
      id: string;
      email: string;
      firstName: string | null;
      lastName: string | null;
      tenantId: string;
      roles: PrismaRole[];
    },
    tenantPlan: Plan,
    sessionId: string,
  ): AuthUser {
    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      tenantId: user.tenantId,
      tenantPlan,
      roles: user.roles as unknown as Role[],
      sid: sessionId,
    };
  }

  private async issueSessionTokens(
    user: {
      id: string;
      email: string;
      firstName: string | null;
      lastName: string | null;
      tenantId: string;
      roles: PrismaRole[];
      tenant: { subscriptionPlan: string };
    },
    ipAddress?: string,
    userAgent?: string,
  ): Promise<AuthResponse & { refresh_token: string }> {
    const sessionId = randomUUID();
    const rawSecret = randomBytes(32).toString('hex');
    const tokenHash = this.hashRefreshSecret(rawSecret);

    await this.prisma.session.create({
      data: {
        id: sessionId,
        userId: user.id,
        token: tokenHash,
        ipAddress: ipAddress ?? null,
        deviceInfo: userAgent ?? null,
        expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
      },
    });

    const tenantPlan = (user.tenant.subscriptionPlan as Plan) || Plan.BASIC;
    const authUser = this.buildAuthUser(user, tenantPlan, sessionId);

    const accessToken = this.jwtService.sign({
      sub: authUser.id,
      email: authUser.email,
      tenantId: authUser.tenantId,
      tenantPlan: authUser.tenantPlan,
      roles: authUser.roles,
      sid: sessionId,
    });

    return {
      access_token: accessToken,
      refresh_token: `${sessionId}.${rawSecret}`,
      expires_in: ACCESS_TOKEN_TTL_SECONDS,
      user: authUser,
    };
  }

  async login(
    loginDto: LoginDto,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<AuthResponse & { refresh_token: string }> {
    const normalizedEmail = loginDto.email.trim().toLowerCase();
    let targetTenantId = loginDto.tenantId;

    if (!targetTenantId && loginDto.tenantSlug) {
      const tenant = await this.prisma.tenant.findUnique({
        where: { slug: loginDto.tenantSlug.trim().toLowerCase() },
      });
      if (!tenant || tenant.deletedAt !== null) {
        throw new UnauthorizedException('Invalid credentials');
      }
      targetTenantId = tenant.id;
    }

    const candidates = await this.prisma.user.findMany({
      where: {
        email: { equals: normalizedEmail, mode: 'insensitive' },
        deletedAt: null,
        ...(targetTenantId ? { tenantId: targetTenantId } : {}),
      },
      include: { tenant: true },
    });

    if (candidates.length === 0) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const matchedUsers: typeof candidates = [];
    for (const candidate of candidates) {
      if (await argon2.verify(candidate.passwordHash, loginDto.password)) {
        matchedUsers.push(candidate);
      }
    }

    if (matchedUsers.length === 0) {
      throw new UnauthorizedException('Invalid credentials');
    }

    if (matchedUsers.length > 1 && !targetTenantId) {
      const studioSlugs = matchedUsers
        .filter((u) => u.tenant && u.tenant.deletedAt === null && u.tenant.isActive)
        .map((u) => ({ tenantId: u.tenantId, slug: u.tenant.slug, name: u.tenant.name }));
      throw new ConflictException({
        message: 'Multiple studios match this account. Please select a studio to sign in.',
        studios: studioSlugs,
      });
    }

    const user = matchedUsers[0];
    const isSuperAdmin = user.roles.includes(PrismaRole.SUPER_ADMIN);
    if (!user.tenant || user.tenant.deletedAt !== null || (!user.tenant.isActive && !isSuperAdmin)) {
      throw new ForbiddenException('Studio account is currently suspended or inactive');
    }

    const authResult = await this.issueSessionTokens(user, ipAddress, userAgent);

    await this.auditService.logAction({
      userId: user.id,
      tenantId: user.tenantId,
      action: 'USER_LOGIN',
      details: { sessionId: authResult.user.sid },
      ipAddress,
      userAgent,
    });

    return authResult;
  }

  async refreshSession(
    rawRefreshToken: string | undefined,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<AuthResponse & { refresh_token: string }> {
    if (!rawRefreshToken || !rawRefreshToken.includes('.')) {
      throw new UnauthorizedException('Refresh token is missing or malformed');
    }

    const [sessionId, rawSecret] = rawRefreshToken.split('.', 2);
    if (!sessionId || !rawSecret) {
      throw new UnauthorizedException('Refresh token is malformed');
    }

    const session = await this.prisma.session.findUnique({
      where: { id: sessionId },
      include: {
        user: {
          include: { tenant: true },
        },
      },
    });

    if (!session) {
      throw new UnauthorizedException('Session not found or already revoked');
    }

    // Refresh Token Reuse Detection: if secret doesn't match active hash, revoke whole session immediately
    if (!this.verifyRefreshHash(rawSecret, session.token)) {
      await this.prisma.session.delete({ where: { id: session.id } }).catch(() => undefined);
      await this.auditService.logAction({
        userId: session.userId,
        tenantId: session.user.tenantId,
        action: 'REFRESH_TOKEN_REUSE_REVOKED',
        details: { sessionId: session.id },
        ipAddress,
        userAgent,
        status: 'FAILURE',
      });
      throw new UnauthorizedException('Invalid refresh token; session revoked for security');
    }

    if (session.expiresAt <= new Date()) {
      await this.prisma.session.delete({ where: { id: session.id } }).catch(() => undefined);
      throw new UnauthorizedException('Session has expired; please sign in again');
    }

    const { user } = session;
    const isSuperAdmin = user.roles.includes(PrismaRole.SUPER_ADMIN);
    if (
      !user ||
      user.deletedAt !== null ||
      !user.tenant ||
      user.tenant.deletedAt !== null ||
      (!user.tenant.isActive && !isSuperAdmin)
    ) {
      await this.prisma.session.delete({ where: { id: session.id } }).catch(() => undefined);
      throw new UnauthorizedException('Account or studio is inactive');
    }

    const nextRawSecret = randomBytes(32).toString('hex');
    const nextHash = this.hashRefreshSecret(nextRawSecret);

    await this.prisma.session.update({
      where: { id: session.id },
      data: {
        token: nextHash,
        lastActiveAt: new Date(),
        expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
        ...(ipAddress ? { ipAddress } : {}),
        ...(userAgent ? { deviceInfo: userAgent } : {}),
      },
    });

    const tenantPlan = (user.tenant.subscriptionPlan as Plan) || Plan.BASIC;
    const authUser = this.buildAuthUser(user, tenantPlan, session.id);

    const accessToken = this.jwtService.sign({
      sub: authUser.id,
      email: authUser.email,
      tenantId: authUser.tenantId,
      tenantPlan: authUser.tenantPlan,
      roles: authUser.roles,
      sid: session.id,
    });

    return {
      access_token: accessToken,
      refresh_token: `${session.id}.${nextRawSecret}`,
      expires_in: ACCESS_TOKEN_TTL_SECONDS,
      user: authUser,
    };
  }

  async logout(sessionId?: string, rawRefreshToken?: string): Promise<{ success: boolean }> {
    const targetSessionId =
      sessionId || (rawRefreshToken?.includes('.') ? rawRefreshToken.split('.', 2)[0] : undefined);

    if (targetSessionId) {
      await this.prisma.session.deleteMany({
        where: { id: targetSessionId },
      });
    }
    return { success: true };
  }

  async registerStudio(
    dto: RegisterStudioDto,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<AuthResponse & { refresh_token: string }> {
    const normalizedEmail = dto.email.trim().toLowerCase();
    let slug = dto.slug ? dto.slug.trim().toLowerCase() : this.slugifyStudioName(dto.studioName);

    const existingSlug = await this.prisma.tenant.findUnique({ where: { slug } });
    if (existingSlug) {
      if (dto.slug) {
        throw new ConflictException(`Studio URL slug "${slug}" is already taken`);
      }
      slug = `${slug}-${randomBytes(2).toString('hex')}`;
    }

    const passwordHash = await argon2.hash(dto.password);
    const limits = PLAN_LIMITS[Plan.BASIC];

    const createdUser = await this.prisma.$transaction(async (tx) => {
      const tenant = await tx.tenant.create({
        data: {
          name: dto.studioName.trim(),
          slug,
          subscriptionPlan: Plan.BASIC,
          maxUsers: limits.maxUsers,
          maxStorage: limits.storage,
          isActive: true,
        },
      });

      const owner = await tx.user.create({
        data: {
          email: normalizedEmail,
          passwordHash,
          firstName: dto.firstName.trim(),
          lastName: dto.lastName.trim(),
          tenantId: tenant.id,
          roles: [PrismaRole.OWNER],
        },
        include: { tenant: true },
      });

      return owner;
    });

    const authResult = await this.issueSessionTokens(createdUser, ipAddress, userAgent);

    await this.auditService.logAction({
      userId: createdUser.id,
      tenantId: createdUser.tenantId,
      action: 'STUDIO_REGISTERED',
      resourceId: createdUser.tenantId,
      details: { studioName: dto.studioName.trim(), slug },
      ipAddress,
      userAgent,
    });

    return authResult;
  }

  async createStaffInvite(inviter: AuthUser, dto: InviteStaffDto) {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const assignedRoles: Role[] = dto.roles && dto.roles.length > 0 ? [...dto.roles] : [Role.MEMBER];

    for (const role of assignedRoles) {
      if (!(TENANT_ASSIGNABLE_ROLES as readonly string[]).includes(role)) {
        throw new ForbiddenException(`Role "${role}" cannot be invited at studio level`);
      }
      if (
        (role === Role.OWNER || role === Role.ADMIN) &&
        !inviter.roles.includes(Role.OWNER) &&
        !inviter.roles.includes(Role.SUPER_ADMIN)
      ) {
        throw new ForbiddenException('Only a Studio Owner can invite Owner or Admin roles');
      }
    }

    const tenant = await this.prisma.tenant.findUnique({
      where: { id: inviter.tenantId },
    });
    if (!tenant || !tenant.isActive || tenant.deletedAt !== null) {
      throw new ForbiddenException('Studio is inactive or not found');
    }

    const existingUser = await this.prisma.user.findFirst({
      where: {
        tenantId: inviter.tenantId,
        email: { equals: normalizedEmail, mode: 'insensitive' },
      },
    });
    if (existingUser) {
      throw new ConflictException('A user with this email already belongs to your studio');
    }

    const currentUserCount = await this.prisma.user.count({
      where: { tenantId: inviter.tenantId },
    });
    if (currentUserCount >= tenant.maxUsers) {
      throw new ForbiddenException(
        `Studio user limit (${tenant.maxUsers}) reached for the ${tenant.subscriptionPlan} plan`,
      );
    }

    const jti = randomUUID();
    const payload: StaffInviteJwtPayload = {
      jti,
      purpose: STAFF_INVITE_PURPOSE,
      tenantId: inviter.tenantId,
      email: normalizedEmail,
      roles: assignedRoles,
      invitedBy: inviter.id,
    };

    const inviteToken = this.jwtService.sign(payload, { expiresIn: INVITE_TOKEN_TTL });
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const inviteUrl = `${this.frontendUrl.replace(/\/+$/, '')}/auth/accept-invite?token=${encodeURIComponent(inviteToken)}`;

    await this.auditService.logAction({
      userId: inviter.id,
      tenantId: inviter.tenantId,
      action: 'STAFF_INVITED',
      resourceId: jti,
      details: { email: normalizedEmail, roles: assignedRoles, expiresAt },
    });

    return {
      inviteId: jti,
      email: normalizedEmail,
      roles: assignedRoles,
      expiresAt,
      inviteToken,
      inviteUrl,
    };
  }

  async acceptInvite(
    dto: AcceptInviteDto,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<AuthResponse & { refresh_token: string }> {
    let payload: StaffInviteJwtPayload;
    try {
      payload = this.jwtService.verify<StaffInviteJwtPayload>(dto.inviteToken);
    } catch {
      throw new BadRequestException('Invitation link is invalid or has expired');
    }

    if (
      payload?.purpose !== STAFF_INVITE_PURPOSE ||
      !payload.tenantId ||
      !payload.email ||
      !Array.isArray(payload.roles)
    ) {
      throw new BadRequestException('Invitation token payload is invalid');
    }

    const safeRoles = payload.roles.filter((r) =>
      (TENANT_ASSIGNABLE_ROLES as readonly string[]).includes(r),
    );
    if (safeRoles.length === 0) {
      throw new ForbiddenException('Invitation contains invalid studio roles');
    }

    const passwordHash = await argon2.hash(dto.password);

    const newUser = await this.prisma.$transaction(async (tx) => {
      const tenant = await tx.tenant.findUnique({
        where: { id: payload.tenantId },
      });
      if (!tenant || !tenant.isActive || tenant.deletedAt !== null) {
        throw new ForbiddenException('The inviting studio is no longer active');
      }

      const existing = await tx.user.findFirst({
        where: {
          tenantId: payload.tenantId,
          email: { equals: payload.email, mode: 'insensitive' },
        },
      });
      if (existing) {
        throw new ConflictException('This invitation has already been accepted');
      }

      const activeCount = await tx.user.count({
        where: { tenantId: payload.tenantId },
      });
      if (activeCount >= tenant.maxUsers) {
        throw new ForbiddenException('Studio has reached its maximum user limit');
      }

      return tx.user.create({
        data: {
          email: payload.email.toLowerCase(),
          passwordHash,
          firstName: dto.firstName.trim(),
          lastName: dto.lastName.trim(),
          tenantId: payload.tenantId,
          roles: safeRoles as unknown as PrismaRole[],
        },
        include: { tenant: true },
      });
    });

    const authResult = await this.issueSessionTokens(newUser, ipAddress, userAgent);

    await this.auditService.logAction({
      userId: newUser.id,
      tenantId: newUser.tenantId,
      action: 'STAFF_INVITE_ACCEPTED',
      resourceId: payload.jti,
      details: { invitedBy: payload.invitedBy, roles: safeRoles },
      ipAddress,
      userAgent,
    });

    return authResult;
  }

  async getSessions(userId: string, currentSessionId?: string): Promise<SessionInfo[]> {
    const sessions = await this.prisma.session.findMany({
      where: {
        userId,
        expiresAt: { gt: new Date() },
      },
      orderBy: { lastActiveAt: 'desc' },
      select: {
        id: true,
        deviceInfo: true,
        ipAddress: true,
        lastActiveAt: true,
        expiresAt: true,
      },
    });

    return sessions.map((s) => ({
      id: s.id,
      deviceInfo: s.deviceInfo,
      ipAddress: s.ipAddress,
      lastActiveAt: s.lastActiveAt.toISOString(),
      expiresAt: s.expiresAt.toISOString(),
      isCurrent: Boolean(currentSessionId && s.id === currentSessionId),
    }));
  }

  async revokeSession(actor: AuthUser, sessionId: string) {
    const session = await this.prisma.session.findUnique({
      where: { id: sessionId },
      include: {
        user: { select: { id: true, tenantId: true } },
      },
    });

    if (!session) {
      throw new BadRequestException('Session not found');
    }

    const isOwnSession = session.userId === actor.id;
    const canRevokeTenantStaff =
      session.user.tenantId === actor.tenantId &&
      hasPermissions(actor.roles, [Permission.USERS_MANAGE]);

    if (!isOwnSession && !canRevokeTenantStaff && !actor.roles.includes(Role.SUPER_ADMIN)) {
      throw new ForbiddenException('You do not have permission to revoke this session');
    }

    await this.prisma.session.delete({
      where: { id: sessionId },
    });

    await this.auditService.logAction({
      userId: actor.id,
      tenantId: actor.tenantId,
      action: 'SESSION_REVOKED',
      resourceId: sessionId,
      details: { targetUserId: session.userId },
    });

    return { success: true, id: sessionId };
  }
}

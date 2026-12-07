import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import type { Request } from 'express';
import { AuthUser, Plan, Role } from '@lumi/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { ACCESS_TOKEN_COOKIE, STAFF_INVITE_PURPOSE } from '../auth.constants';

interface JwtPayload {
  sub: string;
  email: string;
  tenantId: string;
  tenantPlan?: Plan;
  roles?: Role[];
  sid?: string;
  purpose?: string;
}

function extractBearerOrCookie(req: Request): string | null {
  const bearer = ExtractJwt.fromAuthHeaderAsBearerToken()(req);
  if (bearer) {
    return bearer;
  }
  const cookies = (req as Request & { cookies?: Record<string, string | undefined> }).cookies;
  return cookies?.[ACCESS_TOKEN_COOKIE] ?? null;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: extractBearerOrCookie,
      ignoreExpiration: false,
      secretOrKey: configService.getOrThrow<string>('JWT_SECRET'),
    });
  }

  async validate(payload: JwtPayload): Promise<AuthUser> {
    if (!payload?.sub || payload.purpose === STAFF_INVITE_PURPOSE) {
      throw new UnauthorizedException('Invalid authentication token');
    }

    if (!payload.sid) {
      throw new UnauthorizedException('Session binding missing from token; please sign in again');
    }

    const session = await this.prisma.session.findUnique({
      where: { id: payload.sid },
      include: {
        user: {
          include: {
            tenant: true,
          },
        },
      },
    });

    if (!session || session.userId !== payload.sub || session.expiresAt <= new Date()) {
      throw new UnauthorizedException('Session has expired or been revoked');
    }

    const { user } = session;
    if (!user || user.deletedAt !== null) {
      throw new UnauthorizedException('User account is no longer active');
    }

    const isSuperAdmin = user.roles.includes(Role.SUPER_ADMIN);
    if (!user.tenant || user.tenant.deletedAt !== null || (!user.tenant.isActive && !isSuperAdmin)) {
      throw new UnauthorizedException('Studio account is suspended or inactive');
    }

    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      tenantId: user.tenantId,
      tenantPlan: user.tenant.subscriptionPlan as Plan,
      roles: user.roles as Role[],
      sid: session.id,
    };
  }
}

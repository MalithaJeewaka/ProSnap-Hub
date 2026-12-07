import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Ip,
  Param,
  ParseUUIDPipe,
  Post,
  Request,
  Res,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Throttle } from '@nestjs/throttler';
import type { Request as ExpressRequest, Response } from 'express';
import { AuthResponse, ClientPlatform, Permission, getPermissionsForRoles } from '@lumi/shared';
import { Public } from '../common/decorators/public.decorator';
import type { AuthenticatedRequest } from '../common/interfaces/authenticated-request.interface';
import {
  ACCESS_TOKEN_COOKIE,
  ACCESS_TOKEN_TTL_SECONDS,
  REFRESH_TOKEN_COOKIE,
  REFRESH_TOKEN_TTL_MS,
} from './auth.constants';
import { AuthService } from './auth.service';
import { AcceptInviteDto } from './dto/accept-invite.dto';
import { InviteStaffDto } from './dto/invite-staff.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { RegisterStudioDto } from './dto/register.dto';
import { RequirePermissions } from './guards/permissions.guard';

@Controller('auth')
export class AuthController {
  private readonly isProduction: boolean;

  constructor(
    private readonly authService: AuthService,
    configService: ConfigService,
  ) {
    this.isProduction = configService.get<string>('NODE_ENV') === 'production';
  }

  private formatDualModeAuthResponse(
    result: AuthResponse & { refresh_token: string },
    platformHeader: string | undefined,
    res: Response,
  ): AuthResponse {
    const normalizedPlatform = (platformHeader || ClientPlatform.WEB).toLowerCase();
    const isNativeClient =
      normalizedPlatform === ClientPlatform.MOBILE || normalizedPlatform === ClientPlatform.DESKTOP;

    if (!isNativeClient) {
      res.cookie(ACCESS_TOKEN_COOKIE, result.access_token, {
        httpOnly: true,
        secure: this.isProduction,
        sameSite: 'lax',
        maxAge: ACCESS_TOKEN_TTL_SECONDS * 1000,
        path: '/',
      });
      res.cookie(REFRESH_TOKEN_COOKIE, result.refresh_token, {
        httpOnly: true,
        secure: this.isProduction,
        sameSite: 'lax',
        maxAge: REFRESH_TOKEN_TTL_MS,
        path: '/',
      });

      // Omit refresh_token from browser JSON body so XSS cannot exfiltrate long-lived refresh credentials
      return {
        access_token: result.access_token,
        expires_in: result.expires_in,
        user: result.user,
      };
    }

    // Mobile & Desktop apps persist both tokens inside OS Keychain / Credential Vault
    return result;
  }

  private clearAuthCookies(res: Response): void {
    res.clearCookie(ACCESS_TOKEN_COOKIE, { path: '/' });
    res.clearCookie(REFRESH_TOKEN_COOKIE, { path: '/' });
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @Post('login')
  async login(
    @Body() loginDto: LoginDto,
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string | undefined,
    @Headers('x-client-platform') platform: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponse> {
    const result = await this.authService.login(loginDto, ip, userAgent);
    return this.formatDualModeAuthResponse(result, platform, res);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('register-studio')
  async registerStudio(
    @Body() registerDto: RegisterStudioDto,
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string | undefined,
    @Headers('x-client-platform') platform: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponse> {
    const result = await this.authService.registerStudio(registerDto, ip, userAgent);
    return this.formatDualModeAuthResponse(result, platform, res);
  }

  /**
   * Self-service Studio Onboarding alias (`/auth/register`).
   * Strictly creates a new isolated Tenant + OWNER; arbitrary `tenantId` is rejected by ValidationPipe.
   */
  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('register')
  async register(
    @Body() registerDto: RegisterStudioDto,
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string | undefined,
    @Headers('x-client-platform') platform: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponse> {
    const result = await this.authService.registerStudio(registerDto, ip, userAgent);
    return this.formatDualModeAuthResponse(result, platform, res);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('accept-invite')
  async acceptInvite(
    @Body() dto: AcceptInviteDto,
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string | undefined,
    @Headers('x-client-platform') platform: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponse> {
    const result = await this.authService.acceptInvite(dto, ip, userAgent);
    return this.formatDualModeAuthResponse(result, platform, res);
  }

  @RequirePermissions(Permission.USERS_MANAGE)
  @Post('invites')
  createInvite(@Request() req: AuthenticatedRequest, @Body() dto: InviteStaffDto) {
    return this.authService.createStaffInvite(req.user, dto);
  }

  @Public()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @Post('refresh')
  async refresh(
    @Body() body: RefreshTokenDto,
    @Request() req: ExpressRequest & { cookies?: Record<string, string | undefined> },
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string | undefined,
    @Headers('x-client-platform') platform: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponse> {
    const rawToken = body.refreshToken || req.cookies?.[REFRESH_TOKEN_COOKIE];
    try {
      const result = await this.authService.refreshSession(rawToken, ip, userAgent);
      return this.formatDualModeAuthResponse(result, platform, res);
    } catch (err) {
      this.clearAuthCookies(res);
      throw err;
    }
  }

  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('logout')
  async logout(
    @Body() body: RefreshTokenDto,
    @Request() req: ExpressRequest & {
      user?: { sid?: string };
      cookies?: Record<string, string | undefined>;
    },
    @Res({ passthrough: true }) res: Response,
  ) {
    const rawRefresh = body.refreshToken || req.cookies?.[REFRESH_TOKEN_COOKIE];
    this.clearAuthCookies(res);
    return this.authService.logout(req.user?.sid, rawRefresh);
  }

  @Get('me')
  getMe(@Request() req: AuthenticatedRequest) {
    return {
      user: req.user,
      permissions: Array.from(getPermissionsForRoles(req.user.roles)),
    };
  }

  @Get('sessions')
  getSessions(@Request() req: AuthenticatedRequest) {
    return this.authService.getSessions(req.user.id, req.user.sid);
  }

  @Delete('sessions/:id')
  revokeSession(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.authService.revokeSession(req.user, id);
  }
}

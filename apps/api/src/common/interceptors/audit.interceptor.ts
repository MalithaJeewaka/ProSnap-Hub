import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Logger,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type { AuthenticatedRequest } from '../interfaces/authenticated-request.interface';

const REDACTED_KEYS = new Set([
  'password',
  'adminpassword',
  'currentpassword',
  'newpassword',
  'passwordhash',
  'token',
  'refreshtoken',
  'refresh_token',
  'access_token',
  'invitetoken',
  'secret',
]);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

export function redactAuditPayload(value: unknown, depth = 0): unknown {
  if (depth > 6) return '[Truncated]';
  if (Array.isArray(value)) {
    return value.map((item) => redactAuditPayload(item, depth + 1));
  }
  if (!isPlainObject(value)) {
    return value;
  }
  const clean: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(value)) {
    if (REDACTED_KEYS.has(key.toLowerCase())) {
      clean[key] = '[REDACTED]';
    } else {
      clean[key] = redactAuditPayload(val, depth + 1);
    }
  }
  return clean;
}

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  private readonly logger = new Logger(AuditInterceptor.name);

  constructor(private readonly prisma: PrismaService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const { method, url, body, user, ip, headers } = req;
    const userAgentHeader = headers['user-agent'];
    const userAgent = Array.isArray(userAgentHeader) ? userAgentHeader[0] : userAgentHeader;

    if (!['POST', 'PATCH', 'PUT', 'DELETE'].includes(method)) {
      return next.handle();
    }

    // AuthService explicitly logs auth events
    if (url.includes('/auth/')) {
      return next.handle();
    }

    const sanitizedBody = redactAuditPayload(body ?? {}) as Prisma.InputJsonValue;

    return next.handle().pipe(
      tap({
        next: (data) => {
          const actor = req.user ?? user;
          if (!actor?.id || !actor?.tenantId) return;
          const resourceId =
            isPlainObject(data) && typeof data.id === 'string' ? data.id : null;

          void this.prisma.auditLog
            .create({
              data: {
                action: `${method} ${url}`,
                resourceId,
                details: sanitizedBody,
                status: 'SUCCESS',
                ipAddress: ip ?? null,
                userAgent: userAgent ?? null,
                userId: actor.id,
                tenantId: actor.tenantId,
              },
            })
            .catch((err: unknown) => {
              this.logger.error('Failed to create audit log', err instanceof Error ? err.stack : String(err));
            });
        },
        error: (err: unknown) => {
          const actor = req.user ?? user;
          if (!actor?.id || !actor?.tenantId) return;
          const errorMessage = err instanceof Error ? err.message : 'Request failed';

          void this.prisma.auditLog
            .create({
              data: {
                action: `${method} ${url}`,
                resourceId: null,
                details: {
                  payload: sanitizedBody,
                  error: errorMessage,
                } as Prisma.InputJsonValue,
                status: 'FAILURE',
                ipAddress: ip ?? null,
                userAgent: userAgent ?? null,
                userId: actor.id,
                tenantId: actor.tenantId,
              },
            })
            .catch((loggingErr: unknown) => {
              this.logger.error(
                'Failed to create error audit log',
                loggingErr instanceof Error ? loggingErr.stack : String(loggingErr),
              );
            });
        },
      }),
    );
  }
}

import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Logger,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  private readonly logger = new Logger(AuditInterceptor.name);

  constructor(private readonly prisma: PrismaService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const req = context.switchToHttp().getRequest();
    const { method, url, body, user, ip, headers } = req;
    const userAgent = headers['user-agent'];

    // Only log mutations
    if (!['POST', 'PATCH', 'PUT', 'DELETE'].includes(method)) {
      return next.handle();
    }

    return next.handle().pipe(
      tap({
        next: async (data) => {
          try {
            if (!user?.id || !user?.tenantId) return;

            // Sanitize Body (remove sensitive fields)
            const sanitizedBody = { ...body };
            if (sanitizedBody.password) sanitizedBody.password = '***';

            await this.prisma.auditLog.create({
              data: {
                action: `${method} ${url}`,
                resourceId: data?.id || null, // Try to capture ID from response
                details: sanitizedBody,
                status: 'SUCCESS',
                ipAddress: ip,
                userAgent: userAgent,
                userId: user.id,
                tenantId: user.tenantId,
              },
            });
          } catch (err) {
            this.logger.error('Failed to create audit log', err);
          }
        },
        error: async (err) => {
            // Optional: Log failures too
             try {
                if (!user?.id || !user?.tenantId) return;
    
                const sanitizedBody = { ...body };
                if (sanitizedBody.password) sanitizedBody.password = '***';
    
                await this.prisma.auditLog.create({
                  data: {
                    action: `${method} ${url}`,
                    resourceId: null,
                    details: { ...sanitizedBody, error: err.message },
                    status: 'FAILURE',
                    ipAddress: ip,
                    userAgent: userAgent,
                    userId: user.id,
                    tenantId: user.tenantId,
                  },
                });
              } catch (loggingErr) {
                this.logger.error('Failed to create error audit log', loggingErr);
              }
        }
      }),
    );
  }
}

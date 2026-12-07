import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { Role } from '@lumi/shared';
import { TenantContextService } from './tenant-context.service';
import type { AuthenticatedRequest } from '../interfaces/authenticated-request.interface';

@Injectable()
export class TenantContextInterceptor implements NestInterceptor {
  constructor(private readonly tenantContext: TenantContextService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const user = req.user;

    if (!user) {
      return next.handle();
    }

    return new Observable((subscriber) => {
      this.tenantContext.run(
        {
          userId: user.id,
          tenantId: user.tenantId,
          roles: user.roles,
          isSuperAdmin: user.roles.includes(Role.SUPER_ADMIN),
        },
        () => {
          const sub = next.handle().subscribe(subscriber);
          return () => sub.unsubscribe();
        },
      );
    });
  }
}

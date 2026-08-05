import { Injectable, CanActivate, ExecutionContext, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Permission, ROLE_PERMISSIONS } from '../permissions';
import { Role } from '@prisma/client';

export const PERMISSIONS_KEY = 'permissions';
export const RequirePermissions = (...permissions: Permission[]) => SetMetadata(PERMISSIONS_KEY, permissions);

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredPermissions = this.reflector.getAllAndOverride<Permission[]>(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredPermissions) {
      return true; // No permissions required
    }

    const { user } = context.switchToHttp().getRequest();
    if (!user || !user.roles) {
      return false;
    }

    // Check if user has ALL required permissions
    // We check against ALL their roles. If ANY of their roles grants the permission, they have it.
    
    // 1. Flatten all permissions user has from all their roles
    const userPermissions = new Set<Permission>();
    for (const role of user.roles as Role[]) {
        const perms = ROLE_PERMISSIONS[role] || [];
        perms.forEach(p => userPermissions.add(p));
    }

    // 2. Check if they have the required ones
    return requiredPermissions.every((permission) => userPermissions.has(permission));
  }
}

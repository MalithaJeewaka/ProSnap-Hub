import { AsyncLocalStorage } from 'node:async_hooks';
import { Injectable } from '@nestjs/common';
import { Role } from '@lumi/shared';

export interface TenantContextStore {
  userId?: string;
  tenantId?: string;
  roles?: Role[];
  isSuperAdmin?: boolean;
}

@Injectable()
export class TenantContextService {
  private static readonly storage = new AsyncLocalStorage<TenantContextStore>();

  run<T>(store: TenantContextStore, callback: () => T): T {
    return TenantContextService.storage.run(store, callback);
  }

  getStore(): TenantContextStore | undefined {
    return TenantContextService.storage.getStore();
  }

  getTenantId(): string | undefined {
    return TenantContextService.storage.getStore()?.tenantId;
  }

  getUserId(): string | undefined {
    return TenantContextService.storage.getStore()?.userId;
  }

  isSuperAdmin(): boolean {
    return Boolean(TenantContextService.storage.getStore()?.isSuperAdmin);
  }
}

import { BadRequestException, ConflictException } from '@nestjs/common';
import { buildPaginationMeta, DEFAULT_PAGE_LIMIT, MAX_PAGE_LIMIT, PaginatedResponse } from '@lumi/shared';

export const UNPAGINATED_SAFETY_CAP = 100;

export interface ListQueryOptions {
  page?: number;
  limit?: number;
  search?: string;
}

export function resolvePaginationParams(query?: ListQueryOptions): {
  isPaginated: boolean;
  page: number;
  limit: number;
  skip: number;
  take: number;
  search?: string;
} {
  const isPaginated = query?.page !== undefined && query?.page !== null;
  const page = isPaginated ? Math.max(1, Number(query?.page) || 1) : 1;
  const requestedLimit = Number(query?.limit) || (isPaginated ? DEFAULT_PAGE_LIMIT : UNPAGINATED_SAFETY_CAP);
  const limit = Math.min(Math.max(1, requestedLimit), isPaginated ? MAX_PAGE_LIMIT : UNPAGINATED_SAFETY_CAP);
  const skip = isPaginated ? (page - 1) * limit : 0;
  const search = query?.search?.trim() || undefined;

  return {
    isPaginated,
    page,
    limit,
    skip,
    take: limit,
    search,
  };
}

export function formatMaybePaginated<T>(
  items: T[],
  total: number,
  params: { isPaginated: boolean; page: number; limit: number },
): T[] | PaginatedResponse<T> {
  if (!params.isPaginated) {
    return items;
  }
  const lastItem = items.length > 0 ? (items[items.length - 1] as { id?: string }) : undefined;
  const meta = buildPaginationMeta(total, params.page, params.limit, lastItem?.id ?? null);
  return { data: items, meta };
}

export function assertOptimisticVersion(
  currentVersion: number,
  expectedVersion?: number,
  entityName = 'Record',
): void {
  if (expectedVersion === undefined || expectedVersion === null) {
    return;
  }
  if (!Number.isInteger(expectedVersion) || expectedVersion < 1) {
    throw new BadRequestException('Invalid version number');
  }
  if (currentVersion !== expectedVersion) {
    throw new ConflictException(
      `${entityName} was modified by another user (expected version ${expectedVersion}, current version ${currentVersion}). Please refresh and try again.`,
    );
  }
}

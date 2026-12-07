import { Transform } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { MAX_PAGE_LIMIT } from '@lumi/shared';

const emptyToUndefined = ({ value }: { value: unknown }) =>
  value === '' || value === undefined ? undefined : value;

/**
 * Shared list query: pagination + search + the common optional list filters.
 * Filters are declared here so the global ValidationPipe (forbidNonWhitelisted)
 * accepts them alongside pagination params.
 */
export class PaginationQueryDto {
  @Transform(({ value }) => (value === '' || value === undefined ? undefined : Number(value)))
  @IsOptional()
  @IsInt()
  @Min(1)
  page?: number;

  @Transform(({ value }) => (value === '' || value === undefined ? undefined : Number(value)))
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_PAGE_LIMIT)
  limit?: number;

  @Transform(emptyToUndefined)
  @IsOptional()
  @IsString()
  @MaxLength(200)
  search?: string;

  @Transform(emptyToUndefined)
  @IsOptional()
  @IsUUID()
  projectId?: string;

  @Transform(emptyToUndefined)
  @IsOptional()
  @IsUUID()
  shootId?: string;

  @Transform(emptyToUndefined)
  @IsOptional()
  @IsString()
  @MaxLength(64)
  assigneeId?: string;

  @Transform(emptyToUndefined)
  @IsOptional()
  @IsString()
  @MaxLength(32)
  status?: string;

  @Transform(emptyToUndefined)
  @IsOptional()
  @IsIn(['upcoming', 'all'])
  scope?: 'upcoming' | 'all';
}

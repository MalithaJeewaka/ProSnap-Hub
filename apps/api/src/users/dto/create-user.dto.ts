import {
  ArrayMinSize,
  IsArray,
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { TENANT_ASSIGNABLE_ROLES, TenantAssignableRole } from '@lumi/shared';

export class CreateUserDto {
  @IsEmail()
  email: string;

  @IsNotEmpty()
  @IsString()
  @MinLength(8, { message: 'Password must be at least 8 characters long' })
  @MaxLength(128)
  password: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  firstName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  lastName?: string;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @IsIn(TENANT_ASSIGNABLE_ROLES, {
    each: true,
    message: 'Role assignment is restricted to valid studio roles (SUPER_ADMIN is forbidden)',
  })
  roles?: TenantAssignableRole[];
}

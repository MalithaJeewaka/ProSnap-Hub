import {
  ArrayMinSize,
  IsArray,
  IsEmail,
  IsIn,
  IsOptional,
} from 'class-validator';
import { TENANT_ASSIGNABLE_ROLES, TenantAssignableRole } from '@lumi/shared';

export class InviteStaffDto {
  @IsEmail()
  email: string;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @IsIn(TENANT_ASSIGNABLE_ROLES, {
    each: true,
    message: 'Invalid or forbidden role assignment',
  })
  roles?: TenantAssignableRole[];
}

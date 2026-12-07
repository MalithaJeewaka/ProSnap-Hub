import type { Request } from 'express';
import type { AuthUser } from '@lumi/shared';

export interface AuthenticatedRequest extends Request {
  user: AuthUser;
}

import { Injectable, CanActivate, ExecutionContext, SetMetadata, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PlanFeature, PLAN_FEATURES } from '../plans';
import { Plan } from '@prisma/client';

export const PLAN_FEATURE_KEY = 'plan_feature';
export const RequirePlanFeature = (feature: PlanFeature) => SetMetadata(PLAN_FEATURE_KEY, feature);

@Injectable()
export class PlanGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredFeature = this.reflector.getAllAndOverride<PlanFeature>(PLAN_FEATURE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredFeature) {
      return true;
    }

    const { user } = context.switchToHttp().getRequest();
    // Assumption: User object includes 'tenant' with subscriptionPlan
    // If not, we might need to fetch it or ensure AuthService puts it in JWT/Req
    
    // For now, let's assume req.user.tenantPlan (we need to inject this in Auth Strategy)
    const tenantPlan = user.tenant?.subscriptionPlan || 'BASIC'; // Default to Basic if missing

    if (!this.hasFeature(tenantPlan, requiredFeature)) {
      throw new ForbiddenException(`Your plan (${tenantPlan}) does not support this feature: ${requiredFeature}`);
    }

    return true;
  }

  private hasFeature(plan: Plan, feature: PlanFeature): boolean {
    const features = PLAN_FEATURES[plan] || [];
    return features.includes(feature);
  }
}

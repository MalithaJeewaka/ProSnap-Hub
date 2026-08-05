import { Plan } from '@prisma/client';

export enum PlanFeature {
  // Platforms
  WEB_ACCESS = 'WEB_ACCESS',
  DESKTOP_AGENT = 'DESKTOP_AGENT', // Only for Enterprise
  
  // Storage
  ADVANCED_WORKFLOWS = 'ADVANCED_WORKFLOWS', // Pro+
  RAW_FILE_SUPPORT = 'RAW_FILE_SUPPORT', // Pro+

  // Team
  UNLIMITED_USERS = 'UNLIMITED_USERS', // Enterprise
}

export const PLAN_FEATURES: Record<Plan, PlanFeature[]> = {
  BASIC: [
    PlanFeature.WEB_ACCESS,
  ],
  PROFESSIONAL: [
    PlanFeature.WEB_ACCESS,
    PlanFeature.ADVANCED_WORKFLOWS,
    PlanFeature.RAW_FILE_SUPPORT,
  ],
  ENTERPRISE: [
    PlanFeature.WEB_ACCESS,
    PlanFeature.ADVANCED_WORKFLOWS,
    PlanFeature.RAW_FILE_SUPPORT,
    PlanFeature.DESKTOP_AGENT,
    PlanFeature.UNLIMITED_USERS,
  ]
};

export const PLAN_LIMITS: Record<Plan, { maxUsers: number; storage: string }> = {
  BASIC: { maxUsers: 5, storage: '100GB' },
  PROFESSIONAL: { maxUsers: 20, storage: '1TB' },
  ENTERPRISE: { maxUsers: 999999, storage: 'Unlimited' },
};

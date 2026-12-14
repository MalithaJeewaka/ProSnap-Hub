import { Plan, Role } from './enums';

export enum Permission {
  // Platform Administration
  TENANTS_MANAGE = 'TENANTS_MANAGE',

  // Projects
  PROJECTS_VIEW = 'PROJECTS_VIEW',
  PROJECTS_CREATE = 'PROJECTS_CREATE',
  PROJECTS_EDIT = 'PROJECTS_EDIT',
  PROJECTS_DELETE = 'PROJECTS_DELETE',

  // Shoots & Checklists
  SHOOTS_VIEW = 'SHOOTS_VIEW',
  SHOOTS_MANAGE = 'SHOOTS_MANAGE',
  CHECKLISTS_VIEW = 'CHECKLISTS_VIEW',
  CHECKLISTS_MANAGE = 'CHECKLISTS_MANAGE',

  // Equipment, Categories, Kits & Maintenance
  EQUIPMENT_VIEW = 'EQUIPMENT_VIEW',
  EQUIPMENT_MANAGE = 'EQUIPMENT_MANAGE',
  EQUIPMENT_CHECKOUT = 'EQUIPMENT_CHECKOUT',

  // Media / Photos
  PHOTOS_VIEW = 'PHOTOS_VIEW',
  PHOTOS_UPLOAD = 'PHOTOS_UPLOAD',
  PHOTOS_EDIT = 'PHOTOS_EDIT',
  PHOTOS_DELETE = 'PHOTOS_DELETE',

  // Tasks & Comments
  TASKS_VIEW = 'TASKS_VIEW',
  TASKS_MANAGE = 'TASKS_MANAGE',
  COMMENTS_VIEW = 'COMMENTS_VIEW',
  COMMENTS_CREATE = 'COMMENTS_CREATE',
  COMMENTS_MODERATE = 'COMMENTS_MODERATE',

  // Finance (Invoices, Payments, Expenses, Profitability)
  FINANCE_VIEW = 'FINANCE_VIEW',
  FINANCE_MANAGE = 'FINANCE_MANAGE',

  // Team / Staff Directory
  USERS_VIEW = 'USERS_VIEW',
  USERS_MANAGE = 'USERS_MANAGE',

  // Clients CRM
  CLIENTS_VIEW = 'CLIENTS_VIEW',
  CLIENTS_MANAGE = 'CLIENTS_MANAGE',

  // Studio Settings, Bank Details & Security Audit
  SETTINGS_MANAGE = 'SETTINGS_MANAGE',
  BANK_SETTINGS_MANAGE = 'BANK_SETTINGS_MANAGE',
  AUDIT_VIEW = 'AUDIT_VIEW',

  // Proposals & Post-Production Deliverables
  PROPOSALS_VIEW = 'PROPOSALS_VIEW',
  PROPOSALS_MANAGE = 'PROPOSALS_MANAGE',
  DELIVERABLES_VIEW = 'DELIVERABLES_VIEW',
  DELIVERABLES_MANAGE = 'DELIVERABLES_MANAGE',
}

const ALL_TENANT_PERMISSIONS = Object.values(Permission).filter(
  (p) => p !== Permission.TENANTS_MANAGE,
);

const ADMIN_RESTRICTED_PERMISSIONS = new Set<Permission>([
  Permission.TENANTS_MANAGE,
  Permission.BANK_SETTINGS_MANAGE,
  Permission.AUDIT_VIEW,
  Permission.PROJECTS_DELETE,
]);

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  SUPER_ADMIN: Object.values(Permission),

  OWNER: ALL_TENANT_PERMISSIONS,

  ADMIN: Object.values(Permission).filter((p) => !ADMIN_RESTRICTED_PERMISSIONS.has(p)),

  MANAGER: [
    Permission.PROJECTS_VIEW,
    Permission.PROJECTS_CREATE,
    Permission.PROJECTS_EDIT,
    Permission.SHOOTS_VIEW,
    Permission.SHOOTS_MANAGE,
    Permission.CHECKLISTS_VIEW,
    Permission.CHECKLISTS_MANAGE,
    Permission.EQUIPMENT_VIEW,
    Permission.EQUIPMENT_MANAGE,
    Permission.EQUIPMENT_CHECKOUT,
    Permission.PHOTOS_VIEW,
    Permission.PHOTOS_UPLOAD,
    Permission.PHOTOS_EDIT,
    Permission.TASKS_VIEW,
    Permission.TASKS_MANAGE,
    Permission.COMMENTS_VIEW,
    Permission.COMMENTS_CREATE,
    Permission.COMMENTS_MODERATE,
    Permission.USERS_VIEW,
    Permission.CLIENTS_VIEW,
    Permission.CLIENTS_MANAGE,
    Permission.PROPOSALS_VIEW,
    Permission.PROPOSALS_MANAGE,
    Permission.DELIVERABLES_VIEW,
    Permission.DELIVERABLES_MANAGE,
  ],

  PHOTOGRAPHER: [
    Permission.PROJECTS_VIEW,
    Permission.SHOOTS_VIEW,
    Permission.CHECKLISTS_VIEW,
    Permission.CHECKLISTS_MANAGE,
    Permission.EQUIPMENT_VIEW,
    Permission.EQUIPMENT_CHECKOUT,
    Permission.PHOTOS_VIEW,
    Permission.PHOTOS_UPLOAD,
    Permission.TASKS_VIEW,
    Permission.TASKS_MANAGE,
    Permission.COMMENTS_VIEW,
    Permission.COMMENTS_CREATE,
    Permission.USERS_VIEW,
  ],

  CAMERAMAN: [
    Permission.PROJECTS_VIEW,
    Permission.SHOOTS_VIEW,
    Permission.CHECKLISTS_VIEW,
    Permission.CHECKLISTS_MANAGE,
    Permission.EQUIPMENT_VIEW,
    Permission.EQUIPMENT_CHECKOUT,
    Permission.PHOTOS_VIEW,
    Permission.PHOTOS_UPLOAD,
    Permission.TASKS_VIEW,
    Permission.TASKS_MANAGE,
    Permission.COMMENTS_VIEW,
    Permission.COMMENTS_CREATE,
    Permission.USERS_VIEW,
  ],

  EDITOR: [
    Permission.PROJECTS_VIEW,
    Permission.SHOOTS_VIEW,
    Permission.CHECKLISTS_VIEW,
    Permission.PHOTOS_VIEW,
    Permission.PHOTOS_UPLOAD,
    Permission.PHOTOS_EDIT,
    Permission.DELIVERABLES_VIEW,
    Permission.DELIVERABLES_MANAGE,
    Permission.TASKS_VIEW,
    Permission.TASKS_MANAGE,
    Permission.COMMENTS_VIEW,
    Permission.COMMENTS_CREATE,
    Permission.USERS_VIEW,
  ],

  ACCOUNTANT: [
    Permission.FINANCE_VIEW,
    Permission.FINANCE_MANAGE,
    Permission.PROJECTS_VIEW,
    Permission.CLIENTS_VIEW,
    Permission.PROPOSALS_VIEW,
  ],

  FREELANCER: [
    Permission.PROJECTS_VIEW,
    Permission.SHOOTS_VIEW,
    Permission.CHECKLISTS_VIEW,
    Permission.CHECKLISTS_MANAGE,
    Permission.EQUIPMENT_VIEW,
    Permission.EQUIPMENT_CHECKOUT,
    Permission.DELIVERABLES_VIEW,
    Permission.DELIVERABLES_MANAGE,
    Permission.PHOTOS_VIEW,
    Permission.PHOTOS_UPLOAD,
    Permission.TASKS_VIEW,
    Permission.COMMENTS_VIEW,
    Permission.COMMENTS_CREATE,
  ],

  MEMBER: [
    Permission.PROJECTS_VIEW,
    Permission.SHOOTS_VIEW,
    Permission.CHECKLISTS_VIEW,
    Permission.EQUIPMENT_VIEW,
    Permission.TASKS_VIEW,
    Permission.COMMENTS_VIEW,
    Permission.COMMENTS_CREATE,
    Permission.USERS_VIEW,
  ],

  CLIENT: [
    Permission.PROJECTS_VIEW,
    Permission.PHOTOS_VIEW,
  ],
};

export function getPermissionsForRoles(roles: readonly (Role | string)[]): Set<Permission> {
  const granted = new Set<Permission>();
  for (const role of roles) {
    const perms = ROLE_PERMISSIONS[role as Role];
    if (perms) {
      for (const perm of perms) {
        granted.add(perm);
      }
    }
  }
  return granted;
}

export function hasPermissions(
  roles: readonly (Role | string)[] | undefined | null,
  required: readonly Permission[],
): boolean {
  if (!roles || roles.length === 0) return false;
  const granted = getPermissionsForRoles(roles);
  return required.every((perm) => granted.has(perm));
}

export const STUDIO_WIDE_ROLES: Role[] = [
  Role.SUPER_ADMIN,
  Role.OWNER,
  Role.ADMIN,
  Role.MANAGER,
  Role.PHOTOGRAPHER,
  Role.CAMERAMAN,
  Role.EDITOR,
  Role.ACCOUNTANT,
];

export function isAssignedOnlyUser(
  roles?: readonly (Role | string)[] | null,
): boolean {
  if (!roles || roles.length === 0) return true;
  return !roles.some((r) => STUDIO_WIDE_ROLES.includes(r as Role));
}

export function hasAnyPermission(
  roles: readonly (Role | string)[] | undefined | null,
  candidates: readonly Permission[],
): boolean {
  if (!roles || roles.length === 0) return false;
  const granted = getPermissionsForRoles(roles);
  return candidates.some((perm) => granted.has(perm));
}

export enum PlanFeature {
  WEB_ACCESS = 'WEB_ACCESS',
  MOBILE_APP = 'MOBILE_APP',
  DESKTOP_AGENT = 'DESKTOP_AGENT',
  ADVANCED_WORKFLOWS = 'ADVANCED_WORKFLOWS',
  RAW_FILE_SUPPORT = 'RAW_FILE_SUPPORT',
  UNLIMITED_USERS = 'UNLIMITED_USERS',
}

export const PLAN_FEATURES: Record<Plan, PlanFeature[]> = {
  BASIC: [PlanFeature.WEB_ACCESS, PlanFeature.MOBILE_APP],
  PROFESSIONAL: [
    PlanFeature.WEB_ACCESS,
    PlanFeature.MOBILE_APP,
    PlanFeature.ADVANCED_WORKFLOWS,
    PlanFeature.RAW_FILE_SUPPORT,
  ],
  ENTERPRISE: [
    PlanFeature.WEB_ACCESS,
    PlanFeature.MOBILE_APP,
    PlanFeature.DESKTOP_AGENT,
    PlanFeature.ADVANCED_WORKFLOWS,
    PlanFeature.RAW_FILE_SUPPORT,
    PlanFeature.UNLIMITED_USERS,
  ],
};

export const PLAN_LIMITS: Record<Plan, { maxUsers: number; storage: string }> = {
  BASIC: { maxUsers: 5, storage: '100GB' },
  PROFESSIONAL: { maxUsers: 20, storage: '1TB' },
  ENTERPRISE: { maxUsers: 999999, storage: 'Unlimited' },
};

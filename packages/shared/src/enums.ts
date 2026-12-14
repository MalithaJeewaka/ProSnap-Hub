export const Plan = {
  BASIC: 'BASIC',
  PROFESSIONAL: 'PROFESSIONAL',
  ENTERPRISE: 'ENTERPRISE',
} as const;
export type Plan = (typeof Plan)[keyof typeof Plan];

export const Role = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  OWNER: 'OWNER',
  ADMIN: 'ADMIN',
  MANAGER: 'MANAGER',
  PHOTOGRAPHER: 'PHOTOGRAPHER',
  EDITOR: 'EDITOR',
  CAMERAMAN: 'CAMERAMAN',
  ACCOUNTANT: 'ACCOUNTANT',
  MEMBER: 'MEMBER',
  CLIENT: 'CLIENT',
  FREELANCER: 'FREELANCER',
} as const;
export type Role = (typeof Role)[keyof typeof Role];

/**
 * Roles that a Tenant Owner/Admin is allowed to assign within their studio.
 * Explicitly excludes SUPER_ADMIN (platform), CLIENT (portals/proposals), and legacy MEMBER.
 */
export const TENANT_ASSIGNABLE_ROLES = [
  Role.OWNER,
  Role.ADMIN,
  Role.MANAGER,
  Role.PHOTOGRAPHER,
  Role.CAMERAMAN,
  Role.EDITOR,
  Role.ACCOUNTANT,
  Role.FREELANCER,
] as const;
export type TenantAssignableRole = (typeof TENANT_ASSIGNABLE_ROLES)[number];

export interface RoleMetadata {
  label: string;
  summary: string;
  confidentialityNote: string;
}

export const ROLE_METADATA: Record<Role, RoleMetadata> = {
  [Role.SUPER_ADMIN]: {
    label: 'Super Admin',
    summary: 'Platform-wide administrator across all studios.',
    confidentialityNote: 'Full platform access.',
  },
  [Role.OWNER]: {
    label: 'Owner',
    summary: 'Full studio control including bank details, billing, team, and security audit logs.',
    confidentialityNote: 'Unrestricted studio access.',
  },
  [Role.ADMIN]: {
    label: 'Admin',
    summary: 'Runs studio operations, staff invites, settings, and finance.',
    confidentialityNote: 'Cannot edit bank details, view audit logs, delete projects, or manage Owners/Admins.',
  },
  [Role.MANAGER]: {
    label: 'Studio Manager',
    summary: 'Manages clients, proposals, projects, shoots, equipment, and post-production.',
    confidentialityNote: 'Cannot see invoices, revenue, expenses, profitability, settings, or audit logs.',
  },
  [Role.PHOTOGRAPHER]: {
    label: 'Photographer',
    summary: 'Views studio projects/shoots, checks out gear, manages checklists, and uploads photos.',
    confidentialityNote: 'Cannot see invoices, proposals, client phone/email, or studio settings.',
  },
  [Role.CAMERAMAN]: {
    label: 'Cameraman',
    summary: 'Views studio projects/shoots, checks out gear, manages checklists, and uploads media.',
    confidentialityNote: 'Cannot see invoices, proposals, client phone/email, or studio settings.',
  },
  [Role.EDITOR]: {
    label: 'Editor',
    summary: 'Manages post-production deliverables, photo edits, and album delivery.',
    confidentialityNote: 'Cannot see invoices, proposal prices, equipment, or client phone numbers.',
  },
  [Role.ACCOUNTANT]: {
    label: 'Accountant',
    summary: 'Manages invoices, payments, expenses, crew payouts, and financial reconciliation.',
    confidentialityNote: 'Read-only on clients/proposals/projects; cannot access shoots, gear, or editing.',
  },
  [Role.FREELANCER]: {
    label: 'Freelancer',
    summary: 'Works strictly on shoots, edits, and tasks explicitly assigned to them.',
    confidentialityNote: 'Zero access to unassigned shoots/projects, studio gear inventory, or client contacts.',
  },
  [Role.MEMBER]: {
    label: 'Member (Legacy)',
    summary: 'Legacy read-only team member role.',
    confidentialityNote: 'Cannot see finance, proposals, clients, or settings.',
  },
  [Role.CLIENT]: {
    label: 'Client (Legacy)',
    summary: 'Legacy client role (clients now use passwordless Magic-Link Portals).',
    confidentialityNote: 'Strictly limited to own project view.',
  },
};

export const EXECUTIVE_ROLES = [Role.OWNER, Role.ADMIN] as const;
export type ExecutiveRole = (typeof EXECUTIVE_ROLES)[number];

export function isExecutiveRole(role: string): boolean {
  return (EXECUTIVE_ROLES as readonly string[]).includes(role);
}

export const ClientType = {
  WEDDING: 'WEDDING',
  CORPORATE: 'CORPORATE',
  PORTRAIT: 'PORTRAIT',
  COMMERCIAL: 'COMMERCIAL',
  OTHER: 'OTHER',
} as const;
export type ClientType = (typeof ClientType)[keyof typeof ClientType];

export const ClientStatus = {
  LEAD: 'LEAD',
  ACTIVE: 'ACTIVE',
  COMPLETED: 'COMPLETED',
  ARCHIVED: 'ARCHIVED',
} as const;
export type ClientStatus = (typeof ClientStatus)[keyof typeof ClientStatus];

export const NoteType = {
  NOTE: 'NOTE',
  CALL: 'CALL',
  MEETING: 'MEETING',
  EMAIL: 'EMAIL',
} as const;
export type NoteType = (typeof NoteType)[keyof typeof NoteType];

export const ProjectStatus = {
  INQUIRY: 'INQUIRY',
  CONFIRMED: 'CONFIRMED',
  IN_PROGRESS: 'IN_PROGRESS',
  EDITING: 'EDITING',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
} as const;
export type ProjectStatus = (typeof ProjectStatus)[keyof typeof ProjectStatus];

export const ShootStatus = {
  SCHEDULED: 'SCHEDULED',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
} as const;
export type ShootStatus = (typeof ShootStatus)[keyof typeof ShootStatus];

export const EquipmentStatus = {
  AVAILABLE: 'AVAILABLE',
  IN_USE: 'IN_USE',
  MAINTENANCE: 'MAINTENANCE',
  RETIRED: 'RETIRED',
  LOST: 'LOST',
} as const;
export type EquipmentStatus = (typeof EquipmentStatus)[keyof typeof EquipmentStatus];

export const MaintenanceType = {
  DAMAGE: 'DAMAGE',
  ROUTINE: 'ROUTINE',
  REPAIR: 'REPAIR',
} as const;
export type MaintenanceType = (typeof MaintenanceType)[keyof typeof MaintenanceType];

export const MaintenanceStatus = {
  OPEN: 'OPEN',
  IN_PROGRESS: 'IN_PROGRESS',
  RESOLVED: 'RESOLVED',
} as const;
export type MaintenanceStatus = (typeof MaintenanceStatus)[keyof typeof MaintenanceStatus];

export const TaskStatus = {
  TODO: 'TODO',
  IN_PROGRESS: 'IN_PROGRESS',
  REVIEW: 'REVIEW',
  DONE: 'DONE',
} as const;
export type TaskStatus = (typeof TaskStatus)[keyof typeof TaskStatus];

export const TaskPriority = {
  LOW: 'LOW',
  MEDIUM: 'MEDIUM',
  HIGH: 'HIGH',
} as const;
export type TaskPriority = (typeof TaskPriority)[keyof typeof TaskPriority];

export const InvoiceStatus = {
  DRAFT: 'DRAFT',
  SENT: 'SENT',
  PARTIAL: 'PARTIAL',
  PAID: 'PAID',
  VOID: 'VOID',
  OVERDUE: 'OVERDUE',
} as const;
export type InvoiceStatus = (typeof InvoiceStatus)[keyof typeof InvoiceStatus];

export const PaymentMethod = {
  CASH: 'CASH',
  CARD: 'CARD',
  TRANSFER: 'TRANSFER',
  STRIPE: 'STRIPE',
  CHECK: 'CHECK',
  OTHER: 'OTHER',
} as const;
export type PaymentMethod = (typeof PaymentMethod)[keyof typeof PaymentMethod];

export const ExpenseCategory = {
  TRAVEL: 'TRAVEL',
  EQUIPMENT: 'EQUIPMENT',
  SOFTWARE: 'SOFTWARE',
  SALARY: 'SALARY',
  STUDIO_RENT: 'STUDIO_RENT',
  MARKETING: 'MARKETING',
  SUBCONTRACTOR: 'SUBCONTRACTOR',
  OTHER: 'OTHER',
} as const;
export type ExpenseCategory = (typeof ExpenseCategory)[keyof typeof ExpenseCategory];

export const ExpenseStatus = {
  PENDING: 'PENDING',
  PAID: 'PAID',
} as const;
export type ExpenseStatus = (typeof ExpenseStatus)[keyof typeof ExpenseStatus];

export const NotificationType = {
  COMMENT: 'COMMENT',
  ASSIGNMENT: 'ASSIGNMENT',
  MENTION: 'MENTION',
  SYSTEM: 'SYSTEM',
  INVOICE: 'INVOICE',
  EQUIPMENT: 'EQUIPMENT',
} as const;
export type NotificationType = (typeof NotificationType)[keyof typeof NotificationType];

export const ClientPlatform = {
  WEB: 'web',
  MOBILE: 'mobile',
  DESKTOP: 'desktop',
} as const;
export type ClientPlatform = (typeof ClientPlatform)[keyof typeof ClientPlatform];

export const DeliverableType = {
  PHOTO_GALLERY: 'PHOTO_GALLERY',
  HIGHLIGHT_VIDEO: 'HIGHLIGHT_VIDEO',
  FULL_FILM: 'FULL_FILM',
  WEDDING_ALBUM: 'WEDDING_ALBUM',
  PRINTS: 'PRINTS',
  RAW_BACKUP: 'RAW_BACKUP',
  OTHER: 'OTHER',
} as const;
export type DeliverableType = (typeof DeliverableType)[keyof typeof DeliverableType];

export const DeliverableStage = {
  RAW_BACKUP: 'RAW_BACKUP',
  CULLING: 'CULLING',
  EDITING: 'EDITING',
  CLIENT_PROOFING: 'CLIENT_PROOFING',
  ALBUM_PRINTING: 'ALBUM_PRINTING',
  DELIVERED: 'DELIVERED',
} as const;
export type DeliverableStage = (typeof DeliverableStage)[keyof typeof DeliverableStage];

export const DELIVERABLE_STAGES: readonly { value: DeliverableStage; label: string }[] = [
  { value: DeliverableStage.RAW_BACKUP, label: 'RAW Backup' },
  { value: DeliverableStage.CULLING, label: 'Culling' },
  { value: DeliverableStage.EDITING, label: 'Editing' },
  { value: DeliverableStage.CLIENT_PROOFING, label: 'Client Proofing' },
  { value: DeliverableStage.ALBUM_PRINTING, label: 'Album & Print' },
  { value: DeliverableStage.DELIVERED, label: 'Delivered' },
] as const;

export const ProposalStatus = {
  DRAFT: 'DRAFT',
  SENT: 'SENT',
  ACCEPTED: 'ACCEPTED',
  DECLINED: 'DECLINED',
  EXPIRED: 'EXPIRED',
} as const;
export type ProposalStatus = (typeof ProposalStatus)[keyof typeof ProposalStatus];

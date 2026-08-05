import { Role } from '@prisma/client';

export enum Permission {
  // Projects
  PROJECTS_VIEW = 'PROJECTS_VIEW',
  PROJECTS_CREATE = 'PROJECTS_CREATE',
  PROJECTS_EDIT = 'PROJECTS_EDIT',
  PROJECTS_DELETE = 'PROJECTS_DELETE',

  // Photos
  PHOTOS_VIEW = 'PHOTOS_VIEW',
  PHOTOS_UPLOAD = 'PHOTOS_UPLOAD',
  PHOTOS_EDIT = 'PHOTOS_EDIT', // e.g. Retouching
  PHOTOS_DELETE = 'PHOTOS_DELETE',

  // Finance
  FINANCE_VIEW = 'FINANCE_VIEW',
  FINANCE_MANAGE = 'FINANCE_MANAGE', // Invoices, Payments

  // Team / Users
  USERS_VIEW = 'USERS_VIEW',
  USERS_MANAGE = 'USERS_MANAGE', // Invite, Delete

  // Clients
  CLIENTS_VIEW = 'CLIENTS_VIEW',
  CLIENTS_MANAGE = 'CLIENTS_MANAGE',

  // System
  SETTINGS_MANAGE = 'SETTINGS_MANAGE',
}

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  SUPER_ADMIN: Object.values(Permission).filter(p => p !== Permission.CLIENTS_MANAGE), // God mode but no client management
  OWNER: Object.values(Permission), // Full access to tenant
  ADMIN: Object.values(Permission), // Almost full access (maybe restricted from billing in future?)

  MANAGER: [
    Permission.PROJECTS_VIEW,
    Permission.PROJECTS_CREATE,
    Permission.PROJECTS_EDIT,
    Permission.PHOTOS_VIEW,
    Permission.PHOTOS_UPLOAD,
    Permission.PHOTOS_EDIT,
    Permission.USERS_VIEW,
    // Removed CLIENTS permissions
  ],

  PHOTOGRAPHER: [
    Permission.PROJECTS_VIEW,
    Permission.PHOTOS_VIEW,
    Permission.PHOTOS_UPLOAD,
    // Removed CLIENTS_VIEW
  ],

  EDITOR: [
    Permission.PROJECTS_VIEW,
    Permission.PHOTOS_VIEW,
    Permission.PHOTOS_UPLOAD,
    Permission.PHOTOS_EDIT,
  ],
  
  CAMERAMAN: [
      Permission.PROJECTS_VIEW,
  ],

  ACCOUNTANT: [
    Permission.FINANCE_VIEW,
    Permission.FINANCE_MANAGE,
    Permission.PROJECTS_VIEW,
  ],

  MEMBER: [
      Permission.PROJECTS_VIEW,
  ],

  CLIENT: [
      Permission.PROJECTS_VIEW, // Restricted to specific projects via filters later
      Permission.PHOTOS_VIEW,
  ],

  FREELANCER: [
      Permission.PROJECTS_VIEW,
      Permission.PHOTOS_VIEW,
      Permission.PHOTOS_UPLOAD
  ]
};

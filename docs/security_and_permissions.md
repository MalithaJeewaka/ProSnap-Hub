# Security & Permissions Architecture

## Overview
This document outlines the security infrastructure implemented for the Lumi SaaS platform, covering **Authentication**, **Session Management**, **Audit Logging**, and **Role-Based Access Control (RBAC)** via Module Permissions.

---

## 1. Security Framework

### 1.1 Session Management & Device Tracking
We moved beyond simple stateless JWTs to a **Hybrid Session System**.
- **Database Model**: `Session` table tracks active logins.
- **Workflow**:
    1. User logs in.
    2. Backend captures `IP Address` and `User-Agent`.
    3. A `Session` record is created in Postgres.
    4. The JWT `sid` (Session ID) claim is linked to this record.
- **Features**:
    - **Device Tracking**: Users can see "Chrome on Windows" or "Safari on iPhone".
    - **Remote Revocation**: Users (or Admins) can delete a Session, effectively preventing that JWT from being refreshed/used (requires checking DB on critical actions).

### 1.2 Audit Logging (Activity Trail)
A centralized system to track *who did what* across the platform.
- **Database Model**: `AuditLog` table using unstructured `JSON` for details.
- **Service**: `AuditService` (Global Module).
- **Usage**:
    ```typescript
    await this.auditService.logAction({
      userId: user.id,
      tenantId: user.tenantId,
      action: 'PROJECT_CREATED',
      details: { projectId: '123', name: 'Campaign' },
      ipAddress: req.ip
    });
    ```
- **Visibility**:
    - **Super Admins**: proper visibility into ALL logs across ALL tenants (with filtering).
    - **Tenant Admins**: Restricted to their own organization's logs.

### 1.3 Production Security
- **Trust Proxy**: Enabled using `app.set('trust proxy', true)` to ensure accurate IP capture behind load balancers (Vercel/AWS).
- **Guards**: All endpoints are protected by `JwtAuthGuard` by default.

---

## 2. Module Permissions (Granular RBAC)

We replaced hardcoded Role checks (e.g., `if role == ADMIN`) with a **Permission-Based System**. This allows for flexible role definitions without changin backend code logic.

### 2.1 The Matrix (`src/auth/permissions.ts`)
We define a static matrix mapping **Roles** to **Permissions**.

```typescript
export enum Permission {
  PROJECTS_VIEW = 'PROJECTS_VIEW',
  PHOTOS_UPLOAD = 'PHOTOS_UPLOAD',
  // ...
}

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  PHOTOGRAPHER: [
    Permission.PROJECTS_VIEW,
    Permission.PHOTOS_UPLOAD,
  ],
  ACCOUNTANT: [
    Permission.FINANCE_VIEW,
  ],
  // ...
};
```

### 2.2 The Guard (`src/auth/guards/permissions.guard.ts`)
A custom NestJS Guard that:
1. Reads the `@RequirePermissions()` decorator.
2. Flattens the user's roles into a unique set of Permissions.
3. Verifies the user has *all* required permissions.

### 2.3 Usage in Controllers
Protect endpoints by declaring *what* is being done, not *who* can do it.

```typescript
@Controller('projects')
export class ProjectsController {
  
  @Get()
  @RequirePermissions(Permission.PROJECTS_VIEW) // ANY role with this permission can access
  findAll() { ... }

  @Post()
  @RequirePermissions(Permission.PROJECTS_CREATE)
  create() { ... }
}
```

### 2.4 Adding New Roles
1. Add the Role to `schema.prisma`.
2. Generate Prisma Client.
3. Add the Role to `ROLE_PERMISSIONS` in `src/auth/permissions.ts`.
4. Assign permissions.
**No code changes needed in controllers!**

---

## 3. Frontend Integration
### 3.1 Security Dashboard
Located at `/dashboard/security`.
- **Active Sessions**: Lists current user's devices.
- **Activity Logs**:
    - **Super Admin**: Dropdown to filter by Tenant.
    - **Regular Admin**: View only their tenant's logs.

### 3.2 Tenant Selectors
We utilize `tanstack/react-query` to fetch data and standard HTML Selects (styled with Tailwind) for performance and simplicity until a complex UI library is fully integrated.

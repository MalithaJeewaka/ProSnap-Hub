# Product Lumi — System Architecture, Features & Developer Guide

**Product Lumi** is a multi-tenant Photography Studio Management SaaS platform. Each studio operates as an isolated **Tenant** with its own team members, clients, projects, shoots, equipment inventory & kits, tasks, invoices/payments/expenses, notifications, and audit logs.

The codebase is structured as a **pnpm + TurboRepo monorepo** designed so the backend API (`apps/api`), web application (`apps/web`), and shared domain/SDK layer (`packages/shared`) share a single source of truth for validation, permissions, types, and API transport.

---

## 1. Monorepo Structure

```text
product_lumi/
├── apps/
│   ├── api/                 # NestJS 11 REST API + Prisma 5 (PostgreSQL)
│   │   ├── prisma/          # schema.prisma, migrations/, seed.ts
│   │   ├── src/             # Domain modules, guards, interceptors, filters
│   │   ├── test/            # Jest E2E security & HTTP pipeline tests
│   │   └── Dockerfile       # Production API container
│   └── web/                 # Next.js 16 (App Router + Turbopack) Web App
│       ├── app/             # Routes (/auth/*, /dashboard/*) + proxy.ts
│       ├── components/      # Shared UI & layout components (Radix/Tailwind)
│       ├── features/        # Feature modules (auth, clients, projects, shoots, equipment, finance, tasks, users, tenants, security)
│       ├── lib/             # API client, QueryClient, local-calendar date utils
│       ├── providers/       # QueryProvider + AuthSessionBootstrap
│       ├── store/           # Zustand auth & UI stores
│       └── Dockerfile       # Production Next.js standalone container
├── packages/
│   └── shared/              # @lumi/shared — enums, RBAC permissions, Zod schemas, models, cross-platform SDK
├── .github/workflows/
│   └── ci.yml               # GitHub Actions CI (typecheck, unit tests, build, E2E)
├── docker-compose.yml       # PostgreSQL 16 + API + Web production stack
├── turbo.json               # Build/test/typecheck task pipeline
└── pnpm-workspace.yaml      # Workspace definition (apps/*, packages/*)
```

---

## 2. High-Level Architecture

```mermaid
flowchart LR
    Browser["Browser (Web App User)"]
    NextProxy["Next.js 16 App & Proxy<br/>apps/web (:3000)"]
    ApiPipeline["NestJS 11 Security Pipeline<br/>apps/api (:5000/api/v1)"]
    PrismaExt["Prisma 5 + Soft-Delete $extends"]
    Postgres[("PostgreSQL 16")]
    Shared["@lumi/shared<br/>Enums, RBAC, Zod, SDK"]

    Browser -- "HttpOnly Cookies<br/>(lumi_access_token, lumi_refresh_token)" --> NextProxy
    NextProxy -- "Same-Origin Rewrite<br/>/api/v1/*" --> ApiPipeline
    ApiPipeline --> PrismaExt
    PrismaExt --> Postgres
    Shared -. "Types, Schemas, RBAC" .-> NextProxy
    Shared -. "Types, Schemas, RBAC" .-> ApiPipeline
```

### How Everything Connects
1. **Shared Contract (`@lumi/shared`)**:
   - Defines `Role`, `Plan`, `Permission`, `hasPermissions()`, `PaginationQuery`/`PaginationMeta`, Zod validation schemas, TypeScript domain models, and a cross-platform `createLumiClient` SDK.
   - Both `apps/api` and `apps/web` import directly from `@lumi/shared`, ensuring role checks, form validation rules, and API response shapes never drift.
2. **Same-Origin Web Proxy (`apps/web/next.config.ts`)**:
   - The browser sends API requests to `/api/v1/*` on the Next.js origin (`localhost:3000`).
   - Next.js rewrites `/api/v1/:path*` to `API_INTERNAL_URL/api/v1/:path*` (`http://localhost:5000` locally, `http://api:5000` in Docker).
   - Because requests are same-origin, `HttpOnly` auth cookies (`lumi_access_token` and `lumi_refresh_token`) work without third-party cookie issues or `localStorage` XSS exposure.
3. **Edge Route Protection (`apps/web/proxy.ts`)**:
   - Next.js 16 `proxy.ts` inspects incoming `/dashboard/:path*` requests for `lumi_access_token` or `lumi_refresh_token` cookies before rendering protected routes, redirecting unauthenticated users to `/auth/login`.
4. **Client State & Caching (`apps/web`)**:
   - **TanStack React Query** manages server data (`staleTime: 30_000`, non-retryable 4xx errors, targeted cache invalidation on mutations).
   - **Zustand (`useAuthStore`)** keeps in-memory user/session state and active role without persisting JWTs to `localStorage`.
   - **Axios (`apps/web/lib/api.ts`)** sends `withCredentials: true` and uses a single-flight `/auth/refresh` lock so concurrent `401` responses trigger only one refresh request before retrying or clearing the session.
5. **API Request & Security Pipeline (`apps/api`)**:
   Every request passes through:
   1. `helmet` security headers & `cookieParser`
   2. Legacy path rewrite (maps unversioned routes to `/api/v1/*`, excluding `/` and `/health`)
   3. Global `ValidationPipe` (`whitelist: true`, `forbidNonWhitelisted: true`, `transform: true`) — strips/rejects unexpected fields to prevent mass assignment
   4. Environment-driven CORS (`CORS_ORIGINS`, `credentials: true`) & hop-bounded `trust proxy`
   5. Global `ThrottlerGuard` (rate limiting)
   6. Global `JwtAuthGuard` (skips `@Public()` routes; validates Bearer token or `lumi_access_token` cookie + active DB `Session` row via `JwtStrategy`)
   7. Global `PermissionsGuard` (enforces `@RequirePermissions(...)`) & `PlanGuard`
   8. `TenantContextInterceptor`, `AuditInterceptor` (with sensitive field redaction), `SanitizeResponseInterceptor` (strips `passwordHash`), and `HttpExceptionFilter` (maps Prisma `P2002`/`P2025`/`P2003` errors to clean HTTP responses).

---

## 3. Authentication, Multi-Tenancy & Data Integrity

### Dual-Mode Auth Flow
- **Web clients**: `POST /api/v1/auth/login` or `POST /api/v1/auth/register-studio` sets `HttpOnly` cookies (`lumi_access_token`, `lumi_refresh_token`).
- **API/Native clients** (`X-Client-Platform: mobile` / `desktop`): receive JSON `access_token` and rotating `refresh_token` (`<sessionId>.<secret>`).
- **Database Session Binding**: Every JWT carries a `sid` (session ID). `JwtStrategy.validate` verifies the `Session` record in PostgreSQL is not revoked and not expired, enabling immediate server-side session revocation on logout or password/role changes.
- **Multi-Studio Disambiguation**: If the same email belongs to multiple studios, login returns `409 Conflict` with the matching studio list so the user can pick the target studio (`tenantId` / `tenantSlug`).

### Multi-Tenancy & 2-Layer RBAC
- **Tenant Isolation**: Every tenant-owned query and mutation scopes by `user.tenantId` from the authenticated JWT/session, never trusting a client-supplied `tenantId` in request bodies.
- **Layer 1 — Action & Module Permissions (`@lumi/shared`)**:
  - `PermissionsGuard` enforces `@RequirePermissions(...)` using `ROLE_PERMISSIONS` and `hasPermissions()` from `@lumi/shared` (`packages/shared/src/permissions.ts`).
  - **8 Studio-Native Assignable Roles (`TENANT_ASSIGNABLE_ROLES`)**:
    - `OWNER`: Full studio control (including `BANK_SETTINGS_MANAGE`, `AUDIT_VIEW`, `PROJECTS_DELETE`, and managing `ADMIN` users).
    - `ADMIN`: Full studio operations, staff invites (non-executive), settings/branding, and finance; blocked from bank details, security audit logs, project deletion, and modifying Owners/Admins.
    - `MANAGER`: Clients, Proposals, Projects (no delete), Shoots, Checklists, Equipment, Deliverables, Photos (no delete), Tasks, Comments, and Team directory (`USERS_VIEW`); zero access to Finance, Client financial rollups, Settings, or Audit Logs.
    - `PHOTOGRAPHER` & `CAMERAMAN`: Shoot-day workspace — Projects (view), Shoots (view), Checklists (view/manage), Equipment (view/checkout), Photos (view/upload), Tasks (view/manage), Comments (view/create), and Users (view). Client contact details (`email`/`phone`) are minimized on projects.
    - `EDITOR`: Post-production workspace — Deliverables (view/manage), Photos (view/upload/edit), Projects/Shoots/Checklists (view, read-only), Tasks (view/manage), Comments (view/create), Users (view). Client phone/email and studio equipment/finance are hidden.
    - `ACCOUNTANT`: Finance command workspace — Invoices, Payments, Expenses, Crew Payouts, Project Profitability, Studio Settings (read-only with bank details for PDFs), and read-only Clients/Proposals/Projects; zero access to Shoots, Equipment, Deliverables, Tasks, Users, or Audit Logs.
    - `FREELANCER`: Assigned-only workspace — strict row-level scoping (`isAssignedOnlyUser()`).
  - Legacy roles `MEMBER` and `CLIENT` remain in the `Role` enum for database backwards compatibility only and are excluded from `TENANT_ASSIGNABLE_ROLES`.
  - Staff invites (`POST /api/v1/users/invite`) issue a 7-day signed invite token and enforce executive hierarchy rules (`ADMIN` cannot invite/modify `OWNER` or `ADMIN`).
- **Layer 2 — Row-Level Data Scoping (`isAssignedOnlyUser`)**:
  - When a user holds no studio-wide role (i.e. `FREELANCER`-only), services (`ShootsService`, `ProjectsService`, `DeliverablesService`, `TasksService`, `EquipmentService`, `ChecklistsService`, `CommentsService`) enforce row-level assignment checks so unassigned studio records return `403 Forbidden` (IDOR protection). Multi-role users holding any studio-wide role (e.g. `FREELANCER` + `PHOTOGRAPHER`) retain studio-wide access.
- **Database Safety**:
  - **Soft Deletes (`PrismaService`)**: Uses Prisma `$extends` (`SOFT_DELETE_MODELS`) to filter `deletedAt: null` automatically across `Tenant`, `User`, `Client`, `Project`, `Shoot`, `Assignment`, `Checklist`, `Equipment`, `EquipmentCategory`, `EquipmentKit`, `EquipmentAssignment`, `Invoice`, `Payment`, and `Expense`.
  - **Optimistic Locking**: `version` checks prevent silent overwrites during concurrent edits.
  - **Exact Financial Math**: Uses `Prisma.Decimal` and `apps/api/src/finance/decimal.util.ts` for invoice subtotals, taxes, discounts, payments, and balances.

---

## 4. Technologies Used & What They Do

| Layer | Technology | Role |
| :--- | :--- | :--- |
| **Monorepo** | `pnpm` (9.6.0) + `TurboRepo` (2.3.3) | Workspace dependency management and parallel cached builds/tests/typechecks |
| **Shared** | TypeScript (5.9), Zod (4.2) | Shared enums, RBAC permission matrix, validation schemas, API SDK |
| **Backend** | NestJS 11, Passport (`passport-jwt`) | Modular REST API, DI, global auth/permission/plan guards |
| **Database** | PostgreSQL 16, Prisma 5.22 | Relational schema, migrations, `$extends` soft-delete, `Decimal` math |
| **Security** | Argon2, Helmet, `cookie-parser`, `@nestjs/throttler` | Password hashing, HTTP security headers, `HttpOnly` cookies, rate limiting |
| **Frontend** | Next.js 16.1 (App Router, Turbopack), React 19 | SSR/CSR dashboard, `proxy.ts` route guard, standalone production build |
| **State & Forms** | TanStack Query v5, Zustand v5, React Hook Form + Zod | Server state caching, in-memory auth state, schema-validated forms |
| **UI & Charts** | Tailwind CSS v4, Radix UI, Lucide, Recharts, `react-big-calendar`, `@react-pdf/renderer`, Sonner | Accessible dialogs/tables, analytics charts, operations calendar, lazy-loaded invoice PDFs, toasts |
| **Testing & CI** | Jest 30, Supertest 7, Node `--test`, Docker, GitHub Actions | Unit tests, API E2E security tests, container builds, automated CI |

---

## 5. Implemented Features

1. **Self-Service Studio Onboarding & Staff Invites**:
   - `/auth/register` creates an isolated `Tenant` + `OWNER` account.
   - `/auth/login` supports multi-studio selection on `409 Conflict`.
   - `/dashboard/users` lets admins/owners invite staff (`POST /api/v1/users/invite`), edit roles, and deactivate/remove users; `/auth/accept-invite` completes onboarding.
2. **Dashboard & Command Palette (`Cmd+K`)**:
   - Permission-gated live KPIs (revenue, expenses, net profit, overdue invoices, active projects/shoots, tasks).
   - Global quick-jump command palette (`Cmd+K`) and notifications dropdown with click-through navigation.
3. **Clients & Projects**:
   - Full client CRUD (`/dashboard/clients`) with permission guards.
   - Project management (`/dashboard/projects`, `/dashboard/projects/[id]`) with Overview, Shoots tab, Invoices tab (`InvoicesList`), and embedded `CommentsSection`.
4. **Shoots & Assignments**:
   - Create, edit, view, and delete shoots with local-calendar date/time handling (`apps/web/lib/dates.ts`), crew assignments, and checklists.
5. **Equipment Inventory, Kits & Command Center**:
   - Asset & category management (`/dashboard/equipment`) with grid/list views, checkout/check-in dialogs, kits/bundles, and delete confirmation.
   - Equipment Command Center (`/dashboard/equipment/operations`) with live KPIs (Overdue, Due Today, In Use, Available Now), status/category/kit filters, `react-big-calendar` timeline, and context panel check-in / issue reporting.
6. **Tasks & Comments**:
   - Task list and creation (`/dashboard/tasks`) scoped by project, shoot, or assignee, plus threaded comments on projects, shoots, and maintenance logs.
7. **Finance (Invoices, Payments, Expenses & PDF)**:
   - Sequential invoice numbering (`INV-0001`), Draft/Sent/Paid/Partial/Void lifecycle (`PATCH :id/send`, `PATCH :id/void`), payment recording, expense tracking, and lazy-loaded `@react-pdf/renderer` invoice PDFs.
8. **Security, Audit Logs & Platform Tenants**:
   - `/dashboard/security` displays redacted audit logs.
   - `/dashboard/tenants` allows `SUPER_ADMIN` to inspect and update studio plans and quotas (`maxUsers`, `maxStorage`).

---

## 6. How to Run & Test

### A. Prerequisites
- **Node.js** `>= 20.0.0` and **pnpm** `>= 9.0.0` (recommended `pnpm@9.6.0` via `corepack enable`)
- **PostgreSQL 16** (local install or via Docker)

### B. Environment Setup
1. Copy environment templates:
   - `apps/api/.env.example` -> `apps/api/.env` (set `DATABASE_URL`, `DIRECT_URL`, and `>= 32`-char random `JWT_SECRET` & `JWT_REFRESH_SECRET`)
   - `apps/web/.env.example` -> `apps/web/.env.local` (`NEXT_PUBLIC_API_URL=http://localhost:5000`)
2. Install dependencies and generate the Prisma client:
   ```bash
   pnpm install
   pnpm --filter api exec prisma generate
   ```
3. Run database migrations and optional seed data:
   ```bash
   pnpm --filter api exec prisma migrate deploy
   pnpm --filter api exec prisma db seed
   ```

### C. Local Development
Run `@lumi/shared`, `apps/api`, and `apps/web` together:
```bash
pnpm dev
```
- **Web App**: `http://localhost:3000`
- **API**: `http://localhost:5000/api/v1` (Health check: `http://localhost:5000/health`)

### D. Running Tests & Full Verification
```bash
# 1. Run full workspace typecheck, unit tests, and production builds
pnpm turbo run typecheck test build

# 2. Run API E2E security & HTTP pipeline tests (uses mocked PrismaService, no external DB needed)
pnpm --filter api run test:e2e

# 3. Run individual package tests
pnpm --filter @lumi/shared test
pnpm --filter api test
```
> On Windows, if Next.js Turbopack hits memory limits during `pnpm turbo run build`, set `NODE_OPTIONS=--max-old-space-size=4096` first.

### E. Production Startup with Docker Compose
Set `JWT_SECRET` and `JWT_REFRESH_SECRET` (`>= 32` characters each) in your shell or `.env`, then run:
```bash
docker compose up --build -d
```
This starts `postgres` (port `5432`), `api` (port `5000`, automatically running `prisma migrate deploy`), and `web` (port `3000` standalone Next.js server).

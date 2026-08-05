# 🏗️ Backend Core Architecture

This document defines the implementation strategy for the **Foundation Layer**. It covers Multi-Tenancy, Authentication, and the Data Model.

---

## 1. 🏢 Multi-Tenancy Strategy

We will use **Row-Level Tenancy** (Logical Separation).
*   **Why?** Single database is easier to maintain, migrate, and backup than "Database-per-tenant".
*   **Implementation:** Every key table (`Users`, `Projects`, `Clients`) MUST have a `tenantId` column.

### The "Tenant Context" Flow
1.  **Request**: Client sends request with `x-tenant-id` header (or subdomain).
2.  **Middleware**: `TenantMiddleware` extracts the ID and validates it.
3.  **Context**: The ID is stored in `AsyncLocalStorage` (via a simplified singleton service).
4.  **Query**: All Repositories automatically inject `where: { tenantId }` into queries.

---

## 2. 🔐 Authentication & Authorization

### The Flow
1.  **Login**: User sends `email` + `password`.
2.  **Verify**: API hashes password (Argon2) and checks DB.
3.  **Token**: API issues a **JWT** (JSON Web Token) containing:
    ```json
    {
      "sub": "user_123",
      "tenantId": "tenant_abc",
      "role": "ADMIN"
    }
    ```
4.  **Guard**: `JwtAuthGuard` sits on every protected route. It reads the token and sets `req.user`.

### RBAC (Role-Based Access Control)
We use a **Hierarchical Role System**.
*   **SUPER_ADMIN** (Internal Platform Owner)
*   **TENANT_OWNER** (Studio Owner)
*   **ADMIN** (Studio Manager)
*   **MEMBER** (Photographer/Editor)

**Implementation:**
Use a custom Decorator `@Roles()`.
```typescript
@Get('revenue')
@Roles('TENANT_OWNER') // Only Owners can see revenue
getRevenue() { ... }
```

---

## 3. 💾 Data Model (ER Diagram)

```mermaid
erDiagram
    %% Core Entities
    Tenant ||--|{ User : "has many"
    Tenant ||--|{ Project : "owns"
    Tenant ||--|{ Client : "manages"
    Tenant ||--|{ AuditLog : "tracks"
    
    %% User System
    User {
        string id PK
        string email
        string passwordHash
        string role "OWNER | ADMIN | MEMBER"
        uuid tenantId FK
    }

    Tenant {
        string id PK
        string name
        string slug "subdomain"
        string plan "FREE | PRO"
        boolean isActive
    }

    AuditLog {
        string id PK
        string action
        string resourceId
        uuid userId FK
        uuid tenantId FK
    }

    %% Business Entities (Future Reference)
    Project {
        string id PK
        string title
        string status
        uuid tenantId FK
    }

    Client {
        string id PK
        string name
        uuid tenantId FK
    }
```

## 4. 🧩 Module Breakdown (NestJS)

### `AuthModule`
*   **Controllers**: `login`, `register`, `forgot-password`.
*   **Strategies**: `JwtStrategy`, `LocalStrategy`.
*   **Guards**: `JwtAuthGuard`, `RolesGuard`.

### `TenantsModule`
*   **Service**: `createTenant`, `getTenantBySlug`.
*   **Middleware**: `TenantContextMiddleware`.

### `UsersModule`
*   **Service**: `createUser`, `findByEmail`.
*   **Note**: All queries must filter by `tenantId` from context.

---

## 5. 🛡️ Security Checklist for Implementation
*   [ ] **Passwords**: Use `argon2` or `bcrypt` (salt rounds > 10).
*   [ ] **Validation**: Use `class-validator` DTOs for every body.
*   [ ] **Isolation**: NEVER allow a query without `tenantId` (except for Super Admin).
*   [ ] **Rate Limiting**: Use `@nestjs/throttle` on Login routes.

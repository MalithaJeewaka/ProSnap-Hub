# 📘 Lumi Development Guide

This document is the **single source of truth** for engineering standards on the Lumi project. All contributors must read and follow these guidelines to ensure scalability, maintainability, and code quality.

---

## 🏗️ Architecture Principles

### 1. Structure: Modular Monolith
We use a **monorepo** (TurboRepo) with a clear separation of concerns.
- **`apps/web`**: Frontend (Next.js). View layer ONLY. No heavy business logic.
- **`apps/api`**: Backend (NestJS). The brain of the operation.
- **`packages/shared`**: DTOs, interfaces, and constants shared between Web and API.

### 2. Backend Logic (NestJS)
Follow **Clean Architecture** principles inside the monolith.
- **Controllers**: Handle HTTP requests/responses. Validation only.
  - ❌ NO business logic.
  - ❌ NO database queries.
- **Services**: Contain the business logic.
  - ✅ "Create Project" logic goes here.
  - ✅ "Send Email" logic goes here.
- **Repositories**: Handle database interaction.
  - ✅ `findUserById`, `saveProject`.
  - ❌ Controllers never talk to Repositories directly.

### 3. Frontend Logic (Next.js)
- **Server Components**: Fetch data.
- **Client Components**: Interactivity.
- **State Management**: Use Zustand for global client state.

---

## 📏 Coding Standards

### Naming Conventions
- **Variables**: `camelCase` (e.g., `userProfile`, `isPublished`)
- **Functions**: `camelCase` (e.g., `calculateTotal`, `fetchData`)
- **Classes/Components**: `PascalCase` (e.g., `UserService`, `ButtonPrimary`)
- **Interfaces**: `PascalCase` (e.g., `UserDto`, `ProjectInterface`)
- **Files**:
  - React Components: `UserProfile.tsx` (PascalCase)
  - Utilities/Services: `user.service.ts` or `format-date.ts` (kebab-case)

### TypeScript Rules
- **Strict Mode**: Enabled. No `any` type allowed.
- **Return Types**: Explicitly define return types for all functions.
  ```typescript
  // ✅ GOOD
  function add(a: number, b: number): number { return a + b; }
  
  // ❌ BAD
  function add(a, b) { return a + b; }
  ```

### Comments
- Explain **WHY**, not WHAT. The code should explain WHAT.
  ```typescript
  // ✅ GOOD: Retry logic because external API is flaky
  if (error) { retry(); }

  // ❌ BAD: Check if error exists
  if (error) { ... }
  ```

---

## 🛠️ Workflow & Git

### 1. Branching Strategy
- **`main`**: Production-ready code. Protected branch.
- **Feature Branches**: `feat/user-login`, `fix/gallery-bug`.
  - Create from `main`.
  - Merge back to `main` via Pull Request.

### 2. Commit Messages
We follow **Conventional Commits**. This allows us to generate changelogs automatically.
Format: `type(scope): description`

- `feat(auth): add google login`
- `fix(media): resolve upload timeout`
- `style(ui): update button padding`
- `chore(deps): update typescript`

### 3. Pull Request (PR) Process
1. **Self-Review**: Read your own code diff.
2. **Lint & Test**: Ensure CI passes locally (`pnpm turbo run lint test`).
3. **Description**: Explain what you changed and attach screenshots if UI related.
4. **Review**: Another developer MUST approve.

---

## 🚫 "Don't Do It" List
1. **Never commit secrets** (API Keys, Passwords). Use `.env`.
2. **Never force push** to main.
3. **Don't ignore lint errors**. Fix them.
4. **Don't clutter Components**. If a component is > 200 lines, break it up.

---

## 🚀 Getting Started for New Devs

1. **Install Tools**: Node.js 18+, Docker, pnpm.
2. **Clone**: `git clone <repo>`
3. **Install**: `pnpm install`
4. **Env**: `cp .env.example .env`
5. **Run**: `pnpm dev`

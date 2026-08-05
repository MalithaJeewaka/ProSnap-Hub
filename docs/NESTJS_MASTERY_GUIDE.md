# 🦅 NestJS Mastery Guide: From Zero to Hero

This guide explains **how NestJS works**, how **our specific backend** is built, and **how to build this again** from scratch.

---

## 🧠 Part 1: The Mental Model (How NestJS Works)

Think of a NestJS application like a **Restaurant**.

### 1. **Modules** (`*.module.ts`) = **The Department**
Every restaurant has departments: Kitchen, Bar, Reception.
*   **In Code**: A Module bundles related code together.
*   **Example**: `AuthModule` holds all login logic. `UsersModule` holds all user logic.
*   **Analogy**: "This box contains everything needed for the Bar."

### 2. **Controllers** (`*.controller.ts`) = **The Waiter**
Waiters stand at the front, taking orders from customers (HTTP Requests).
*   **In Code**: They listen for URLs (`GET /users`, `POST /login`).
*   **Job**: They **don't cook**. They just take the order, validate it, and give it to the Chef (Service).
*   **Analogy**: "Customer wants a steak? Okay, I'll tell the kitchen."

### 3. **Services** (`*.service.ts`) = **The Chef**
The Chef does the actual work. They chop, cook, and plate.
*   **In Code**: This is where "Business Logic" lives. (Hashing passwords, calculating totals, saving to DB).
*   **Job**: They process data and use the Database (Prisma) to save it.
*   **Analogy**: "I need to check if this user exists and verify their password."

### 4. **Dependency Injection** (The Magic)
NestJS automatically "hires" the staff. You don't say `new UserService()`. You just ask for it in the constructor, and NestJS provides it.

---

## 🏗️ Part 2: How YOUR Backend Works (Lumi Architecture)

Here is the journey of a **Login Request** (`POST /auth/login`):

1.  **Request Hits Server**
2.  **Global Filter** (`http-exception.filter.ts`): "I am watching. If anyone crashes, I will format the error nicely."
3.  **Controller** (`auth.controller.ts`):
    *   Waiter receives: `{ email: "test@...", password: "..." }`.
    *   Waiter calls Chef: `authService.login(dto)`.
4.  **Service** (`auth.service.ts`):
    *   Chef asks Sous-Chef (`users.service.ts`): "Find me the user with email 'test@...'".
    *   Chef verifies password (with Argon2).
    *   Chef signs a JWT token (the "VIP Pass").
5.  **Return**: The token is sent back to the user.

---

## 🔁 Part 3: The "Golden Recipe" (How to do this again)

If you start a new project tomorrow, follow these **7 Steps**:

### 1. Create the Shell
```bash
npx @nestjs/cli new my-project
cd my-project
```

### 2. Install the Engine (Prisma)
```bash
npm install prisma --save-dev
npx prisma init
```

### 3. Configure the Database
*   Create a Project on Supabase.
*   Get the Connection String.
*   Paste it into `.env`.

### 4. Write the Blueprint (Schema)
Edit `prisma/schema.prisma`. Define your tables (`User`, `Post`, `Comment`).
```bash
# Push blueprint to real cloud database
npx prisma migrate dev --name init
```

### 5. Generate Modules (The "Lego Blocks")
Use the CLI to generate your structure automatically.
```bash
# Generate a "Users" feature
nest g resource users
```

### 6. Connect Code to Database
*   Create a `PrismaService` (Standard boilerplate).
*   Inject `PrismaService` into your `UsersService`.
*   Write queries: `this.prisma.user.findMany()`.

### 7. Secure It (Auth)
*   Install Passport & JWT.
*   Write a `JwtStrategy` (The bouncer that checks tokens).
*   Add `@UseGuards(JwtAuthGuard)` to protect routes.

---

## 💡 Pro Tips for Future You
*   **Never write logic in Controllers.** Controllers should stay thin.
*   **Always use DTOs.** Define what data you expect (`class CreateUserDto`).
*   **Trust the CLI.** `nest g module xyz` saves you 5 minutes of wiring files together.

 # **📸 Photography SaaS Platform**

**The All-in-One Operating System for Photography Studios.**

## **📖 Overview**

This is a **Multi-Tenant SaaS Application** designed to manage the entire lifecycle of a photography business. From client CRM and project planning to equipment management and media delivery, this platform serves as the central nervous system for professional studios and freelance teams.

**Core Philosophy:** Strict data isolation per tenant, modular architecture, and a backend-first source of truth.

## **✨ Key Features**

* **🏢 Multi-Tenancy:** Strict data isolation for every studio.  
* **👥 Role-Based Access Control:** Granular permissions for Owners, Admins, and Staff (Photographers/Editors).  
* **📅 Project Management:** Track shoots from "Planned" to "Delivered" with assignment logic.  
* **📹 Media Asset Management:** Secure upload and storage linking media to specific projects.  
* **🎒 Equipment Tracking:** Manage inventory (Cameras, Lenses, Lights) and track assignments to shoots.  
* **💰 Financials:** Track orders, payments, and project profitability.

## **🛠️ Tech Stack**

* **Backend:** [NestJS](https://nestjs.com/) (TypeScript)  
* **Database:** PostgreSQL (with Row Level Security)  
* **ORM:** TypeORM / Prisma (Configurable)  
* **Authentication:** JWT with Passport strategies  
* **Infrastructure:** Docker & Docker Compose

## **🚀 Getting Started**

### **Prerequisites**

* Node.js (v18+)
* npm (we use npm workspaces)
* PostgreSQL (or a [Supabase](https://supabase.com/) project)

### **Installation**

1. **Clone the repository**
   ```bash
   git clone <repo-url>
   cd product_lumi
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

### **Backend Setup (apps/api)**

1. **Environment Configuration**
   Create a `.env` file in `apps/api/` based on your Supabase credentials:
   ```env
   # Connect to Supabase via connection pooling
   DATABASE_URL="postgresql://postgres.[project-ref]:[password]@aws-0-[region].pooler.supabase.com:6543/postgres?pgbouncer=true"

   # Direct connection to the database (for migrations)
   DIRECT_URL="postgresql://postgres:[password]@db.[project-ref].supabase.co:5432/postgres"

   # Security
   JWT_SECRET="your-super-secret-key"
   ```

2. **Database Migration**
   Apply the schema to your database:
   ```bash
   cd apps/api
   npx prisma migrate dev --name init
   ```

3. **Seed Database**
   Populate the database with a default Tenant ("Demo Studio") for testing:
   ```bash
   npx prisma db seed
   ```
   *Creates Tenant ID: `11111111-1111-1111-1111-111111111111`*

4. **Start the Server**
   ```bash
   npm run start:dev
   ```
   The API will be available at `http://localhost:3000`.

### **Testing Auth**
You can test the authentication using the `apps/api/test.http` file (requires REST Client extension) or via Postman:
- **Register**: `POST /auth/register` (Requires `tenantId`)
- **Login**: `POST /auth/login`


## **🧱 Architecture**

The system follows a **Modular Monolith** architecture designed for long-term maintainability.

### **Module Structure**

* auth: Authentication & Authorization strategies.  
* tenants: Tenant onboarding and settings.  
* users: Staff management.  
* projects: Core business logic for shoots.  
* media: File handling and storage abstraction.  
* equipment: Inventory management.

For deep dives into our coding standards, naming conventions, and architectural rules, please read the [**Development Guide**](https://www.google.com/search?q=docs/development_guide.md).

## **🤝 Contributing**

We value code quality over speed. Before submitting a Pull Request, please ensure you have read the [**Development Guide**](https://www.google.com/search?q=docs/development_guide.md).

**Quick Checklist:**

* \[ \] Logic lives in Services, not Controllers.  
* \[ \] All database queries are tenant-scoped.  
* \[ \] Functions do one thing only.  
* \[ \] Tests are included for business logic.

### **Commit Style**

We follow strict commit message conventions:  
type(scope): short description

* feat(auth): add jwt strategy  
* fix(media): resolve upload timeout

## **📄 License**

This project is licensed under the MIT License \- see the [LICENSE](https://www.google.com/search?q=LICENSE) file for details.
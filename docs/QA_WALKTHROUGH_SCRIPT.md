# Product Lumi — End-to-End QA Walkthrough Script

This walkthrough matches the deterministic demo studio seeded by `pnpm --filter api run seed:demo`.

## 1. Quick Start & Reset

Run the idempotent demo seeder at any time to reset `lumina-atelier-demo` (**Lumina Atelier Studio**) and `rival-studio-demo` (**Rival Pixel Studio**) with live relative dates:

```bash
pnpm --filter api run seed:demo
```

### Demo Accounts (`Password: LumiDemo123!` for all accounts)

| Role(s) | Email | Name | Workspace / Primary Purpose |
| :--- | :--- | :--- | :--- |
| `OWNER` | `owner@lumina.test` | Malitha Perera | Full studio control, bank settings, audit logs, project deletion |
| `ADMIN` | `admin@lumina.test` | Dilshan Silva | Operations, branding, finance; blocked from bank details, audit logs, project delete |
| `MANAGER` | `manager@lumina.test` | Kavindi Fernando | Operations Dashboard, CRM, proposals, shoots, equipment, post-production; zero finance |
| `PHOTOGRAPHER` | `photographer@lumina.test` | Tharishka Jayasinghe | Shoot-Day Workspace, gear checkout/in, checklists, photo uploads |
| `CAMERAMAN` | `cameraman@lumina.test` | Nuwan Bandara | Shoot-Day Workspace, video shoots, gear checkout |
| `EDITOR` | `editor@lumina.test` | Shenali De Silva | Post-Production Workspace, claim unassigned edits, update stages & delivery URLs |
| `ACCOUNTANT` | `accountant@lumina.test` | Roshan Mendis | Finance Command Workspace, invoices, payments, pending crew payouts |
| `FREELANCER` | `freelancer@lumina.test` | Ashan Contractor | Assigned-Only Workspace + strict row-level IDOR isolation |
| `PHOTOGRAPHER, EDITOR` | `hybrid@lumina.test` | Nadeesha Hybrid | Combined Crew & Editing Home with tab switcher |
| `OWNER` (Tenant B) | `owner@rival.test` | Rival Owner | Cross-tenant isolation verification (`Rival Pixel Studio`) |

### Public Magic-Link URLs (No Login Required)
- **Public Proposal (`SENT`):** `http://localhost:3000/proposal/demo-proposal-sent`
- **Public Call Sheet (`TODAY`):** `http://localhost:3000/call-sheet/demo-callsheet-today`
- **Public Client Portal:** `http://localhost:3000/portal/demo-portal-kasun`

---

## 2. Public Client Flows (Unauthenticated)

1. **Smart Proposal + E-Sign + Auto-Deposit Invoice:**
   - Open `http://localhost:3000/proposal/demo-proposal-sent` (*Maya & Dev — Platinum Wedding Coverage*).
   - Toggle optional add-ons (*Drone Aerial Coverage* `$450`, *12x36 Fine Art Heirloom Album* `$650`) and verify Total and 30% Deposit Due update live.
   - Check *"I agree to the terms"*, enter signature name, and click **Accept & Sign Proposal**.
   - Verify confirmation receipt, auto-created Project, auto-enabled Client Portal link, and Draft Deposit Invoice.
2. **Mobile Call Sheet:**
   - Open `http://localhost:3000/call-sheet/demo-callsheet-today`.
   - Verify Today's shoot (*Kasun & Nimali — Wedding Day*), **Open in Google Maps** button, assigned crew (`Tharishka`, `Nuwan`, `Ashan`), reserved gear (`Sony A7 IV #1`, `Sony 24-70mm GM II`), and shot list.
   - Verify no client email/phone, invoice amounts, or internal notes are exposed.
3. **Branded Client Portal:**
   - Open `http://localhost:3000/portal/demo-portal-kasun`.
   - Verify studio branding (`Lumina Atelier Studio`), Delivery Progress Bar, Shoot Schedule, Deliverables, and Invoices (`INV-0001` Paid, `INV-0002` Overdue `$1,500` balance) with zero internal expenses or crew payouts shown.

---

## 3. Role-by-Role Authenticated QA Checks

### A. Owner (`owner@lumina.test`) vs. Admin (`admin@lumina.test`)
1. Log in as `owner@lumina.test`:
   - Open `/dashboard/settings` -> Bank Details are editable.
   - Open `/dashboard/security` -> Audit logs load.
   - Open `/dashboard/users` -> Invite modal displays all 8 roles with summaries and confidentiality notes; can edit/deactivate `ADMIN`.
2. Log in as `admin@lumina.test`:
   - Sidebar hides **Security**; direct navigation to `/dashboard/security` shows **Access Restricted**.
   - `/dashboard/settings` shows Bank Details locked (*"Only the Studio Owner can edit bank details"*), while studio branding/currency can still be saved.
   - Project detail hides **Delete** button; `/dashboard/users` hides `OWNER`/`ADMIN` invite options.

### B. Studio Manager (`manager@lumina.test`)
- `/dashboard` renders the **Operations Dashboard** (Active Projects, Upcoming Shoots, Pending Proposals, Overdue Edits) with zero `403` console errors.
- Sidebar hides **Invoices**, **Expenses**, **Settings**, **Security**, and **Team**.
- `/dashboard/clients` hides **Total Outstanding**, **LTV**, and **Balance Due** columns.
- `/dashboard/projects/[id]` hides the **Invoices** tab and **Profitability Strip**.
- **Equipment Conflict Check:** Try booking a shoot tomorrow `2:00 PM – 6:00 PM` with `DJI Mavic 3 Pro` (reserved for Shoot 2) -> verify inline conflict warning / `409 Conflict`, and verify `Sony 85mm f/1.4` (`MAINTENANCE`) is disabled.

### C. Photographer (`photographer@lumina.test`) & Cameraman (`cameraman@lumina.test`)
- `/dashboard` renders **Crew Shoot-Day Workspace**:
  - **Next Shoot Spotlight** shows Today's shoot (*Kasun & Nimali — Wedding Day*) with **Open in Google Maps** and **Check Out All Gear** (for `Sony A7 IV #1` & `Sony 24-70mm GM II`).
  - **My Gear Bag** shows `Sony FX3 Cinema` with 1-click **Check In**.
- `/dashboard/calendar` defaults to **My Shoots**.
- `Cmd+K` hides Clients, Proposals, Invoices, Expenses, Settings, and Security.

### D. Editor (`editor@lumina.test`)
- `/dashboard` renders **Editor Post-Production Workspace**:
  - **My Priority Editing Queue** shows *Kasun & Nimali — Teaser Gallery* (`-2 days` **OVERDUE**).
  - **Unassigned Edits** shows *Kasun & Nimali — Full Wedding Film* with 1-click **Claim Edit**.
- `/dashboard/post-production` defaults to **My Queue** and hides WhatsApp client notifications.
- Sidebar hides **Equipment**, **Clients**, **Proposals**, **Invoices**, and **Expenses**.

### E. Accountant (`accountant@lumina.test`)
- `/dashboard` renders **Finance Command**:
  - **Overdue & Unpaid Invoices** highlights `INV-0002` (`$1,500` balance due, `-5 days` overdue) with **Record Payment** and **WhatsApp Reminder**.
  - **Pending Crew Payouts** lists *Ashan Contractor* (`$250`) and *Nuwan Bandara* (`$180`) with 1-click **Mark Paid**.
- Clients, Proposals, and Projects are read-only context (no `+ Add Client`, `+ New Proposal`, `+ Edit Project`, or **Shoots** tab).
- Direct URLs `/dashboard/calendar`, `/dashboard/equipment`, `/dashboard/tasks` render **Access Restricted**.

### F. Freelancer (`freelancer@lumina.test`) — Strict IDOR Check
- `/dashboard` renders **Freelancer Workspace** showing only Shoot 1 (Today), *Sahan & Dinithi — Highlight Reel* (assigned edit), and *Sync audio & color-balance highlight reel* (assigned task).
- **Unassigned Edits** card is NOT rendered; `/dashboard/post-production` hides **All Studio**, **Add Deliverable**, and **Delete**.
- **IDOR API Test:** Using the IDs printed by `pnpm --filter api run seed:demo`:
  - `GET /api/v1/shoots/<Shoot 1 ID>` -> `200 OK`
  - `GET /api/v1/shoots/<Shoot 2 ID>` -> `403 Forbidden`
  - `GET /api/v1/projects/<Apex Project ID>` -> `403 Forbidden`
  - `GET /api/v1/equipment/calendar` -> `403 Forbidden`

### G. Hybrid Multi-Role (`hybrid@lumina.test`) & Cross-Tenant (`owner@rival.test`)
- `hybrid@lumina.test` (`[PHOTOGRAPHER, EDITOR]`) sees the combined **My Shoots & Gear** / **My Editing Queue** tab switcher on `/dashboard`.
- `owner@rival.test` sees only *Rival Pixel Studio* data and receives `404` when querying any *Lumina Atelier Studio* project/shoot ID.

"use client"

import { CreateTenantForm } from "@/features/tenants/components/create-tenant-form"
import { TenantList } from "@/features/tenants/components/tenant-list"

export default function TenantsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-bold tracking-tight">Studios Management</h2>
        <p className="text-muted-foreground">
          Create and manage tenant studios.
        </p>
      </div>

      <div className="grid gap-8 md:grid-cols-2">
        <div>
           <CreateTenantForm />
        </div>
        <div>
           <TenantList />
        </div>
      </div>
    </div>
  )
}

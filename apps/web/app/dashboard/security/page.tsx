"use client"

import { useState } from "react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { SessionList } from "@/features/security/components/session-list"
import { AuditLogTable } from "@/features/security/components/audit-log-table"
import { useAuthStore } from "@/store/use-auth-store"
import { useQuery } from "@tanstack/react-query"
import { tenantsApi } from "@/features/tenants/api/tenants"

export default function SecurityPage() {
  const { user } = useAuthStore()
  const [selectedTenantId, setSelectedTenantId] = useState<string | undefined>(undefined)

  const isSuperAdmin = user?.roles.includes('SUPER_ADMIN')

  const { data: tenants } = useQuery({
    queryKey: ['tenants'],
    queryFn: tenantsApi.getAll,
    enabled: isSuperAdmin, // Only fetch if super admin
  })

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-start">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Security</h2>
          <p className="text-muted-foreground">
            Monitor account activity and manage active sessions.
          </p>
        </div>
        
      </div>

      <Tabs defaultValue="sessions" className="space-y-4">
        <TabsList>
          <TabsTrigger value="sessions">Active Sessions</TabsTrigger>
          <TabsTrigger value="activity">Activity Logs</TabsTrigger>
        </TabsList>
        <TabsContent value="sessions" className="space-y-4">
           {/* Session List is currently per-user. If we want per-tenant, we'd need a different component/API */}
           <SessionList />
        </TabsContent>
        <TabsContent value="activity" className="space-y-4">
           {/* Tenant Selector for Super Admin inside the tab */}
           {isSuperAdmin && (
             <div className="flex justify-end mb-4">
               <div className="w-[300px]">
                 <label className="text-sm font-medium mb-1 block">Filter by Studio</label>
                 <select 
                   className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                   value={selectedTenantId || ""} 
                   onChange={(e) => setSelectedTenantId(e.target.value || undefined)}
                 >
                   <option value="">All Studios</option>
                   {tenants?.map(t => (
                     <option key={t.id} value={t.id}>{t.name}</option>
                   ))}
                 </select>
               </div>
             </div>
           )}

           {/* Pass the selected tenant ID to the table */}
           <AuditLogTable tenantId={selectedTenantId} />
        </TabsContent>
      </Tabs>
    </div>
  )
}

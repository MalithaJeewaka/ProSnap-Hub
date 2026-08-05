"use client"

import { RoleSwitcher } from "@/features/dashboard/components/role-switcher"
import { useDashboardStore } from "@/features/dashboard/store/use-dashboard-store"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

import { useQuery } from "@tanstack/react-query"
import { tenantsApi } from "@/features/tenants/api/tenants"
import { TasksList } from "@/features/tasks/components/tasks-list"
import { CreateTaskDialog } from "@/features/tasks/components/create-task-dialog"
import { Button } from "@/components/ui/button"
import { Plus } from "lucide-react"
import { DashboardWidgets } from "@/features/dashboard/components/dashboard-widgets"

export default function DashboardPage() {
  const { activeRole } = useDashboardStore()
  
  const { data: tenants, isLoading: isLoadingTenants } = useQuery({
    queryKey: ['tenants'],
    queryFn: tenantsApi.getAll,
    enabled: activeRole === 'SUPER_ADMIN',
  })

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-bold tracking-tight">Dashboard</h2>
        <p className="text-muted-foreground">
          Welcome back to your workspace.
        </p>
      </div>

      <RoleSwitcher />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
         <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                Current Role
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold capitalize">
                  {activeRole?.replace('_', ' ').toLowerCase() || "Loading..."}
              </div>
            </CardContent>
         </Card>
         <Card className="col-span-1 md:col-span-2">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">My Tasks</CardTitle>
              <CreateTaskDialog trigger={
                  <Button variant="ghost" size="icon" className="h-4 w-4">
                      <Plus className="h-4 w-4" />
                  </Button>
              } />
            </CardHeader>
            <CardContent>
              <TasksList assigneeId="me" status="TODO" limit={5} />
            </CardContent>
         </Card>
      </div>

      {activeRole === 'SUPER_ADMIN' && (
         <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
             <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Total Studios</CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold">
                        {isLoadingTenants ? "..." : (tenants?.length || 0)}
                    </div>
                    <p className="text-xs text-muted-foreground">System-wide</p>
                </CardContent>
            </Card>
            {/* Replaces the static health card */}
         </div>
      )}

      {/* Owner View - Main Dashboard */}
       {activeRole === 'OWNER' && (
          <div className="space-y-4">
             {/* Stats Row */}
             <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Active Projects</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">12</div>
                        <p className="text-xs text-muted-foreground">+2 from last month</p>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Staff Members</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">5</div>
                    </CardContent>
                </Card>
                 <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Pending Invoices</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">$1,250</div>
                    </CardContent>
                </Card>
             </div>
             
             {/* Real-time Widgets */}
             <DashboardWidgets />
          </div>
       )}
      
      {/* Example for future roles */}
      {activeRole === 'PHOTOGRAPHER' && (
         <div className="p-4 border border-dashed rounded bg-muted/50">
            <h3 className="font-semibold text-primary">Photographer Area</h3>
            <p className="text-sm text-muted-foreground">This is where your daily tasks will appear.</p>
         </div>
      )}
    </div>
  )
}

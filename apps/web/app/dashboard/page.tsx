"use client"

import { useQuery } from "@tanstack/react-query"
import { Permission, hasPermissions, type ProjectRecord } from "@lumi/shared"

import { RoleSwitcher } from "@/features/dashboard/components/role-switcher"
import { useAuthStore } from "@/store/use-auth-store"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { tenantsApi } from "@/features/tenants/api/tenants"
import { usersApi } from "@/features/users/api/users"
import { projectsApi } from "@/features/projects/api/projects"
import { useFinanceStats } from "@/features/finance/api/stats"
import { TasksList } from "@/features/tasks/components/tasks-list"
import { CreateTaskDialog } from "@/features/tasks/components/create-task-dialog"
import { Button } from "@/components/ui/button"
import { Plus } from "lucide-react"
import { DashboardWidgets } from "@/features/dashboard/components/dashboard-widgets"
import { FinanceStats } from "@/features/finance/components/finance-stats"

const CLOSED_PROJECT_STATUSES = new Set(["COMPLETED", "CANCELLED"])

function StatCard({ title, value, hint }: { title: string; value: string | number; hint?: string }) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </CardContent>
    </Card>
  )
}

export default function DashboardPage() {
  const { user } = useAuthStore()
  const roles = user?.roles
  const canViewProjects = hasPermissions(roles, [Permission.PROJECTS_VIEW])
  const canManageUsers = hasPermissions(roles, [Permission.USERS_MANAGE])
  const canViewFinance = hasPermissions(roles, [Permission.FINANCE_VIEW])
  const isSuperAdmin = hasPermissions(roles, [Permission.TENANTS_MANAGE])

  const { data: tenants } = useQuery({
    queryKey: ["tenants"],
    queryFn: tenantsApi.getAll,
    enabled: isSuperAdmin,
  })

  const { data: projects } = useQuery({
    queryKey: ["projects"],
    queryFn: projectsApi.findAll,
    enabled: canViewProjects,
  })

  const { data: users } = useQuery({
    queryKey: ["users"],
    queryFn: usersApi.findAll,
    enabled: canManageUsers && !isSuperAdmin,
  })

  const { data: finance } = useFinanceStats()

  const activeProjects = (projects as ProjectRecord[] | undefined)?.filter(
    (p) => !CLOSED_PROJECT_STATUSES.has(p.status),
  ).length

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-bold tracking-tight">Dashboard</h2>
        <p className="text-muted-foreground">
          Welcome back{user?.firstName ? `, ${user.firstName}` : ""}.
        </p>
      </div>

      <RoleSwitcher />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {canViewProjects && (
          <StatCard
            title="Active Projects"
            value={activeProjects ?? "…"}
            hint={projects ? `${projects.length} total` : undefined}
          />
        )}
        {canManageUsers && !isSuperAdmin && (
          <StatCard title="Staff Members" value={users?.length ?? "…"} />
        )}
        {canViewFinance && (
          <StatCard
            title="Outstanding Invoices"
            value={finance ? `$${finance.outstanding.toFixed(2)}` : "…"}
            hint={finance?.overdueCount ? `${finance.overdueCount} overdue` : undefined}
          />
        )}
        {isSuperAdmin && (
          <StatCard title="Total Studios" value={tenants?.length ?? "…"} hint="System-wide" />
        )}
        <Card className="col-span-1 md:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">My Tasks</CardTitle>
            <CreateTaskDialog
              trigger={
                <Button variant="ghost" size="icon" className="h-6 w-6" aria-label="Add task">
                  <Plus className="h-4 w-4" />
                </Button>
              }
            />
          </CardHeader>
          <CardContent>
            <TasksList assigneeId="me" status="TODO" limit={5} />
          </CardContent>
        </Card>
      </div>

      {canViewFinance && <FinanceStats />}

      <DashboardWidgets />
    </div>
  )
}

"use client"

import { useState } from "react"
import Link from "next/link"
import { useQuery } from "@tanstack/react-query"
import { Permission, Role, hasPermissions, isAssignedOnlyUser, type ProjectRecord, type ShootRecord } from "@lumi/shared"
import {
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Circle,
  Layers,
  Plus,
  Sparkles,
  TrendingUp,
  Wrench,
  X,
} from "lucide-react"

import api from "@/lib/api"
import { RoleSwitcher } from "@/features/dashboard/components/role-switcher"
import { useAuthStore } from "@/store/use-auth-store"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { tenantsApi } from "@/features/tenants/api/tenants"
import { usersApi } from "@/features/users/api/users"
import { projectsApi } from "@/features/projects/api/projects"
import { useClients } from "@/features/clients/api/clients"
import { useDeliverableSummary } from "@/features/deliverables/api/deliverables"
import { useProposals } from "@/features/proposals/api/proposals"
import { formatCurrency, useStudioSettings } from "@/features/settings/api/settings"
import { useFinanceStats } from "@/features/finance/api/stats"
import { TasksList } from "@/features/tasks/components/tasks-list"
import { CreateTaskDialog } from "@/features/tasks/components/create-task-dialog"
import { Button } from "@/components/ui/button"
import { DashboardWidgets } from "@/features/dashboard/components/dashboard-widgets"
import { FinanceStats } from "@/features/finance/components/finance-stats"
import { QuickBookModal } from "@/features/projects/components/quick-book-modal"
import { CrewDashboard } from "@/features/dashboard/components/crew-dashboard"
import { EditorDashboard } from "@/features/dashboard/components/editor-dashboard"
import { AccountantDashboard } from "@/features/dashboard/components/accountant-dashboard"
import { FreelancerDashboard } from "@/features/dashboard/components/freelancer-dashboard"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

const CLOSED_PROJECT_STATUSES = new Set(["COMPLETED", "CANCELLED"])

function KpiCard({
  title,
  subtitle,
  value,
  hint,
  href,
}: {
  title: string
  subtitle: string
  value: string | number
  hint?: string
  href?: string
}) {
  return (
    <Card className="group flex flex-col justify-between">
      <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            {subtitle}
          </p>
          <CardTitle className="mt-0.5 text-sm font-semibold">{title}</CardTitle>
        </div>
        {href && (
          <Link
            href={href}
            className="flex h-7 w-7 items-center justify-center rounded-full border text-muted-foreground transition-colors group-hover:bg-muted group-hover:text-foreground"
            aria-label={`Open ${title}`}
          >
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        )}
      </CardHeader>
      <CardContent>
        <div className="text-3xl font-bold tracking-tight">{value}</div>
        {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
      </CardContent>
    </Card>
  )
}

export default function DashboardPage() {
  const { user } = useAuthStore()
  const roles = user?.roles
  const canViewProjects = hasPermissions(roles, [Permission.PROJECTS_VIEW])
  const canCreateProjects = hasPermissions(roles, [Permission.PROJECTS_CREATE])
  const canManageUsers = hasPermissions(roles, [Permission.USERS_MANAGE])
  const canViewFinance = hasPermissions(roles, [Permission.FINANCE_VIEW])
  const canViewClients = hasPermissions(roles, [Permission.CLIENTS_VIEW])
  const canViewProposals = hasPermissions(roles, [Permission.PROPOSALS_VIEW])
  const canManageProposals = hasPermissions(roles, [Permission.PROPOSALS_MANAGE])
  const canViewDeliverables = hasPermissions(roles, [Permission.DELIVERABLES_VIEW])
  const canManageDeliverables = hasPermissions(roles, [Permission.DELIVERABLES_MANAGE])
  const canViewEquipment = hasPermissions(roles, [Permission.EQUIPMENT_VIEW])
  const canCheckoutEquipment = hasPermissions(roles, [Permission.EQUIPMENT_CHECKOUT])
  const canViewShoots = hasPermissions(roles, [Permission.SHOOTS_VIEW])
  const canManageShoots = hasPermissions(roles, [Permission.SHOOTS_MANAGE])
  const canManageSettings = hasPermissions(roles, [Permission.SETTINGS_MANAGE])
  const isSuperAdmin = hasPermissions(roles, [Permission.TENANTS_MANAGE])
  const hasOperationalManagement = canManageShoots || canCreateProjects
  const isExecutiveDashboard = isSuperAdmin || (canViewFinance && hasOperationalManagement)
  const isOperationsManager = hasOperationalManagement && !canViewFinance && !isSuperAdmin
  const isAccountantDashboard = canViewFinance && !hasOperationalManagement && !isSuperAdmin
  const isFreelancerDashboard = !isExecutiveDashboard && !isAccountantDashboard && !isOperationsManager && isAssignedOnlyUser(roles)
  const hasCrewRole = Boolean(
    roles?.includes(Role.PHOTOGRAPHER) || roles?.includes(Role.CAMERAMAN) || canCheckoutEquipment,
  )
  const isCombinedCrewEditor =
    !isExecutiveDashboard &&
    !isAccountantDashboard &&
    !isOperationsManager &&
    !isFreelancerDashboard &&
    hasCrewRole &&
    canManageDeliverables
  const isEditorDashboard =
    !isExecutiveDashboard &&
    !isAccountantDashboard &&
    !isOperationsManager &&
    !isFreelancerDashboard &&
    !isCombinedCrewEditor &&
    canManageDeliverables
  const isCrewDashboard =
    !isExecutiveDashboard &&
    !isAccountantDashboard &&
    !isOperationsManager &&
    !isFreelancerDashboard &&
    !isCombinedCrewEditor &&
    !isEditorDashboard
  const skipExecutiveQueries =
    isAccountantDashboard ||
    isFreelancerDashboard ||
    isCombinedCrewEditor ||
    isEditorDashboard ||
    isCrewDashboard

  const { data: tenants } = useQuery({
    queryKey: ["tenants"],
    queryFn: tenantsApi.getAll,
    enabled: isSuperAdmin,
  })

  const { data: projects } = useQuery({
    queryKey: ["projects"],
    queryFn: projectsApi.findAll,
    enabled: canViewProjects && !skipExecutiveQueries,
  })

  const { data: users } = useQuery({
    queryKey: ["users"],
    queryFn: usersApi.findAll,
    enabled: canManageUsers && !isSuperAdmin,
  })

  const { data: finance } = useFinanceStats(undefined, {
    enabled: canViewFinance && !isSuperAdmin && !skipExecutiveQueries,
  })
  const { data: studioSettings } = useStudioSettings(!isSuperAdmin && canManageSettings && !skipExecutiveQueries)
  const { data: clients } = useClients({ enabled: !isSuperAdmin && canViewClients && !skipExecutiveQueries })
  const { data: deliverableSummary } = useDeliverableSummary({
    enabled: !isSuperAdmin && canViewDeliverables && !skipExecutiveQueries,
  })
  const { data: proposals } = useProposals(undefined, {
    enabled: !isSuperAdmin && canViewProposals && !skipExecutiveQueries,
  })
  const { data: upcomingShoots } = useQuery({
    queryKey: ["dashboard-shoots-all-upcoming"],
    queryFn: async () => (await api.get<ShootRecord[]>("/shoots", { params: { scope: "upcoming" } })).data,
    enabled: isOperationsManager && canViewShoots,
  })
  const { data: equipmentList } = useQuery({
    queryKey: ["equipment"],
    queryFn: async () => (await api.get<any[]>("/equipment")).data,
    enabled: !isSuperAdmin && canViewEquipment && !skipExecutiveQueries,
  })
  const [checklistDismissed, setChecklistDismissed] = useState(false)

  if (isFreelancerDashboard) {
    return <FreelancerDashboard />
  }

  if (isAccountantDashboard) {
    return <AccountantDashboard />
  }

  if (isCombinedCrewEditor) {
    return (
      <Tabs defaultValue="crew" className="space-y-6">
        <TabsList>
          <TabsTrigger value="crew">My Shoots &amp; Gear</TabsTrigger>
          <TabsTrigger value="editor">My Editing Queue</TabsTrigger>
        </TabsList>
        <TabsContent value="crew">
          <CrewDashboard />
        </TabsContent>
        <TabsContent value="editor">
          <EditorDashboard />
        </TabsContent>
      </Tabs>
    )
  }

  if (isEditorDashboard) {
    return <EditorDashboard />
  }

  if (isCrewDashboard) {
    return <CrewDashboard />
  }

  const currencyCode = studioSettings?.currencyCode || "USD"
  const pendingProposalsCount =
    proposals?.filter((p) => p.status === "SENT").length ?? 0

  const onboardingSteps = [
    {
      label: "Configure studio branding & bank details",
      href: "/dashboard/settings",
      done: Boolean(studioSettings?.bankAccountNumber || studioSettings?.logoUrl),
    },
    {
      label: "Add your first equipment item",
      href: "/dashboard/equipment",
      done: (equipmentList?.length ?? 0) > 0,
    },
    {
      label: "Add your first client",
      href: "/dashboard/clients/new",
      done: (clients?.length ?? 0) > 0,
    },
    {
      label: "Send a proposal or book a shoot",
      href: "/dashboard/proposals",
      done:
        (proposals?.some((p) => p.status !== "DRAFT") ?? false) ||
        (projects?.length ?? 0) > 0,
    },
  ]
  const allOnboardingDone = onboardingSteps.every((s) => s.done)
  const inUseGearCount = equipmentList?.filter((e) => e.status === "IN_USE").length ?? 0

  const activeProjects = (projects as ProjectRecord[] | undefined)?.filter(
    (p) => !CLOSED_PROJECT_STATUSES.has(p.status),
  ).length

  return (
    <div className="space-y-6">
      {/* First-Time Onboarding Checklist (Executive / Settings Owners only) */}
      {!isSuperAdmin && canManageSettings && !checklistDismissed && !allOnboardingDone && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <div>
              <CardTitle className="text-sm font-semibold">Get Your Studio Ready</CardTitle>
              <p className="text-xs text-muted-foreground">
                Complete these 4 steps to unlock your full studio workflow.
              </p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              aria-label="Dismiss checklist"
              onClick={() => setChecklistDismissed(true)}
            >
              <X className="h-4 w-4" />
            </Button>
          </CardHeader>
          <CardContent className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {onboardingSteps.map((step) => (
              <Link
                key={step.label}
                href={step.href}
                className="flex items-center gap-2.5 p-2.5 rounded-lg border bg-background hover:bg-muted/50 text-xs transition-colors"
              >
                {step.done ? (
                  <CheckCircle2 className="h-4 w-4 text-foreground shrink-0" />
                ) : (
                  <Circle className="h-4 w-4 text-muted-foreground shrink-0" />
                )}
                <span className={step.done ? "line-through text-muted-foreground" : "text-foreground"}>
                  {step.label}
                </span>
              </Link>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Top Greeting & Role Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-3xl font-bold tracking-tight">Studio Command</h2>
            <Badge variant="outline">Live</Badge>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            Welcome back{user?.firstName ? `, ${user.firstName}` : ""}. Here is your studio pulse.
          </p>
        </div>
        <RoleSwitcher />
      </div>

      {/* Hero Row */}
      <div className="grid gap-5 xl:grid-cols-12">
        <div
          className={`grid gap-4 ${
            isOperationsManager ? "sm:grid-cols-2 lg:grid-cols-4" : "sm:grid-cols-3"
          } xl:col-span-8`}
        >
          {canViewProjects && (
            <KpiCard
              subtitle="Studio Pipeline"
              title="Active Projects"
              value={activeProjects ?? "…"}
              hint={projects ? `${projects.length} total projects` : undefined}
              href="/dashboard/projects"
            />
          )}
          {isOperationsManager && canViewShoots && (
            <KpiCard
              subtitle="Schedule"
              title="Upcoming Shoots"
              value={upcomingShoots?.length ?? "…"}
              hint="Scheduled sessions"
              href="/dashboard/calendar"
            />
          )}
          {isOperationsManager && canViewProposals && (
            <KpiCard
              subtitle="Sales Pipeline"
              title="Pending Proposals"
              value={proposals ? pendingProposalsCount : "…"}
              hint="Awaiting client signature"
              href="/dashboard/proposals"
            />
          )}
          {isOperationsManager && canViewDeliverables && (
            <KpiCard
              subtitle="Post-Production"
              title="Overdue Edits"
              value={deliverableSummary?.overdueCount ?? "…"}
              hint={`${deliverableSummary?.activeCount ?? 0} active deliverables`}
              href="/dashboard/post-production"
            />
          )}
          {canViewFinance && (
            <KpiCard
              subtitle="Collections"
              title="Outstanding"
              value={finance ? formatCurrency(finance.outstanding, currencyCode) : "…"}
              hint={
                finance?.overdueCount
                  ? `${finance.overdueCount} overdue invoice(s)`
                  : "All invoices current"
              }
              href="/dashboard/invoices"
            />
          )}
          {canManageUsers && !isSuperAdmin && (
            <KpiCard
              subtitle="Team"
              title="Staff Members"
              value={users?.length ?? "…"}
              hint="Active studio crew"
              href="/dashboard/users"
            />
          )}
          {isSuperAdmin && (
            <KpiCard
              subtitle="Platform"
              title="Total Studios"
              value={tenants?.length ?? "…"}
              hint="System-wide tenants"
              href="/dashboard/tenants"
            />
          )}
        </div>

        <Card className="xl:col-span-4 flex flex-col justify-between">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <Sparkles className="h-3.5 w-3.5" /> Product Lumi
              </span>
              <Badge variant="outline" className="text-[10px]">
                {isOperationsManager ? "Operations" : "1-Step"}
              </Badge>
            </div>
            <CardTitle className="mt-2 text-2xl font-bold tracking-tight">
              Quick Book Studio
            </CardTitle>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Create a Client, Project, Shoot, and reserve conflict-free gear in one unified flow.
            </p>
          </CardHeader>

          <CardContent className="flex flex-col gap-2 pt-2">
            <QuickBookModal
              trigger={
                <Button className="w-full font-semibold">
                  <Plus className="mr-1.5 h-4 w-4" /> Quick Book Shoot
                </Button>
              }
            />
            {isOperationsManager && canManageProposals ? (
              <Link href="/dashboard/proposals" className="w-full">
                <Button variant="outline" className="w-full">
                  <Plus className="mr-1.5 h-4 w-4" /> New Proposal
                </Button>
              </Link>
            ) : (
              <Link href="/dashboard/equipment/operations" className="w-full">
                <Button variant="outline" className="w-full">
                  <Calendar className="mr-1.5 h-4 w-4" /> Equipment Command Center
                </Button>
              </Link>
            )}
          </CardContent>
        </Card>
      </div>

      {canViewFinance && <FinanceStats />}

      {/* Actionable Attention Strip */}
      {!isSuperAdmin && (canViewDeliverables || canViewEquipment) && (
        <div className="grid gap-4 sm:grid-cols-2">
          {canViewDeliverables && (
            <Link
              href="/dashboard/post-production"
              className="flex items-center justify-between rounded-xl border bg-card p-4 hover:bg-muted/30 transition-colors"
            >
              <div className="flex items-center gap-3">
                <Layers className="h-5 w-5 text-violet-500" />
                <div>
                  <p className="text-sm font-medium">Overdue Post-Production Edits</p>
                  <p className="text-xs text-muted-foreground">
                    {deliverableSummary?.activeCount ?? 0} active deliverable(s) in pipeline
                  </p>
                </div>
              </div>
              <Badge
                variant={(deliverableSummary?.overdueCount ?? 0) > 0 ? "destructive" : "secondary"}
              >
                {deliverableSummary?.overdueCount ?? 0} overdue
              </Badge>
            </Link>
          )}
          {canViewEquipment && (
            <Link
              href="/dashboard/equipment/operations"
              className="flex items-center justify-between rounded-xl border bg-card p-4 hover:bg-muted/30 transition-colors"
            >
              <div className="flex items-center gap-3">
                <Wrench className="h-5 w-5 text-amber-500" />
                <div>
                  <p className="text-sm font-medium">Gear Currently In Use</p>
                  <p className="text-xs text-muted-foreground">
                    Open Command Center to check items in
                  </p>
                </div>
              </div>
              <Badge variant="outline">{inUseGearCount} out</Badge>
            </Link>
          )}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-4 rounded-2xl">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-violet-500" /> My Tasks
            </CardTitle>
            <CreateTaskDialog
              trigger={
                <Button variant="ghost" size="icon" className="h-7 w-7" aria-label="Add task">
                  <Plus className="h-4 w-4" />
                </Button>
              }
            />
          </CardHeader>
          <CardContent>
            <TasksList assigneeId="me" status="TODO" limit={5} />
          </CardContent>
        </Card>

        <div className="lg:col-span-8">
          <DashboardWidgets />
        </div>
      </div>
    </div>
  )
}

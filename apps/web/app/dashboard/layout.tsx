"use client"

import { useState } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useEffect } from "react"
import {
  Briefcase,
  Building2,
  Calendar as CalendarIcon,
  Camera,
  CheckSquare,
  CreditCard,
  FileSignature,
  Layers,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  Receipt,
  Settings,
  ShieldCheck,
  UserCircle,
  Users,
} from "lucide-react"
import { Permission, hasPermissions, isAssignedOnlyUser } from "@lumi/shared"

import { useAuthStore } from "@/store/use-auth-store"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet"
import { NotificationsDropdown } from "@/components/shared/notifications-dropdown"
import { CommandPalette } from "@/components/command-palette"
import { cn } from "@/lib/utils"

interface NavItem {
  href: string
  label: string
  icon: React.ComponentType<{ className?: string }>
  permission?: Permission
}

interface NavGroup {
  label: string
  items: NavItem[]
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: "Overview",
    items: [{ href: "/dashboard", label: "Dashboard", icon: LayoutDashboard }],
  },
  {
    label: "Sales",
    items: [
      { href: "/dashboard/clients", label: "Clients", icon: Users, permission: Permission.CLIENTS_VIEW },
      { href: "/dashboard/proposals", label: "Proposals", icon: FileSignature, permission: Permission.PROPOSALS_VIEW },
    ],
  },
  {
    label: "Operations",
    items: [
      { href: "/dashboard/projects", label: "Projects", icon: Briefcase, permission: Permission.PROJECTS_VIEW },
      { href: "/dashboard/calendar", label: "Shoots & Calendar", icon: CalendarIcon, permission: Permission.SHOOTS_VIEW },
      { href: "/dashboard/equipment", label: "Equipment", icon: Camera, permission: Permission.EQUIPMENT_VIEW },
      { href: "/dashboard/post-production", label: "Post-Production", icon: Layers, permission: Permission.DELIVERABLES_VIEW },
      { href: "/dashboard/tasks", label: "Tasks", icon: CheckSquare, permission: Permission.TASKS_VIEW },
    ],
  },
  {
    label: "Finance",
    items: [
      { href: "/dashboard/invoices", label: "Invoices", icon: CreditCard, permission: Permission.FINANCE_VIEW },
      { href: "/dashboard/expenses", label: "Expenses", icon: Receipt, permission: Permission.FINANCE_VIEW },
    ],
  },
  {
    label: "Studio",
    items: [
      { href: "/dashboard/users", label: "Team", icon: Users, permission: Permission.USERS_MANAGE },
      { href: "/dashboard/settings", label: "Settings", icon: Settings, permission: Permission.SETTINGS_MANAGE },
      { href: "/dashboard/security", label: "Security", icon: ShieldCheck, permission: Permission.AUDIT_VIEW },
      { href: "/dashboard/tenants", label: "Studios", icon: Building2, permission: Permission.TENANTS_MANAGE },
    ],
  },
]

function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname()
  const { user } = useAuthStore()
  const assignedOnly = isAssignedOnlyUser(user?.roles)

  return (
    <nav className="space-y-4 px-4 pb-6" aria-label="Main navigation">
      {NAV_GROUPS.map((group) => {
        const visibleItems = group.items.filter((item) => {
          if (assignedOnly && item.href === "/dashboard/equipment") return false
          return !item.permission || hasPermissions(user?.roles, [item.permission])
        })
        if (visibleItems.length === 0) return null
        return (
          <div key={group.label} className="space-y-1">
            <p className="px-3 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
              {group.label}
            </p>
            {visibleItems.map((item) => {
              const active =
                item.href === "/dashboard" ? pathname === item.href : pathname.startsWith(item.href)
              return (
                <Link key={item.href} href={item.href} onClick={onNavigate}>
                  <Button
                    variant={active ? "secondary" : "ghost"}
                    className={cn(
                      "w-full justify-start h-9",
                      active && "font-semibold",
                    )}
                    aria-current={active ? "page" : undefined}
                  >
                    <item.icon className="mr-2 h-4 w-4" />
                    {item.label}
                  </Button>
                </Link>
              )
            })}
          </div>
        )
      })}
    </nav>
  )
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, logout, _hasHydrated } = useAuthStore()
  const router = useRouter()
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    if (_hasHydrated && !user) {
      router.replace("/auth/login")
    }
  }, [user, _hasHydrated, router])

  if (!_hasHydrated || !user) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  const handleLogout = async () => {
    await logout()
    router.replace("/auth/login")
  }

  return (
    <div className="min-h-screen bg-background flex">
      <aside className="w-64 border-r bg-muted/20 hidden md:block shrink-0">
        <div className="p-6">
          <h1 className="text-xl font-bold tracking-tight">Lumi Studio</h1>
        </div>
        <SidebarNav />
      </aside>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-64 p-0 md:hidden">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <div className="p-6">
            <h1 className="text-xl font-bold tracking-tight">Lumi Studio</h1>
          </div>
          <SidebarNav onNavigate={() => setMobileOpen(false)} />
        </SheetContent>
      </Sheet>

      <main className="flex-1 flex flex-col min-w-0">
        <header className="h-16 border-b flex items-center justify-between px-4 md:px-8">
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden"
            aria-label="Open navigation menu"
            onClick={() => setMobileOpen(true)}
          >
            <Menu className="h-5 w-5" />
          </Button>
          <div className="flex items-center gap-2 md:gap-4 ml-auto">
            <NotificationsDropdown />
            <div className="hidden sm:flex items-center gap-2">
              <UserCircle className="h-5 w-5 text-muted-foreground" />
              <span className="text-sm font-medium">{user.email}</span>
            </div>
            <Button variant="outline" size="sm" onClick={handleLogout}>
              <LogOut className="mr-2 h-4 w-4" />
              Logout
            </Button>
          </div>
        </header>

        <div className="flex-1 p-4 md:p-8">{children}</div>
      </main>
      <CommandPalette />
    </div>
  )
}

"use client"

import { useAuthStore } from "@/store/use-auth-store"
import { useDashboardStore } from "../store/use-dashboard-store"
import { useEffect } from "react"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"

export function RoleSwitcher() {
  const { user } = useAuthStore()
  const { activeRole, setActiveRole } = useDashboardStore()

  // Initialize active role if not set
  useEffect(() => {
    if (user?.roles?.length && !activeRole) {
      if (user.roles.includes('OWNER')) {
        setActiveRole('OWNER')
      } else {
        setActiveRole(user.roles[0])
      }
    }
  }, [user, activeRole, setActiveRole])

  if (!user || !user.roles || user.roles.length <= 1) {
    return null; // Don't show if single role
  }

  return (
    <div className="flex items-center gap-2 mb-6">
      <span className="text-sm text-muted-foreground font-medium">Viewing as:</span>
      <Tabs value={activeRole || ""} onValueChange={setActiveRole} className="w-auto">
        <TabsList>
          {user.roles.map((role) => (
            <TabsTrigger key={role} value={role} className="capitalize">
              {role.replace('_', ' ').toLowerCase()}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
    </div>
  )
}

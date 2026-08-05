"use client"

import { useAuthStore } from "@/store/use-auth-store"
import { useRouter } from "next/navigation"
import { useEffect } from "react"
import { Loader2 } from "lucide-react"

interface RoleGuardProps {
  children: React.ReactNode
  allowedRoles: string[]
}

export function RoleGuard({ children, allowedRoles }: RoleGuardProps) {
  const { user, _hasHydrated } = useAuthStore()
  const router = useRouter()

  useEffect(() => {
    if (_hasHydrated && user) {
      const hasPermission = user.roles.some(role => allowedRoles.includes(role))
      if (!hasPermission) {
        router.push("/dashboard") // Redirect to home dashboard
      }
    }
  }, [user, _hasHydrated, allowedRoles, router])

  if (!_hasHydrated || !user) {
    return <div className="flex h-[50vh] items-center justify-center"><Loader2 className="animate-spin" /></div>
  }

  const hasPermission = user.roles.some(role => allowedRoles.includes(role))
  if (!hasPermission) {
    return null // Return null while redirecting
  }

  return <>{children}</>
}

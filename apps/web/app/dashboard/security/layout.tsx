"use client"

import { RoleGuard } from "@/features/auth/components/role-guard"

export default function SecurityLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <RoleGuard allowedRoles={['SUPER_ADMIN', 'OWNER', 'ADMIN']}>
      {children}
    </RoleGuard>
  )
}

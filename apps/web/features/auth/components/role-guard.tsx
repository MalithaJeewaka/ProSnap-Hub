"use client";

import { useAuthStore } from "@/store/use-auth-store";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Loader2 } from "lucide-react";
import { Permission, hasPermissions } from "@lumi/shared";

interface RoleGuardProps {
  children: React.ReactNode;
  allowedRoles?: string[];
  requiredPermissions?: Permission[];
}

export function RoleGuard({
  children,
  allowedRoles,
  requiredPermissions,
}: RoleGuardProps) {
  const { user, _hasHydrated } = useAuthStore();
  const router = useRouter();

  const isAuthorized = (() => {
    if (!user) return false;
    const rolePass =
      !allowedRoles ||
      allowedRoles.length === 0 ||
      user.roles.some((role) => allowedRoles.includes(role));
    const permPass =
      !requiredPermissions ||
      requiredPermissions.length === 0 ||
      hasPermissions(user.roles, requiredPermissions);
    return rolePass && permPass;
  })();

  useEffect(() => {
    if (_hasHydrated && user && !isAuthorized) {
      router.replace("/dashboard");
    }
  }, [user, _hasHydrated, isAuthorized, router]);

  if (!_hasHydrated || !user) {
    return (
      <div className="flex h-[50vh] items-center justify-center">
        <Loader2 className="animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!isAuthorized) {
    return null;
  }

  return <>{children}</>;
}

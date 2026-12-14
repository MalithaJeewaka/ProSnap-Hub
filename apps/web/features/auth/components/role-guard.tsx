"use client";

import Link from "next/link";
import { useAuthStore } from "@/store/use-auth-store";
import { Loader2, ShieldAlert } from "lucide-react";
import { Permission, hasPermissions } from "@lumi/shared";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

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

  if (!_hasHydrated || !user) {
    return (
      <div className="flex h-[50vh] items-center justify-center">
        <Loader2 className="animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!isAuthorized) {
    return (
      <div className="flex min-h-[55vh] items-center justify-center p-6">
        <Card className="max-w-md w-full text-center">
          <CardHeader className="space-y-2">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-muted">
              <ShieldAlert className="h-6 w-6 text-muted-foreground" />
            </div>
            <CardTitle className="text-xl">Access Restricted</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Your studio role does not have permission to view this section. Contact your Studio Owner if you need access.
            </p>
            <Link href="/dashboard" className="inline-block">
              <Button>Return to Dashboard</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return <>{children}</>;
}

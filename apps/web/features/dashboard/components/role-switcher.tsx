"use client";

import { useAuthStore } from "@/store/use-auth-store";
import { useDashboardStore } from "../store/use-dashboard-store";
import { useEffect } from "react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export function RoleSwitcher() {
  const { user } = useAuthStore();
  const { activeRole, setActiveRole } = useDashboardStore();

  useEffect(() => {
    if (!user?.roles?.length) {
      if (activeRole !== null) setActiveRole(null);
      return;
    }

    // Always validate that activeRole belongs to the currently signed-in user
    if (!activeRole || !user.roles.includes(activeRole as (typeof user.roles)[number])) {
      if (user.roles.includes("OWNER")) {
        setActiveRole("OWNER");
      } else {
        setActiveRole(user.roles[0]);
      }
    }
  }, [user, activeRole, setActiveRole]);

  if (!user || !user.roles || user.roles.length <= 1) {
    return null;
  }

  return (
    <div className="flex items-center gap-2 mb-6 flex-wrap">
      <span className="text-sm text-muted-foreground font-medium">Viewing as:</span>
      <Tabs value={activeRole || ""} onValueChange={setActiveRole} className="w-auto">
        <TabsList>
          {user.roles.map((role) => (
            <TabsTrigger key={role} value={role} className="capitalize">
              {role.replace("_", " ").toLowerCase()}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
    </div>
  );
}

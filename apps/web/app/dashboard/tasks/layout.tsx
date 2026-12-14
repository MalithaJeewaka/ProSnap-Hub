import { Permission } from "@lumi/shared";
import { RoleGuard } from "@/features/auth/components/role-guard";

export default function TasksLayout({ children }: { children: React.ReactNode }) {
  return (
    <RoleGuard requiredPermissions={[Permission.TASKS_VIEW]}>
      {children}
    </RoleGuard>
  );
}

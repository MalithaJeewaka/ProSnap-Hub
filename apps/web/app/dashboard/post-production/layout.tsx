import { Permission } from "@lumi/shared";
import { RoleGuard } from "@/features/auth/components/role-guard";

export default function PostProductionLayout({ children }: { children: React.ReactNode }) {
  return (
    <RoleGuard requiredPermissions={[Permission.DELIVERABLES_VIEW]}>
      {children}
    </RoleGuard>
  );
}

import { Permission } from "@lumi/shared";
import { RoleGuard } from "@/features/auth/components/role-guard";

export default function TenantsLayout({ children }: { children: React.ReactNode }) {
  return (
    <RoleGuard requiredPermissions={[Permission.TENANTS_MANAGE]}>
      {children}
    </RoleGuard>
  );
}

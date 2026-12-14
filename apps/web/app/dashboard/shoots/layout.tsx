import { Permission } from "@lumi/shared";
import { RoleGuard } from "@/features/auth/components/role-guard";

export default function ShootsLayout({ children }: { children: React.ReactNode }) {
  return (
    <RoleGuard requiredPermissions={[Permission.SHOOTS_VIEW]}>
      {children}
    </RoleGuard>
  );
}

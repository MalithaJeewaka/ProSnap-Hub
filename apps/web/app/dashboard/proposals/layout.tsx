import { Permission } from "@lumi/shared";
import { RoleGuard } from "@/features/auth/components/role-guard";

export default function ProposalsLayout({ children }: { children: React.ReactNode }) {
  return (
    <RoleGuard requiredPermissions={[Permission.PROPOSALS_VIEW]}>
      {children}
    </RoleGuard>
  );
}
